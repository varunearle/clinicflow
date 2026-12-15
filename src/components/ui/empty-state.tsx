import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  Icon,
  title,
  children,
  action,
  className,
}: {
  Icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <span className="bg-surface text-navy-400 grid size-12 place-items-center rounded-full">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="text-navy-900 mt-4 font-semibold">{title}</p>
      {children ? <div className="text-muted mt-1 max-w-sm text-sm">{children}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
