import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("border-border rounded-[var(--radius-card)] border bg-white shadow-[var(--shadow-card)]", className)} {...props} />
  );
}
