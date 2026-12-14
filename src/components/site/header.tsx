"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X, CalendarPlus } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { initials } from "@/lib/utils";
import { NAV_LINKS } from "./nav-links";

export function SiteHeader({ clinicName, logoUrl }: { clinicName: string; logoUrl: string | null }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="border-border/80 sticky top-0 z-40 border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-[72px] lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={`${clinicName} home`}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="h-9 w-9 rounded-lg object-contain" />
          ) : (
            <span
              aria-hidden="true"
              className="bg-navy-900 grid size-9 shrink-0 place-items-center rounded-lg text-sm font-semibold text-teal-300"
            >
              {initials(clinicName)}
            </span>
          )}
          <span className="font-display text-navy-900 truncate text-lg font-semibold">{clinicName}</span>
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-navy-700 hover:bg-navy-50 hover:text-navy-900 rounded-md px-3 py-2 text-sm font-medium">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/book" className={buttonClasses("secondary", "sm", "hidden sm:inline-flex")}>
            <CalendarPlus className="size-4" aria-hidden="true" />
            Book Appointment
          </Link>
          <button
            type="button"
            className="text-navy-800 hover:bg-navy-50 inline-flex size-10 items-center justify-center rounded-lg lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <nav id="mobile-nav" aria-label="Mobile" className="border-border border-t bg-white lg:hidden">
          <ul className="mx-auto max-w-7xl space-y-1 px-4 py-4 sm:px-6">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="text-navy-800 hover:bg-navy-50 block rounded-lg px-3 py-3 text-base font-medium"
                >
                  {l.label}
                </Link>
              </li>
            ))}
            <li className="pt-2">
              <Link href="/book" onClick={() => setOpen(false)} className={buttonClasses("secondary", "lg", "w-full")}>
                <CalendarPlus className="size-4" aria-hidden="true" />
                Book Appointment
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
