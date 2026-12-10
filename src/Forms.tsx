import { Observations, type Observation } from "./Observations";
import { useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import {
  backup,
  categories,
  readImport,
  sample,
} from "./data";
import type { Data, Item, Menu, RecordDay } from "./data";
import "./forms.css";

type Page = "settings" | "menus" | "record";
type Props = {
  templates: Observation[];
  observations: Observation[];
  page: Page;
  data: Data;
  date: string;
  onDate: (date: string) => void;
  go: (page: Page, date?: string) => void;
  commit: (data: Data) => Promise<void>;
  notify: (message: string) => void;
};

const scoreLabels = ["なし", "少量", "中量", "大量"];
const newItem = (): Item => ({
  id: crypto.randomUUID(),
  name: "",
  category: "主食",
});
const validUrl = (value: string) => {
  try {
    return ["https:", "http:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};
function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <label className="form-field">
      {title}
      {children}
    </label>
  );
}
function Action({
  children,
  onClick,
  danger = false,
}: {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={"form-btn" + (danger ? " danger" : "")}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function useAction(notify: Props["notify"]) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(work: () => Promise<void>, message?: string) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await work();
      if (message) notify(message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "処理できませんでした。空き容量などを確認してください。",
      );
    } finally {
      setBusy(false);
    }
  }
  return { busy, run, error };
}
function FileButton({
  children,
  accept,
  onFile,
  capture,
}: {
  children: ReactNode;
  accept: string;
  onFile: (file: File) => void;
  capture?: "environment";
}) {
  function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onFile(file);
  }
  return (
    <label className="form-btn form-file">
      {children}
      <input type="file" accept={accept} capture={capture} onChange={read} />
    </label>
  );
}
function Settings({ templates, data, commit, notify }: Props) {
  const [name, setName] = useState(data.className);
  const [count, setCount] = useState(
    data.studentCount ? String(data.studentCount) : "",
  );
  const [source, setSource] = useState(data.sourceName);
  const [url, setUrl] = useState(data.sourceUrl);
  const { busy, run, error } = useAction(notify);
  function reflect(next: Data) {
    setName(next.className);
    setCount(next.studentCount ? String(next.studentCount) : "");
    setSource(next.sourceName);
    setUrl(next.sourceUrl);
  }
  async function replace(next: Data) {
    await commit(next);
    reflect(next);
  }
  async function importFile(file: Blob) {
    const next = await readImport(file);
    if (!confirm("現在の設定・献立・記録をバックアップで置き換えますか？")) return;
    await replace(next);
    notify("バックアップを読み込みました");
  }
  return (
    <div className="form-workspace">
      <h1>設定</h1>
      <fieldset disabled={busy} className="form-stack">
        <form
          className="form-panel"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              if (
                !name.trim() ||
                !Number.isSafeInteger(Number(count)) ||
                Number(count) < 1
              )
                throw Error("クラス名と正の整数の在籍人数を入力してください。");
              await commit({
                ...data,
                className: name.trim(),
                studentCount: Number(count),
              });
            }, "クラス情報を保存しました");
          }}
        >
          <h2>クラス情報</h2>
          <div className="form-grid">
            <Field title="クラス名">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例：5年2組"
              />
            </Field>
            <Field title="在籍人数（人）">
              <input
                required
                type="number"
                min="1"
                step="1"
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
            </Field>
          </div>
          <div>
            <button className="form-btn primary">クラス情報を保存</button>
          </div>
        </form>
        <form
          className="form-panel"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              if (url.trim() && !validUrl(url.trim()))
                throw Error(
                  "参照元には https または http で始まるURLを入力してください。",
                );
              await commit({
                ...data,
                sourceName: source.trim(),
                sourceUrl: url.trim(),
              });
            }, "献立表の参照元を保存しました");
          }}
        >
          <h2>献立表の参照元</h2>
          <p className="form-subtle">
            毎月の献立表が掲載される学校や自治体のページを登録できます。
          </p>
          <Field title="参照元の名称">
            <input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="例：学校の献立表"
            />
          </Field>
          <Field title="掲載ページのURL（任意）">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://"
            />
          </Field>
          <div className="form-actions">
            <button className="form-btn primary">参照元を保存</button>
            {validUrl(data.sourceUrl) && (
              <a
                className="form-btn"
                href={data.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
              >
                登録した参照元を開く
              </a>
            )}
            {(data.sourceName || data.sourceUrl) && (
              <Action
                danger
                onClick={() => {
                  if (confirm("登録した参照元を削除しますか？"))
                    void run(async () => {
                      await commit({ ...data, sourceName: "", sourceUrl: "" });
                      setUrl("");
                      setSource("");
                    }, "参照元を削除しました");
                }}
              >
                参照元を削除
              </Action>
            )}
          </div>
        </form>
        <section className="form-panel">
          <h2>サンプルデータの初期化</h2>
          <p>このブラウザの設定・献立・記録・添付写真を初期状態に戻します。</p>
                <Action
                  onClick={() => {
                    if (confirm("入力した記録と写真も削除されます。初期状態に戻しますか？"))
                      void run(
                        () => replace(sample(templates)),
                        "サンプルを初期化しました",
                      );
                  }}
                >
                  サンプルを初期化
                </Action>
        </section>
        <section className="form-panel">
          <h2>バックアップ</h2>
          <p>設定・献立・記録・添付写真をJSONファイルに保存できます。</p>
          <div className="form-actions">
            <Action onClick={() => void run(async () => backup("sample", data))}>
              JSONを書き出す
            </Action>
            <FileButton
              accept=".json,application/json"
              onFile={(file) => {
                void run(() => importFile(file));
              }}
            >
              JSONを読み込む
            </FileButton>
          </div>
        </section>
      </fieldset>
      {error && (
        <p className="form-alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
function Menus({ observations, data, date, onDate, commit, notify, go }: Props) {
  const existing = data.menus.find((menu) => menu.date === date);
  const [items, setItems] = useState<Item[]>(
    () => existing?.menuItems.map((item) => ({ ...item })) ?? [newItem()],
  );
  const [filter, setFilter] = useState("");
  const { busy, run, error } = useAction(notify);
  const listed = data.menus
    .filter((menu) => !filter || menu.date === filter)
    .sort((a, b) => b.date.localeCompare(a.date));
  const update = (id: string, changes: Partial<Item>) =>
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  return (
    <div className="form-workspace">
      <h1>献立管理</h1>
      <Observations rows={observations}/>
      <form
        className="form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            if (!items.length || items.some((item) => !item.name.trim()))
              throw Error("料理名を1品以上入力してください。");
            const menu: Menu = {
              date,
              id: existing?.id ?? crypto.randomUUID(),
              menuItems: items.map((item) => ({
                ...item,
                name: item.name.trim(),
              })),
            };
            await commit({
              ...data,
              menus: [...data.menus.filter((m) => m.date !== date), menu],
            });
          }, "献立を保存しました");
        }}
      >
        <div className="form-section-head">
          <h2>{existing ? "献立を編集" : "献立を登録"}</h2>
          {validUrl(data.sourceUrl) && (
            <a
              className="form-btn"
              href={data.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {data.sourceName || "献立表"}を開く
            </a>
          )}
        </div>
        <Field title="献立の日付">
          <input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            required
            value={date}
            onChange={(e) => {
              if (e.target.value) onDate(e.target.value);
            }}
          />
        </Field>
        {items.map((item, i) => (
          <div className="dish-fields" key={item.id}>
            <Field title={"料理名（" + (i + 1) + "品目）"}>
              <input
                value={item.name}
                required
                placeholder="例：わかめごはん"
                onChange={(e) => update(item.id, { name: e.target.value })}
              />
            </Field>
            <Field title="料理区分">
              <select
                value={item.category}
                onChange={(e) => update(item.id, { category: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Action
              onClick={() => setItems(items.filter((it) => it.id !== item.id))}
            >
              取り除く
            </Action>
          </div>
        ))}
        <div className="form-actions">
          <Action
            onClick={() =>
              setItems([
                ...items,
                {
                  ...newItem(),
                  category: categories[Math.min(items.length, 5)],
                },
              ])
            }
          >
            ＋ 料理を追加
          </Action>
        </div>
        <div className="form-actions">
          <button disabled={busy} className="form-btn primary">
            献立を保存
          </button>
          {existing && (
            <>
              <Action onClick={() => go("record", date)}>
                この日の給食記録
              </Action>
              <Action
                danger
                onClick={() => {
                  if (
                    confirm(
                      "この日の献立を削除しますか？ 保存済みの給食記録は保持されます。",
                    )
                  )
                    void run(async () => {
                      await commit({
                        ...data,
                        menus: data.menus.filter((m) => m.date !== date),
                      });
                      setItems([newItem()]);
                    }, "献立を削除しました");
                }}
              >
                献立を削除
              </Action>
            </>
          )}
        </div>
        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
      </form>
      <section className="form-panel">
        <h2>登録済みの献立</h2>
        <Field title="日付で検索">
          <input
            type="date"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </Field>
        {listed.length === 0 && (
          <p className="form-subtle">該当する献立がありません。</p>
        )}
        {listed.map((menu) => (
          <div key={menu.date} className="menu-list-row">
            <div>
              <strong>{menu.date}</strong>
              <p className="form-subtle">
                {menu.menuItems.map((i) => i.name).join("・")}
              </p>
            </div>
            <Action
              onClick={() => {
                onDate(menu.date);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              編集
            </Action>
          </div>
        ))}
      </section>
    </div>
  );
}

async function compressPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/"))
    throw Error("画像ファイルを選んでください。");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw Error("画像を読み込めません。JPEGまたはPNGをお試しください。");
    });
    const scale = Math.min(
      1,
      960 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error("画像を縮小できませんでした。");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.74);
  } finally {
    URL.revokeObjectURL(url);
  }
}
type UnservedDraft = {
  id: string;
  name: string;
  quantity: string;
  unit: string;
};

function DailyRecord({
  data,
  date,
  onDate,
  commit,
  notify,
  go,
}: Props) {
  const menu = data.menus.find((m) => m.date === date);
  const prev = data.records.find((r) => r.date === date);
  const enrolled = prev?.studentCount ?? data.studentCount;
  const [attendance, setAttendance] = useState(
    prev ? String(prev.attendanceCount) : "",
  );
  const [leftovers, setLeftovers] = useState<RecordDay["leftovers"]>(
    () =>
      prev?.leftovers.map((l) => ({ ...l })) ??
      menu?.menuItems.map((it) => ({
        menuItemId: it.id,
        name: it.name,
        category: it.category,
        amountLevel: null,
      })) ??
      [],
  );
  const [mixed, setMixed] = useState(prev?.mixed ?? false);
  const [unserved, setUnserved] = useState<UnservedDraft[]>(() =>
    (prev?.unservedItems ?? []).map((it) => ({
      ...it,
      quantity: String(it.quantity),
      id: crypto.randomUUID(),
    })),
  );
  const { busy, run, error } = useAction(notify);
  function modifyLeftover(
    id: string,
    changes: Partial<RecordDay["leftovers"][number]>,
  ) {
    setLeftovers((old) =>
      old.map((item) =>
        item.menuItemId === id ? { ...item, ...changes } : item,
      ),
    );
  }
  function modifyUnserved(id: string, changes: Partial<UnservedDraft>) {
    setUnserved((old) =>
      old.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  }
  function attach(id: string, file: File) {
    void run(
      async () => modifyLeftover(id, { photo: await compressPhoto(file) }),
      "写真を追加しました。記録を保存すると確定します",
    );
  }
  const ready = (menu || prev) && enrolled > 0;
  return (
    <div className="form-workspace">
      <h1>毎日の給食記録</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            if (
              !ready ||
              !attendance ||
              !Number.isSafeInteger(+attendance) ||
              +attendance < 0 ||
              +attendance > enrolled
            )
              throw Error(
                "給食を食べた人数を0から在籍人数までの整数で入力してください。",
              );
            const unservedItems = unserved.map((item) => {
              const name = item.name.trim(),
                unit = item.unit.trim(),
                quantity = Number(item.quantity);
              if (
                !name ||
                !unit ||
                !item.quantity.trim() ||
                !Number.isFinite(quantity) ||
                quantity < 0
              )
                throw Error("未配膳の品目名・数量・単位を確認してください。");
              if (
                name === "牛乳" &&
                (unit !== "本" || !Number.isSafeInteger(quantity))
              )
                throw Error("牛乳の数量は本数（整数）で入力してください。");
              return { name, unit, quantity };
            });
            const day: RecordDay = {
              id: prev?.id ?? crypto.randomUUID(),
              date,
              origin: "visitor",
              attendanceCount: +attendance,
              studentCount: enrolled,
              mixed,
              leftovers,
              unservedItems,
            };
            await commit({
              ...data,
              records: [...data.records.filter((r) => r.date !== date), day],
            });
          }, "給食記録を保存しました");
        }}
      >
        <fieldset className="form-stack" disabled={busy}>
          <section className="form-panel">
            <h2>給食の基本情報</h2>
            {prev?.id === "demo-photo-" + date && <p>体験用に撮影した写真です。初期の人数と残食スコアは操作用の設定値です。</p>}
            {prev && prev.id !== "demo-photo-" + date && <p>{prev.origin === "sample" ? "架空のサンプル記録" : "このブラウザで入力した記録"}</p>}
            <div className="form-grid">
              <Field title="記録の日付">
                <input
                  type="date"
                  min="0001-01-01"
                  max="9999-12-31"
                  required
                  value={date}
                  onChange={(e) => {
                    if (e.target.value) onDate(e.target.value);
                  }}
                />
              </Field>
              {enrolled > 0 && (
                <Field title={"給食を食べた人数（在籍" + enrolled + "人）"}>
                  <input
                    type="number"
                    min="0"
                    max={enrolled}
                    step="1"
                    required
                    value={attendance}
                    placeholder="人数を入力"
                    onChange={(e) => setAttendance(e.target.value)}
                  />
                </Field>
              )}
            </div>
            {enrolled < 1 && (
              <div>
                <p className="form-subtle">
                  給食の記録を始めるには、クラス名と在籍人数を設定してください。
                </p>
                  <Action onClick={() => go("settings")}>
                    クラス情報を設定
                  </Action>
              </div>
            )}
            {!menu && !prev && (
              <div>
                <p className="form-subtle">
                  選択した日の献立はまだ登録されていません。
                </p>
                  <Action onClick={() => go("menus", date)}>
                    この日の献立を登録
                  </Action>
              </div>
            )}
          </section>
          {ready && (
            <>
              <section className="form-panel">
                <h2>食缶に戻された残食</h2>
                <p className="form-subtle">
                  料理ごとに残食の段階を選びます。確認できなかった料理は「未記録」のまま保存できます。
                </p>
                {leftovers.map((it) => (
                  <article className="form-item" key={it.menuItemId}>
                    <div className="dish-label">
                      <span className="dish-tag">{it.category}</span>
                      <h3>{it.name}</h3>
                    </div>
                    <div
                      className="score-group"
                      role="group"
                      aria-label={it.name + "の残食スコア"}
                    >
                      {["未記録", ...scoreLabels].map((label, i) => {
                        const score = i === 0 ? null : i - 1;
                        return (
                          <button
                            type="button"
                            key={label}
                            aria-pressed={it.amountLevel === score}
                            onClick={() =>
                              modifyLeftover(it.menuItemId, {
                                amountLevel: score,
                              })
                            }
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    {it.photo && (
                      <img
                        alt={it.name + "の残食写真"}
                        className="form-photo"
                        src={it.photo}
                      />
                    )}
                    <div className="form-actions">
                      <FileButton
                        accept="image/*"
                        onFile={(file) => attach(it.menuItemId, file)}
                      >
                        写真を選ぶ
                      </FileButton>
                      <FileButton
                        accept="image/*"
                        capture="environment"
                        onFile={(file) => attach(it.menuItemId, file)}
                      >
                        撮影する
                      </FileButton>
                      {it.photo && (
                        <Action
                          onClick={() =>
                            modifyLeftover(it.menuItemId, { photo: undefined })
                          }
                        >
                          写真を外す
                        </Action>
                      )}
                    </div>
                  </article>
                ))}
                <label className="form-check">
                  <input
                    type="checkbox"
                    checked={mixed}
                    onChange={(e) => setMixed(e.target.checked)}
                  />
                  食べ残しと未配膳の余りが混在し、区別できなかった
                </label>
              </section>
              <section className="form-panel">
                <h2>未配膳の余り</h2>
                <p className="form-subtle">
                  配る前に余った品目と数量を記録します。
                </p>
                {unserved.map((item) => (
                  <div className="unserved-fields" key={item.id}>
                    <Field title="品目名">
                      <input
                        required
                        value={item.name}
                        onChange={(e) =>
                          modifyUnserved(
                            item.id,
                            e.target.value.trim() === "牛乳"
                              ? { name: e.target.value, unit: "本" }
                              : { name: e.target.value },
                          )
                        }
                      />
                    </Field>
                    <Field title="数量">
                      <input
                        type="number"
                        min="0"
                        step={item.name.trim() === "牛乳" ? "1" : "any"}
                        required
                        value={item.quantity}
                        onChange={(e) =>
                          modifyUnserved(item.id, { quantity: e.target.value })
                        }
                      />
                    </Field>
                    <Field title="単位">
                      <input
                        required
                        value={item.unit}
                        readOnly={item.name.trim() === "牛乳"}
                        onChange={(e) =>
                          modifyUnserved(item.id, { unit: e.target.value })
                        }
                      />
                    </Field>
                    <Action
                      onClick={() =>
                        setUnserved(unserved.filter((i) => i.id !== item.id))
                      }
                    >
                      取り除く
                    </Action>
                  </div>
                ))}
                <div className="form-actions">
                  <Action
                    onClick={() =>
                      setUnserved([
                        ...unserved,
                        {
                          id: crypto.randomUUID(),
                          name: "牛乳",
                          unit: "本",
                          quantity: "",
                        },
                      ])
                    }
                  >
                    ＋ 牛乳を追加
                  </Action>
                  <Action
                    onClick={() =>
                      setUnserved([
                        ...unserved,
                        {
                          id: crypto.randomUUID(),
                          name: "",
                          unit: "",
                          quantity: "",
                        },
                      ])
                    }
                  >
                    ＋ ほかの品目を追加
                  </Action>
                </div>
              </section>
              <div className="form-actions">
                <button className="form-btn primary">記録を保存</button>
                {prev && (
                  <Action
                    danger
                    onClick={() => {
                      if (confirm("この日の給食記録と添付写真を削除しますか？"))
                        void run(async () => {
                          await commit({
                            ...data,
                            records: data.records.filter(
                              (record) => record.date !== date,
                            ),
                          });
                          setAttendance("");
                          setMixed(false);
                          setUnserved([]);
                          setLeftovers(
                            menu?.menuItems.map((it) => ({
                              menuItemId: it.id,
                              name: it.name,
                              category: it.category,
                              amountLevel: null,
                            })) ?? [],
                          );
                        }, "給食記録を削除しました");
                    }}
                  >
                    この記録を削除
                  </Action>
                )}
              </div>
            </>
          )}
        </fieldset>
        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
function RecordPage(props: Props) {
  const [showLocal, setShowLocal] = useState(false);
  if (!props.observations.length) return <DailyRecord {...props} />;
  if (showLocal) return <>
    <button className="text-link" onClick={() => setShowLocal(false)}>実際の観察記録に戻る</button>
    <DailyRecord {...props} />
  </>;
  return <div className="form-workspace">
    <h1>毎日の給食記録</h1>
    <Field title="記録の日付">
      <input type="date" required min="0001-01-01" max="9999-12-31" value={props.date}
        onChange={e => { if (e.target.value) props.onDate(e.target.value); }} />
    </Field>
    <Observations rows={props.observations}/>
    <div><Action onClick={() => setShowLocal(true)}>体験用の記録を開く</Action></div>
  </div>;
}
export function Forms(props: Props) {
  if (props.page === "settings")
    return <Settings {...props} />;
  if (props.page === "menus")
    return <Menus key={props.date} {...props} />;
  return <RecordPage key={props.date} {...props} />;
}
export default Forms;
