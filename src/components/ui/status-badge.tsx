import { CircleDot, PhoneCall, CalendarCheck, CheckCircle2, XCircle } from "lucide-react";
import type { AppointmentStatus } from "@/lib/validation/appointment";
import { cn } from "@/lib/utils";

// Each status has an icon and a text label so it never relies on colour alone.
const config: Record<AppointmentStatus, { label: string; className: string; Icon: typeof CircleDot }> = {
  NEW: { label: "New", className: "bg-sky-50 text-sky-800 ring-sky-200", Icon: CircleDot },
  CONTACTED: { label: "Contacted", className: "bg-amber-50 text-amber-900 ring-amber-200", Icon: PhoneCall },
  CONFIRMED: { label: "Confirmed", className: "bg-teal-50 text-teal-800 ring-teal-200", Icon: CalendarCheck },
  COMPLETED: { label: "Completed", className: "bg-navy-50 text-navy-700 ring-navy-200", Icon: CheckCircle2 },
  CANCELLED: { label: "Cancelled", className: "bg-red-50 text-red-800 ring-red-200", Icon: XCircle },
};

export function statusLabel(status: AppointmentStatus) {
  return config[status].label;
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { label, className, Icon } = config[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}
