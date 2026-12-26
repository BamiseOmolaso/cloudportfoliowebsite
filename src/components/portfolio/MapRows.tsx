/** Pairs read left to right: a thing, and what it leads to or why. */
export default function MapRows({
  rows,
}: {
  rows: { from: string; to: string }[];
}) {
  return (
    <div className="map">
      {rows.map((r) => (
        <div className="map-r" key={r.from}>
          <span className="a">{r.from}</span>
          <span className="ar" aria-hidden="true">
            →
          </span>
          <span className="b">{r.to}</span>
        </div>
      ))}
    </div>
  );
}
