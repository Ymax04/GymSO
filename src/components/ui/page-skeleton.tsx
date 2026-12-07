export function PageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="space-y-6 animate-pulse"
    >
      <span className="sr-only">Loading page...</span>
      <div className="h-8 w-48 rounded-lg bg-slate-200" />
      <div className="h-4 w-72 max-w-full rounded bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-28 rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
      <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
