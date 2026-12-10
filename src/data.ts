import type { Observation } from "./Observations";
import Dexie, { type Table } from "dexie";

export * from "./schema";
import {
  categories,
  empty,
  localDate,
  parseNotebook,
  type Data,
  type Menu,
} from "./schema";
export function today() {
  return localDate(new Date());
}

const menusOfWeek = [
  ["ごはん", "さばのみそ煮", "青菜のおひたし", "豆腐のみそ汁", "牛乳"],
  ["麦ごはん", "鶏肉の照り焼き", "ひじきの煮物", "わかめスープ", "牛乳"],
  ["丸パン", "白身魚のフライ", "キャベツのサラダ", "野菜スープ", "牛乳"],
  ["ごはん", "豚肉のしょうが焼き", "青菜のおひたし", "かきたま汁", "牛乳"],
  ["麦ごはん", "チキンカレー", "キャベツのサラダ", "コンソメスープ", "牛乳"],
];

function exampleMenu(date: string, index: number): Menu {
  return {
    id: "menu-" + date,
    date,
    menuItems: menusOfWeek[index % menusOfWeek.length].map((name, i) => ({
      id: date + "-" + i,
      name,
      category: categories[i],
    })),
  };
}

// 架空の学校の給食実施期間。長期休業と祝日・振替休日の周辺を除く。
function sampleSchoolDay(date: Date) {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  const terms = [[116,131],[201,210],[301,315],[410,425],[510,630],
    [701,710],[905,912],[1016,1031],[1106,1120],[1126,1220]];
  return date.getDay() >= 1 && date.getDay() <= 5 &&
    terms.some(([start, end]) => md >= start && md <= end);
}

export function sample(templates: Observation[]): Data {
  const data: Data = { ...empty(), className: "体験クラス", studentCount: 32 };
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  if (sampleSchoolDay(cursor)) data.menus.push(exampleMenu(localDate(cursor), 0));
  for (let i = 0; i < 20; i++) {
    do {
      cursor.setDate(cursor.getDate() - 1);
    } while (!sampleSchoolDay(cursor));
    const date = localDate(cursor);
    const menu = exampleMenu(date, i + Math.floor(i / 5));
    const absent = [2, 1, 4, 0, 3, 1, 2][i % 7];
    data.menus.push(menu);
    data.records.push({
      id: "record-" + date,
      date,
      origin: "sample",
      attendanceCount: 32 - absent,
      studentCount: 32,
      mixed: false,
      leftovers: menu.menuItems.map(({ id, name, category }, j) => ({
        menuItemId: id,
        name,
        category,
        amountLevel:
          j === 4
            ? 0
            : Math.min(
                3,
                ((i + j) % 3 === 0 ? 1 : 0) +
                  (j === 2 ? 1 : 0) +
                  (cursor.getDay() === 3 ? 1 : 0),
              ),
      })),
      unservedItems:
        absent > 0 ? [{ name: "牛乳", quantity: absent, unit: "本" }, { name: menu.menuItems[0].name, quantity: absent * 80, unit: "g" }] : [],
    });
  }
  for (const template of templates) installTemplate(data, template);
  return data;
}

// Only replace an untouched generated menu and record. Keep edits for the whole day together.
function installTemplate(data: Data, template: Observation) {
  const { date, dishes, studentCount, attendanceCount } = template;
  if (template.purpose !== "demo" || studentCount === null || attendanceCount === null) return;
  const menu = data.menus.find(m => m.date === date);
  const record = data.records.find(r => r.date === date);
  if (record && (record.origin !== "sample" || record.id !== "record-" + date)) return;
  if (menu && !menusOfWeek.some((_, i) => {
    const expected = exampleMenu(date, i);
    return menu.id === expected.id && menu.menuItems.length === expected.menuItems.length &&
      menu.menuItems.every((item, j) => item.id === expected.menuItems[j].id &&
        item.name === expected.menuItems[j].name && item.category === expected.menuItems[j].category);
  })) return;
  const menuItems = dishes.map(({ name, category }, i) => ({ id: date + "-photo-" + i, name, category }));
  data.menus = [...data.menus.filter(m => m.date !== date), { id: "demo-menu-" + date, date, menuItems }];
  data.records = [...data.records.filter(r => r.date !== date), {
    id: "demo-photo-" + date, date, origin: "sample", attendanceCount, studentCount, mixed: false,
    leftovers: menuItems.map(({ id, name, category }, i) => ({
      menuItemId: id, name, category, amountLevel: dishes[i].amountLevel,
      photo: dishes[i].photoFile ? "sample-photos/" + dishes[i].photoFile : undefined,
    })),
    unservedItems: [],
  }];
}

type Stored = { mode: "sample"; revision: number; installedDates?: string[]; data: Data };
class NotebookDB extends Dexie {
  notebooks!: Table<Stored, "sample">;
  constructor() {
    super("NOKOSCOPE-web:" + new URL(".", document.baseURI).pathname);
    this.version(1).stores({ notebooks: "mode" });
  }
}
const db = new NotebookDB();
const revisions = new Map<"sample", number>();

export async function load(mode: "sample", templates: Observation[]): Promise<Data> {
  return db.transaction("rw", db.notebooks, async () => {
    let row = await db.notebooks.get(mode);
    if (!row) {
      row = { mode, revision: 1, installedDates: templates.map(t => t.date), data: sample(templates) };
      await db.notebooks.add(row);
    } else {
      const pending = templates.filter(t => !row!.installedDates?.includes(t.date));
      if (pending.length) {
        for (const template of pending) installTemplate(row.data, template);
        row.installedDates = [...(row.installedDates ?? []), ...pending.map(t => t.date)];
        row.revision++;
        await db.notebooks.put(row);
      }
    }
    revisions.set(mode, row.revision);
    return parseNotebook(row.data);
  });
}

export async function save(mode: "sample", data: Data): Promise<void> {
  const expected = revisions.get(mode);
  try {
    await db.transaction("rw", db.notebooks, async () => {
      const row = await db.notebooks.get(mode);
      if (!row || row.revision !== expected) {
        throw new Error(
          "最新の保存内容と一致しません。再読み込みしてから編集してください。",
        );
      }
      await db.notebooks.put({ ...row, revision: row.revision + 1, data });
    });
    revisions.set(mode, expected! + 1);
  } catch (error) {
    if (error instanceof Error && error.name === "QuotaExceededError") {
      throw new Error(
        "ブラウザの保存容量が不足しています。添付画像を減らしてから保存してください。",
      );
    }
    throw error;
  }
}

export function backup(mode: "sample", data: Data): void {
  const blob = new Blob(
    [JSON.stringify({ app: "NOKOSCOPE", version: 1, mode, data })],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "NOKOSCOPE-" + mode + "-" + today() + ".json";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function readImport(file: Blob) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error("JSONファイルを読み込めませんでした。");
  }
  const envelope = parsed as {
    app?: string;
    version?: number;
    mode?: "sample";
    data?: unknown;
  } | null;
  if (envelope?.app !== "NOKOSCOPE" || envelope.version !== 1)
    throw new Error("バックアップの形式が違います。");
  if (envelope.mode !== "sample") throw new Error("体験版のバックアップを選んでください。");
  return parseNotebook(envelope.data);
}
