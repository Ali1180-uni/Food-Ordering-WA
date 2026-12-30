export function Skeleton({
  label = "Loading details",
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div role="status" aria-label={label} className="placeholder-lines">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="shimmer" aria-hidden />
      ))}
    </div>
  );
}
export function MenuSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid" aria-label="Loading dishes" role="status">
      {Array.from({ length: count }, (_, i) => (
        <article key={i} aria-hidden className="dish-placeholder">
          <div className="shimmer photo-placeholder" />
          <div className="dish-type shimmer" />
          <h3 className="shimmer" />
          <div className="reviewlink shimmer" />
          <div className="title">
            <span className="shimmer" />
            <span className="shimmer" />
          </div>
        </article>
      ))}
    </div>
  );
}
