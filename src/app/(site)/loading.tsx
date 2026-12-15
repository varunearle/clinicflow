import { Skeleton } from "@/components/ui/skeleton";

// min-h-dvh keeps the footer below the fold while content streams in, so the
// page does not jump when it arrives (prevents layout shift / CLS).
export default function Loading() {
  return (
    <div className="mx-auto min-h-dvh max-w-7xl px-4 py-16 sm:px-6 lg:px-8" role="status" aria-live="polite">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="mt-4 h-5 w-1/2" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-64 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
