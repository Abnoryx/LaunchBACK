/** Shown the moment a screen is tapped, while its data loads. */
export default function Loading() {
  return (
    <div className="skeleton-enter mx-auto max-w-[1400px] animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="mb-6 h-8 w-48 rounded-full bg-surface-high" />
      <div className="space-y-3">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-16 rounded-3xl bg-surface-high" />)}
      </div>
    </div>
  );
}
