"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Building2, CalendarDays, LayoutDashboard, LogOut, Menu, Settings, X, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/app/admin/auth-actions";

const LINKS = [
  { href: "/admin", label: "Overview", Icon: LayoutDashboard, exact: true },
  { href: "/admin/appointments", label: "Appointments", Icon: CalendarDays },
  { href: "/admin/clinic", label: "Clinic settings", Icon: Building2 },
  { href: "/admin/settings", label: "Account settings", Icon: Settings },
];

export function AdminSidebar({ clinicName, email, role }: { clinicName: string; email: string | null; role: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav aria-label="Admin" className="flex flex-1 flex-col">
      <ul className="space-y-1">
        {LINKS.map(({ href, label, Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                  active ? "bg-white/10 text-white" : "text-navy-200 hover:bg-white/5 hover:text-white",
                )}
              >
                <Icon className="size-4.5" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
        <li>
          <Link
            href="/"
            target="_blank"
            className="text-navy-200 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-white/5 hover:text-white"
          >
            <ExternalLink className="size-4.5" aria-hidden="true" />
            View website
            <span className="sr-only">(opens in a new tab)</span>
          </Link>
        </li>
      </ul>
      <div className="mt-auto border-t border-white/10 pt-4">
        <p className="truncate px-3 text-sm font-medium text-white">{email}</p>
        <p className="text-navy-300 px-3 text-xs">{role.charAt(0) + role.slice(1).toLowerCase()}</p>
        <form action={logoutAction} className="mt-3">
          <button
            type="submit"
            className="text-navy-200 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-white/5 hover:text-white"
          >
            <LogOut className="size-4.5" aria-hidden="true" />
            Log out
          </button>
        </form>
      </div>
    </nav>
  );

  return (
    <>
      <div className="bg-navy-950 sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 px-4 text-white lg:hidden">
        <span className="font-display truncate font-semibold">{clinicName}</span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="admin-mobile-nav"
          aria-label={open ? "Close navigation" : "Open navigation"}
          className="grid size-10 place-items-center rounded-lg hover:bg-white/10"
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </div>
      {open ? (
        <div id="admin-mobile-nav" className="bg-navy-950 fixed inset-x-0 top-14 bottom-0 z-30 flex flex-col p-4 lg:hidden">
          {nav}
        </div>
      ) : null}
      <aside className="bg-navy-950 fixed inset-y-0 left-0 hidden w-64 flex-col p-4 lg:flex">
        <div className="mb-8 px-3 pt-2">
          <p className="text-xs font-semibold tracking-wide text-teal-300 uppercase">ClinicFlow</p>
          <p className="font-display mt-1 truncate text-lg font-semibold text-white">{clinicName}</p>
        </div>
        {nav}
      </aside>
    </>
  );
}
