import { Observations, readObservations, type Observation } from "./Observations";
import { Chart as ChartJS } from "chart.js";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Aperture,
  LayoutDashboard,
  NotebookPen,
  BookOpen,
  ChartNoAxesCombined,
  Settings2,
  ChevronRight,
  FlaskConical,
  Check,
} from "lucide-react";
import {
  load,
  save,
  today,
  type Data,
  type RecordDay,
} from "./data";
import { Forms } from "./Forms";
import { Analysis, Trend } from "./Analysis";
import { LunchArt } from "./LunchArt";
import "./style.css";

const links = [
  { id: "dashboard", label: "ダッシュボード", icon: LayoutDashboard },
  { id: "record", label: "給食の記録", icon: NotebookPen },
  { id: "menus", label: "献立管理", icon: BookOpen },
  { id: "analysis", label: "分析・改善ヒント", icon: ChartNoAxesCombined },
  { id: "settings", label: "設定", icon: Settings2 },
] as const;
type Page = (typeof links)[number]["id"];
const readPage = (): Page =>
  links.find((link) => link.id === location.hash.slice(1))?.id ?? "dashboard";
const formatDate = (s: string, long = false) =>
  new Date(s + "T12:00:00").toLocaleDateString("ja-JP", {
    year: long ? "numeric" : undefined,
    month: "long",
    day: "numeric",
    weekday: "short",
  });
function average(records: RecordDay[]) {
  const levels = records
    .filter((r) => !r.mixed)
    .flatMap((r) =>
      r.leftovers.flatMap((l) =>
        l.amountLevel === null ? [] : [l.amountLevel],
      ),
    );
  return levels.length
    ? (levels.reduce((a, b) => a + b, 0) / levels.length).toFixed(1)
    : "—";
}
function Dashboard({
  observations,
  data,
  go,
}: {
  data: Data;
  observations: Observation[];
  go: (p: Page, d?: string) => void;
}) {
  const [days, setDays] = useState(data.records.some(r => Date.now() - new Date(r.date + "T12:00:00").getTime() < 30 * 86400000) ? 30 : 0);
  const date = today(),
    menu = data.menus.find((m) => m.date === date),
    current = data.records.find((r) => r.date === date);
  const milk = data.records
    .filter((record) => !record.mixed)
    .reduce(
      (total, record) =>
        total +
        record.unservedItems
          .filter((item) => item.name.trim() === "牛乳" && item.unit === "本")
          .reduce((sum, item) => sum + item.quantity, 0),
      0,
    );
  const stats = [
    { name: "在籍人数", value: data.studentCount || "—", unit: "人" },
    { name: "記録日数", value: data.records.length, unit: "日" },
    { name: "平均残食スコア", value: average(data.records), unit: "/ 3" },
    { name: "未配膳の牛乳", value: milk, unit: "本" },
  ];
  return (
    <>
      <div className="page-title">
        <h1>給食の観察ノート</h1>
      </div>
      {data.records.filter(r => r.id === "demo-photo-" + r.date).map(r =>
        <button className="text-link" key={r.id} onClick={() => go("record", r.date)}>
          {formatDate(r.date)}の写真付き給食記録を開く
        </button>)}
      <Observations rows={observations}/>
      <section className="today-sheet" aria-label="今日の給食">
        <div className="calendar-leaf">
          <time dateTime={date}>
            <span>{date.slice(0, 4)} 年</span>
            <strong>
              {date.slice(5, 7)}
              <i>/</i>
              {date.slice(8)}
            </strong>
            <span>
              {new Date(date + "T12:00:00").toLocaleDateString("ja-JP", {
                weekday: "long",
              })}
            </span>
          </time>
          <LunchArt />
        </div>
        <div className="today-menu">
          <div className="line-heading">
            <h2>今日の献立{observations.some(row => row.date === date) && "（体験入力用）"}</h2>
            <button className="text-link" onClick={() => go("menus", date)}>
              献立を管理する
            </button>
          </div>
          {menu ? (
            <dl className="menu-lines">
              {menu.menuItems.map((item) => (
                <div key={item.id}>
                  <dt>{item.category}</dt>
                  <dd>{item.name}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="empty-msg">
              今日の献立は未登録です。「献立を管理する」から料理を追加できます。
            </p>
          )}
          <div className="record-action">
            <button
              className="record-button"
              onClick={() => go("record", date)}
            >
              <NotebookPen size={17} />
              {current ? "今日の記録を編集する" : "今日の給食を記録する"}
            </button>
            {current && <span>給食人数 {current.attendanceCount} 人</span>}
          </div>
        </div>
      </section>
      <div className="dashboard-grid">
        <section className="trend">
          <div className="line-heading">
            <h2>残食スコアの推移</h2>
            <select
              aria-label="推移の期間"
              value={days}
              onChange={(e) => setDays(+e.target.value)}
            >
              <option value={0}>全期間</option>
              <option value={7}>直近7日間</option>
              <option value={30}>直近30日間</option>
            </select>
          </div>
          <p className="chart-key">記録日ごとの平均スコア（0〜3）</p>
          <Trend records={data.records} days={days} />
          <button className="text-link" onClick={() => go("analysis")}>
            詳しい分析を見る
          </button>
        </section>
        <section className="totals">
          <div className="line-heading">
            <h2>観察の集計</h2>
            <small>全期間</small>
          </div>
          <dl>
            {stats.map((s) => (
              <div key={s.name}>
                <dt>{s.name}</dt>
                <dd>
                  {s.value}
                  <small>{s.unit}</small>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section className="card panel recent">
        <div className="card-head">
          <h2>
            <BookOpen />
            最近の給食記録
          </h2>
          {current && <span>今日の給食人数 {current.attendanceCount}人</span>}
        </div>
        {data.records.length ? (
          [...data.records]
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 5)
            .map((r) => (
              <button
                className="recent-row"
                key={r.id}
                onClick={() => go("record", r.date)}
              >
                <b>{formatDate(r.date)} <small>{r.origin === "sample" ? "体験用" : "体験入力"}</small></b>
                <span>{r.attendanceCount} 人</span>
                <span>スコア {average([r])}</span>
                <ChevronRight size={16} />
              </button>
            ))
        ) : (
          <div className="empty-msg">
            {data.studentCount
              ? "献立と最初の給食記録を登録しましょう。"
              : "設定でクラス名と在籍人数を登録して始めましょう。"}
            <button
              className="secondary"
              onClick={() => go(data.studentCount ? "menus" : "settings")}
            >
              {data.studentCount ? "献立管理へ" : "初期設定へ"}
            </button>
          </div>
        )}
      </section>
      <p className="sample-foot">
          <FlaskConical size={14} />
          全情コン向けの体験版です。架空データは操作体験用です。入力した記録と写真はこのブラウザ内に保存されます。
      </p>
    </>
  );
}
function App() {
  const [data, setData] = useState<Data | null>(null);
  const [observed, setObserved] = useState<Observation[]>([]);
  const [observedError, setObservedError] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState<Page>(readPage);
  const [date, setDate] = useState(today);
  const [message, notify] = useState("");
  useEffect(() => {
    async function openNotebook() {
      const rows = await readObservations().catch(() => {
        setObservedError("写真付きの初期データを読み込めませんでした。再読み込みしてください。");
        return [];
      });
      setObserved(rows);
      setData(await load("sample", rows.filter(row => row.purpose === "demo")));
    }
    openNotebook().catch(e => setError(e.message));
  }, []);
  useEffect(() => {
    const sync = () => {
      setPage(readPage());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 4200);
      return () => clearTimeout(t);
    }
  }, [message]);
  function go(p: Page, d?: string) {
    if (d) setDate(d);
    setPage(p);
    location.hash = p;
    window.scrollTo(0, 0);
  }
  async function commit(next: Data) {
    await save("sample", next);
    setData(next);
  }

  return (
    <div className="shell">
      <header className="masthead">
        <div className="mast-inner">
          <a className="brand" href="#dashboard">
            <Aperture aria-hidden="true" />
            <strong>NOKOSCOPE</strong>
          </a>
          <span className="concept">
            See the Waste.
            <br />
            Discover the Why.
          </span>
          <div className="account">
            <button className="class-setting" onClick={() => go("settings")}>{data?.className}</button>
            <span className="mode">サンプル体験版</span>
          </div>
        </div>
        <nav aria-label="主な画面">
          {links.map(({id, label}) => <button key={id} aria-current={page === id ? "page" : undefined} onClick={() => go(id)}>{label}</button>)}
        </nav>
      </header>
      <div className="workspace"><main>
        {observedError && <p role="alert">{observedError}</p>}
        {error ? <p role="alert">{error} <button onClick={() => location.reload()}>再読み込み</button></p>
          : !data ? <p>読み込み中…</p> : page === "dashboard" ? <>
            <Dashboard data={data} go={go} observations={observed.filter(row => !row.purpose)} />
          </> : page === "analysis" ? <Analysis data={data}/>
          : <Forms key={page} templates={observed.filter(row => row.purpose === "demo")} observations={observed.filter(row => !row.purpose && row.date === date)} {...{page, data, date, onDate: setDate, go, commit, notify}}/>
          }
      </main></div>
      {message && (
        <div role="status" className="toast">
          <Check size={18} />
          {message}
        </div>
      )}
    </div>
  );
}
ChartJS.defaults.font.family = getComputedStyle(
  document.documentElement,
).fontFamily;
createRoot(document.getElementById("root")!).render(<App />);
