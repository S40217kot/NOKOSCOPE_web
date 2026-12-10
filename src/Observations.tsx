import { useState } from "react";
import { categories, localDate } from "./schema";

type Dish = { name: string; category: string; amountLevel: number | null; photoFile?: string };
export type Observation = {
  purpose?: "demo";
  date: string;
  studentCount: number | null;
  attendanceCount: number | null;
  dishes: Dish[];
};

function isObservation(value: unknown): value is Observation {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<Observation>;
  return typeof row.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.date) &&
    localDate(new Date(row.date + "T12:00:00")) === row.date &&
    (row.studentCount === null || (typeof row.studentCount === "number" && Number.isSafeInteger(row.studentCount) && row.studentCount > 0)) &&
    (row.attendanceCount === null || (typeof row.attendanceCount === "number" && Number.isSafeInteger(row.attendanceCount) && row.attendanceCount >= 0)) &&
    (row.studentCount === null || row.attendanceCount === null || row.attendanceCount <= row.studentCount) &&
    (row.purpose === undefined || (row.purpose === "demo" && row.studentCount !== null && row.attendanceCount !== null)) &&
    Array.isArray(row.dishes) &&
    row.dishes.length > 0 && row.dishes.every(dish =>
      dish && typeof dish.name === "string" && dish.name.trim() &&
      categories.some(c => c === dish.category) &&
      (dish.amountLevel === null || [0, 1, 2, 3].includes(dish.amountLevel)) &&
      (dish.photoFile === undefined || (typeof dish.photoFile === "string" &&
        /^[\w-]+\.(?:jpe?g|png|webp)$/i.test(dish.photoFile)))
    );
}

export async function readObservations(): Promise<Observation[]> {
  const response = await fetch(import.meta.env.BASE_URL + "sample-data/observed-record.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("公開観察記録を取得できませんでした。");
  const { observations } = await response.json();
  if (!Array.isArray(observations) || !observations.every(isObservation) ||
      new Set(observations.map(row => row.date)).size !== observations.length) {
    throw new Error("公開観察記録の形式を確認してください。");
  }
  return observations.filter(row => row.date <= localDate(new Date()));
}

function PublicPhoto({ file, name }: { file: string; name: string }) {
  const [missing, setMissing] = useState(false);
  return missing ? <p>写真は現在表示できません。</p> :
    <img className="form-photo" src={import.meta.env.BASE_URL + "sample-photos/" + file}
      alt={name + "の公開観察写真"} onError={() => setMissing(true)} />;
}

export function Observations({ rows }: { rows: Observation[] }) {
  if (!rows.length) return null;
  return <section className="form-panel observed-meals">
    <h2>実際の観察記録</h2>
    <p className="form-subtle">開発者が公開した観察日の献立と残食です。体験用の集計には含めていません。</p>
    {rows.map(row => <article key={row.date}>
      <h3>{row.date}　給食人数 {row.attendanceCount === null ? "未記録" : row.attendanceCount + " 人"}（在籍 {row.studentCount === null ? "未記録" : row.studentCount + " 人"}）</h3>
      <div className="observed-dishes">
      {row.dishes.map((dish, i) => <figure className="form-item" key={i}>
        <figcaption>{dish.category} · {dish.name}　残食スコア {dish.amountLevel ?? "未記録"}</figcaption>
        {dish.photoFile && <PublicPhoto key={dish.photoFile} file={dish.photoFile} name={dish.name}/>}
      </figure>)}
      </div>
    </article>)}
  </section>;
}
