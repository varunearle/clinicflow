import Link from "next/link";
import type { ReactNode } from "react";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="font-display text-navy-900 mb-8 flex items-center justify-center gap-2 text-xl font-semibold">
          <span className="bg-navy-900 grid size-9 place-items-center rounded-lg text-sm text-teal-300" aria-hidden="true">
            CF
          </span>
          ClinicFlow
        </Link>
        <div className="border-border rounded-[var(--radius-card)] border bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
          <h1 className="text-2xl font-semibold">{title}</h1>
          {subtitle ? <p className="text-muted mt-1.5 text-sm">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="text-muted mt-6 text-center text-sm">{footer}</div> : null}
      </div>
    </main>
  );
}
