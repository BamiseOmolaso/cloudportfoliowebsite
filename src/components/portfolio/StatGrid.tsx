import type { Stat } from "@/content/portfolio";

/** A row of figures that do not move. (Results is the one that counts up.) */
export default function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <div className="stats">
      {stats.map((s) => (
        <div className="stat" key={s.label}>
          <b>{s.value}</b>
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}
