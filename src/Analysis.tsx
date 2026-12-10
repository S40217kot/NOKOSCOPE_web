import { useMemo, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  BarElement,
  type ChartOptions,
} from "chart.js";
import { Bar, Line } from "react-chartjs-2";
import type { Data, RecordDay } from "./data";
import "./analysis.css";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  BarElement,
);

const green = "#36584c";
const orange = "#ae552f";
const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
const dateOf = (day: string) => new Date(day + "T12:00:00");
const keyOf = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const shortDate = (day: string) =>
  day.slice(5).split("-").map(Number).join("/");
const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

function scores(record: RecordDay) {
  if (record.mixed) return [];
  return record.leftovers.flatMap((l) =>
    l.amountLevel === null ? [] : [l.amountLevel],
  );
}

function inPeriod(records: RecordDay[], days: number) {
  const end = new Date(),
    start = new Date(end);
  start.setDate(start.getDate() - days + 1);
  return records
    .filter(
      (r) =>
        !Number.isFinite(days) ||
        days <= 0 ||
        (r.date >= keyOf(start) && r.date <= keyOf(end)),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

function group<K>(items: { key: K; value: number }[]) {
  const groups = new Map<K, number[]>();
  for (const { key, value } of items) {
    const list = groups.get(key);
    if (list) list.push(value);
    else groups.set(key, [value]);
  }
  return [...groups].map(([key, values]) => ({
    key,
    value: mean(values)!,
    count: values.length,
  }));
}

function dayAverages(records: RecordDay[]) {
  return records.map((r) => ({ date: r.date, value: mean(scores(r)) }));
}

const axis = {
  grid: { color: "#e6ece8", drawTicks: false },
  border: { display: false },
  ticks: { color: "#68776f", padding: 8, font: { size: 12 } },
};
const xAxis = {
  ...axis,
  grid: { display: false },
  ticks: { ...axis.ticks, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 },
};
const yAxis = {
  ...axis,
  min: 0,
  max: 3,
  ticks: { ...axis.ticks, stepSize: 1 },
};
const options: ChartOptions<"line"> = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { intersect: false, mode: "index" },
  scales: { x: xAxis, y: yAxis },
  plugins: {
    tooltip: {
      callbacks: {
        label: (ctx) => "平均残食スコア " + Number(ctx.parsed.y).toFixed(2),
      },
    },
  },
};

type Point = { date: string; value: number | null };
function TrendPlot({ points }: { points: Point[] }) {
  if (!points.some((p) => p.value !== null))
    return (
      <p className="analysis-empty">
        残食スコアを入力すると、ここに推移が表示されます。
      </p>
    );
  return (
    <div className="analysis-plot">
      <Line
        aria-label="記録日の平均残食スコアの推移"
        role="img"
        options={options}
        data={{
          labels: points.map((p) =>
            p.date.length === 7 ? p.date.replace("-", "/") : shortDate(p.date),
          ),
          datasets: [
            {
              label: "平均残食スコア",
              data: points.map((p) => p.value),
              borderColor: green,
              fill: false,
              borderWidth: 2,
              pointRadius: points.length > 65 ? 0 : 2.8,
              pointHoverRadius: 5,
              pointBackgroundColor: "#fff",
              pointBorderColor: green,
              pointBorderWidth: 2,
              tension: 0.22,
              cubicInterpolationMode: "monotone",
            },
          ],
        }}
      />
    </div>
  );
}

export function Trend({
  records,
  days,
}: {
  records: RecordDay[];
  days: number;
}) {
  return <TrendPlot points={dayAverages(inPeriod(records, days))} />;
}

function periodKey(date: string, unit: string) {
  if (unit === "月別") return date.slice(0, 7);
  const d = dateOf(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return keyOf(d);
}
const milkCount = (r: RecordDay) =>
  r.unservedItems
    .filter((x) => x.name.trim() === "牛乳" && x.unit === "本")
    .reduce((s, x) => s + x.quantity, 0);

export function Analysis({ data }: { data: Data }) {
  const [days, setDays] = useState(() => inPeriod(data.records, 30).length ? 30 : 0);
  const [unit, setUnit] = useState("日別");
  const [grouping, setGrouping] = useState("料理別");
  const records = useMemo(
    () => inPeriod(data.records, days),
    [data.records, days],
  );
  const sortableDays = dayAverages(records);
  const measured = sortableDays.flatMap((x) =>
    x.value === null ? [] : [{ key: x.date, value: x.value }],
  );
  const points =
    unit === "日別"
      ? sortableDays
      : group(measured.map((x) => ({ ...x, key: periodKey(x.key, unit) }))).map(
          (x) => ({ date: x.key, value: x.value }),
        );
  const dish = group(
    records.flatMap((r) =>
      r.mixed
        ? []
        : r.leftovers.flatMap((l) =>
            l.amountLevel === null
              ? []
              : [{ key: l.name, value: l.amountLevel }],
          ),
    ),
  ).sort((a, b) => b.value - a.value);
  const ranking =
    grouping === "料理別"
      ? dish
      : group(
          records.flatMap((record) => {
            const value = mean(scores(record));
            if (value === null) return [];
            const items = record.leftovers
              .map((item) => [item.category, item.name])
              .sort(
                (a, b) =>
                  a[0].localeCompare(b[0], "ja") ||
                  a[1].localeCompare(b[1], "ja"),
              );
            return [{ key: JSON.stringify(items), value }];
          }),
        )
          .sort((a, b) => b.value - a.value)
          .map((entry) => ({
            ...entry,
            key: (JSON.parse(entry.key) as string[][])
              .map((item) => item[1])
              .join("・"),
          }));
  const byWeekday = group(
    measured.map((x) => ({ key: dateOf(x.key).getDay(), value: x.value })),
  );
  const repeatedDays = byWeekday
    .filter((x) => x.count >= 2)
    .sort((a, b) => b.value - a.value);
  const observations = records.filter((r) => !r.mixed);
  const attendanceMean = mean(observations.map((r) => r.attendanceCount)) ?? 0;
  const lower = observations.filter((r) => r.attendanceCount < attendanceMean);
  const higher = observations.filter(
    (r) => r.attendanceCount >= attendanceMean,
  );
  const lowerMilk = mean(lower.map(milkCount)) ?? 0;
  const higherMilk = mean(higher.map(milkCount)) ?? 0;
  const hints: { fact: string; idea: string }[] = [];
  const repeatedDishes = dish.filter((x) => x.count >= 2);
  const first = repeatedDishes[0],
    last = repeatedDishes.at(-1);
  if (measured.length >= 3 && first && last && first.value - last.value >= 0.5)
    hints.push({
      fact:
        first.key +
        "の平均スコアは" +
        first.value.toFixed(2) +
        "（" +
        first.count +
        "件）、" +
        last.key +
        "は" +
        last.value.toFixed(2) +
        "です。",
      idea: "献立の組み合わせや初回の盛り付け量を記録し、同じ料理の次回の結果と比べてみましょう。",
    });
  if (lower.length >= 2 && higher.length >= 2 && lowerMilk - higherMilk >= 1)
    hints.push({
      fact:
        "給食人数が期間平均（" +
        attendanceMean.toFixed(1) +
        "人）を下回る日は、未配膳の牛乳が平均" +
        lowerMilk.toFixed(1) +
        "本、ほかの日は" +
        higherMilk.toFixed(1) +
        "本でした。",
      idea: "人数の変更が発注・配膳のどの時点で反映されるか、提供数と合わせて確認してみましょう。",
    });
  const top = repeatedDays[0],
    bottom = repeatedDays.at(-1);
  if (top && bottom && top.value - bottom.value >= 0.4)
    hints.push({
      fact:
        weekdays[top.key] +
        "曜日の平均は" +
        top.value.toFixed(2) +
        "、" +
        weekdays[bottom.key] +
        "曜日は" +
        bottom.value.toFixed(2) +
        "でした。",
      idea: "曜日ごとの献立や給食時間に違いがあるか、次の記録で確かめてみましょう。",
    });
  const sourceNotes = [
    records.filter((r) => r.mixed).length + "日の混在記録",
    "未入力のスコア",
  ].join("と");
  return (
    <div className="analysis-screen">
      <header>
        <h1>分析・改善ヒント</h1>
        <p className="muted">
          架空のサンプル記録と、このブラウザで入力した記録を集計しています。
        </p>
      </header>
      <div className="analysis-tools">
        <strong>分析期間</strong>
        <div className="analysis-switch">
          {[
            [7, "直近7日間"],
            [30, "直近30日間"],
            [0, "全期間"],
          ].map(([v, label]) => (
            <button
              key={v}
              aria-pressed={days === v}
              onClick={() => setDays(Number(v))}
            >
              {label}
            </button>
          ))}
        </div>
        <span>{records.length}日分の記録</span>
      </div>
      {!records.length ? (
        <section className="card ana-panel">
          <h2>この期間の給食記録はありません</h2>
          <p>期間を切り替えるか、毎日の給食を記録してください。</p>
        </section>
      ) : (
        <>
          <section className="card ana-panel">
            <div className="ana-heading">
              <div>
                <h2>平均残食スコアの推移</h2>
                <p>
                  記録日の料理別スコアを平均しています。週は月曜日から集計します。
                </p>
              </div>
              <select
                aria-label="推移の集計単位"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              >
                {["日別", "週別", "月別"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <TrendPlot points={points} />
          </section>
          <div className="ana-grid">
            <section className="card ana-panel">
              <div className="ana-heading">
                <h2>{grouping}の残食スコア</h2>
                <select
                  aria-label="残食スコアの比較単位"
                  value={grouping}
                  onChange={(e) => setGrouping(e.target.value)}
                >
                  <option>料理別</option>
                  <option>献立別</option>
                </select>
              </div>
              <p>
                {grouping === "料理別"
                  ? "各料理の平均と評価件数"
                  : "料理の組み合わせが同じ日の平均と記録日数"}
              </p>
              <div className="ana-ranking">
                {ranking.length ? (
                  ranking.map((d) => (
                    <div className="ana-rank-row" key={d.key}>
                      <div>
                        <strong>{d.key}</strong>
                        <small>{d.count}件</small>
                      </div>
                      <div>
                        <span className="ana-track">
                          <i style={{ width: (100 * d.value) / 3 + "%" }} />
                        </span>
                        <b>{d.value.toFixed(2)}</b>
                      </div>
                    </div>
                  ))
                ) : (
                  <p>評価済みの料理がありません。</p>
                )}
              </div>
            </section>
            <section className="card ana-panel">
              <h2>曜日別の残食スコア</h2>
              <p>記録日ごとの平均スコアを曜日別に集計</p>
              {measured.length ? (
                <div className="ana-bars">
                  <Bar
                    role="img"
                    aria-label="月曜日から日曜日の平均残食スコア"
                    data={{
                      labels: [1, 2, 3, 4, 5, 6, 0].map((k) => weekdays[k]),
                      datasets: [
                        {
                          label: "平均スコア",
                          data: [1, 2, 3, 4, 5, 6, 0].map(
                            (k) =>
                              byWeekday.find((x) => x.key === k)?.value ?? null,
                          ),
                          backgroundColor: orange,
                          borderRadius: 5,
                          maxBarThickness: 32,
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: { x: xAxis, y: yAxis },
                      animation: false,
                    }}
                  />
                </div>
              ) : (
                <p>評価済みの日がありません。</p>
              )}
            </section>
          </div>
          <section className="card ana-panel">
            <h2>給食人数と未配膳の余り</h2>
            <p>
              日別の人数・献立・残食スコアを、未配膳の品目と見比べられます。
            </p>
            <div className="ana-scroll" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    {[
                      "日付",
                      "献立",
                      "給食人数",
                      "平均スコア",
                      "未配膳の余り",
                    ].map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...records].reverse().map((r) => (
                    <tr key={r.date}>
                      <th>{r.date}</th>
                      <td>
                        {r.leftovers.map((l) => l.name).join("、") || "—"}
                      </td>
                      <td>{r.attendanceCount}人</td>
                      <td>
                        {r.mixed
                          ? "混在"
                          : (mean(scores(r))?.toFixed(2) ?? "未記録")}
                      </td>
                      <td>
                        {r.mixed
                          ? "混在"
                          : r.unservedItems
                              .map((x) => x.name + " " + x.quantity + x.unit)
                              .join("、") || "なし"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card ana-panel">
            <h2>改善のヒント</h2>
            {hints.length ? (
              hints.map((h) => (
                <article className="ana-hint" key={h.fact}>
                  <p>
                    <strong>記録から分かること</strong>
                    {h.fact}
                  </p>
                  <p>
                    <strong>次に確かめたいこと</strong>
                    {h.idea}
                  </p>
                </article>
              ))
            ) : (
              <p>
                {measured.length < 3
                  ? "データがまだ不足しています。もう少し記録を集めてみましょう。"
                  : "この期間には、提案の基準を満たす差は見つかりませんでした。別の期間でも比べてみましょう。"}
              </p>
            )}
          </section>
          <p className="ana-note">
            残食スコアは「なし」から「大量」までの4段階（0〜3）です。
            {sourceNotes}はスコアの集計から除外しています。
          </p>
        </>
      )}
    </div>
  );
}
