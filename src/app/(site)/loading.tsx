export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8" role="status" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="bg-navy-100 h-10 w-2/3 animate-pulse rounded-lg" />
      <div className="bg-navy-50 mt-4 h-5 w-1/2 animate-pulse rounded" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-navy-50 h-64 animate-pulse rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
