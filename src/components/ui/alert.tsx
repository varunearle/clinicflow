import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  info: { cls: "border-navy-200 bg-navy-50 text-navy-800", Icon: Info, role: "status" },
  success: { cls: "border-teal-200 bg-teal-50 text-teal-900", Icon: CheckCircle2, role: "status" },
  warning: { cls: "border-amber-200 bg-amber-50 text-amber-900", Icon: AlertTriangle, role: "alert" },
  error: { cls: "border-red-200 bg-red-50 text-red-800", Icon: XCircle, role: "alert" },
} as const;

/** Inline message with an icon. Errors and warnings are announced to screen readers immediately. */
export function Alert({
  tone = "info",
  children,
  className,
  id,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const { cls, Icon, role } = TONES[tone];
  return (
    <div id={id} role={role} className={cn("flex gap-2.5 rounded-lg border p-3 text-sm leading-relaxed", cls, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
