import { cn } from "@/lib/utils";

/** Neutral loading placeholder. Wrap groups in an element with role="status" and a visually hidden label. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("bg-navy-100/70 animate-pulse rounded-lg motion-reduce:animate-none", className)} />;
}
