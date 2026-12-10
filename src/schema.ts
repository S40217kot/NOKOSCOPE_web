export type Item = { id: string; name: string; category: string };
export type Menu = { id: string; date: string; menuItems: Item[] };
export type Leftover = {
  menuItemId: string;
  name: string;
  category: string;
  amountLevel: number | null;
  photo?: string;
};
export type RecordDay = {
  id: string;
  date: string;
  origin: "sample" | "visitor";
  attendanceCount: number;
  studentCount: number;
  mixed: boolean;
  leftovers: Leftover[];
  unservedItems: { name: string; quantity: number; unit: string }[];
};
export type Data = {
  className: string;
  studentCount: number;
  sourceName: string;
  sourceUrl: string;
  menus: Menu[];
  records: RecordDay[];
};

export const categories = [
  "主食",
  "主菜",
  "副菜",
  "汁物",
  "飲み物",
  "その他",
] as const;

export function localDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function empty(): Data {
  return {
    className: "",
    studentCount: 0,
    sourceName: "",
    sourceUrl: "",
    menus: [],
    records: [],
  };
}

function check(condition: unknown, field: string): asserts condition {
  if (!condition)
    throw new Error(
      "バックアップの「" + field + "」に正しくない値があります。",
    );
}

function object(value: unknown, field: string): Record<string, unknown> {
  check(value && typeof value === "object" && !Array.isArray(value), field);
  return value as Record<string, unknown>;
}
function string(value: unknown, field: string, blank = false): string {
  check(typeof value === "string" && (blank || value.trim().length > 0), field);
  return value;
}
function count(value: unknown, field: string): number {
  check(
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0,
    field,
  );
  return value;
}
function day(value: unknown): string {
  const date = string(value, "日付");
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      localDate(new Date(date + "T12:00:00")) === date,
    "日付",
  );
  return date;
}
function category(value: unknown): string {
  if (value === "牛乳" || value === "飲料") return "飲み物";
  check(
    categories.some((c) => c === value),
    "料理区分",
  );
  return value as string;
}
function list<T>(
  value: unknown,
  field: string,
  parse: (value: Record<string, unknown>) => T,
): T[] {
  check(Array.isArray(value), field);
  return value.map((entry) => parse(object(entry, field)));
}
function unique<T>(items: T[], key: keyof T, field: string) {
  check(new Set(items.map((item) => item[key])).size === items.length, field);
}
function readMenu(row: Record<string, unknown>): Menu {
  const menuItems = list(row.menuItems, "献立の料理", (item) => ({
    id: string(item.id, "料理ID"),
    name: string(item.name, "料理名"),
    category: category(item.category),
  }));
  unique(menuItems, "id", "料理ID");
  check(menuItems.length > 0, "献立の料理");
  return { id: string(row.id, "献立ID"), date: day(row.date), menuItems };
}
function readLeftover(row: Record<string, unknown>): Leftover {
  const level = row.amountLevel;
  check(
    level === null ||
      (typeof level === "number" &&
        Number.isInteger(level) &&
        level >= 0 &&
        level <= 3),
    "残食スコア",
  );
  const item: Leftover = {
    menuItemId: string(row.menuItemId, "記録の料理ID"),
    name: string(row.name, "料理名"),
    category: category(row.category),
    amountLevel: level,
  };
  if (row.photo !== undefined) {
    const photo = string(row.photo, "写真");
    check(
      /^data:image\/(?:jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/i.test(photo) || /^sample-photos\/[\w-]+\.(?:jpe?g|png|webp)$/i.test(photo),
      "写真",
    );
    item.photo = photo;
  }
  return item;
}
function readRecord(row: Record<string, unknown>): RecordDay {
  const studentCount = count(row.studentCount, "記録時の在籍人数");
  const attendanceCount = count(row.attendanceCount, "給食を食べた人数");
  check(
    studentCount > 0 && attendanceCount <= studentCount,
    "給食を食べた人数",
  );
  check(typeof row.mixed === "boolean", "未配膳との混在");
  const leftovers = list(row.leftovers, "残食", readLeftover);
  unique(leftovers, "menuItemId", "記録の料理ID");
  const unservedItems = list(row.unservedItems, "未配膳の余り", (item) => {
    const name = string(item.name, "品目名");
    const unit = string(item.unit, "単位");
    const quantity = item.quantity;
    check(
      typeof quantity === "number" &&
        Number.isFinite(quantity) &&
        quantity >= 0,
      "数量",
    );
    if (name.trim() === "牛乳")
      check(unit === "本" && Number.isSafeInteger(quantity), "牛乳の本数");
    return { name, unit, quantity };
  });
  return {
    id: string(row.id, "記録ID"),
    date: day(row.date),
    origin: row.origin === "sample" ? "sample" : "visitor",
    attendanceCount,
    studentCount,
    mixed: row.mixed,
    leftovers,
    unservedItems,
  };
}

export function parseNotebook(input: unknown): Data {
  const row = object(input, "データ");
  const className = string(row.className, "クラス名", true);
  const studentCount = count(row.studentCount, "在籍人数");
  check(
    studentCount === 0 ? className === "" : className.trim().length > 0,
    "クラス情報",
  );
  const sourceUrl = string(row.sourceUrl, "参照元URL", true);
  if (sourceUrl) {
    let url: URL;
    try {
      url = new URL(sourceUrl);
    } catch {
      throw new Error("参照元URLを読み込めませんでした。");
    }
    check(["https:", "http:"].includes(url.protocol), "参照元URL");
  }
  const menus = list(row.menus, "献立一覧", readMenu);
  const records = list(row.records, "記録一覧", readRecord);
  unique(menus, "date", "献立の日付");
  unique(menus, "id", "献立ID");
  unique(records, "date", "記録の日付");
  unique(records, "id", "記録ID");
  return {
    className,
    studentCount,
    sourceName: string(row.sourceName, "参照元名称", true),
    sourceUrl,
    menus,
    records,
  };
}
