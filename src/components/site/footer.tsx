import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import type { Clinic, Service } from "@/lib/data/clinic";
import { formatAddress } from "@/lib/data/clinic";
import { buildTelLink } from "@/lib/whatsapp";
import { NAV_LINKS } from "./nav-links";

export function SiteFooter({ clinic, services }: { clinic: Clinic; services: Service[] }) {
  const address = formatAddress(clinic);
  const tel = buildTelLink(clinic.phone);
  const year = new Date().getFullYear();
  return (
    <footer className="bg-navy-950 text-navy-200">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div className="space-y-3">
          <p className="font-display text-xl font-semibold text-white">{clinic.name}</p>
          {clinic.tagline ? <p className="text-sm leading-relaxed">{clinic.tagline}</p> : null}
        </div>
        <nav aria-label="Footer">
          <h2 className="mb-3 font-sans text-sm font-semibold tracking-wide text-white uppercase">Explore</h2>
          <ul className="space-y-2 text-sm">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/book" className="hover:text-white">
                Book Appointment
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2 className="mb-3 font-sans text-sm font-semibold tracking-wide text-white uppercase">Treatments</h2>
          <ul className="space-y-2 text-sm">
            {services.map((s) => (
              <li key={s.id}>
                <Link href={`/treatments#${s.slug}`} className="hover:text-white">
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-sans text-sm font-semibold tracking-wide text-white uppercase">Contact</h2>
          <ul className="space-y-3 text-sm">
            {address ? (
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-teal-300" aria-hidden="true" />
                <span>{address}</span>
              </li>
            ) : null}
            {tel && clinic.phone ? (
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 size-4 shrink-0 text-teal-300" aria-hidden="true" />
                <a href={tel} className="hover:text-white">
                  {clinic.phone}
                </a>
              </li>
            ) : null}
            {clinic.email ? (
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-teal-300" aria-hidden="true" />
                <a href={`mailto:${clinic.email}`} className="break-all hover:text-white">
                  {clinic.email}
                </a>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            &copy; {year} {clinic.name}. All rights reserved.
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li>
              <Link href="/privacy" className="hover:text-white">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-white">
                Terms and Conditions
              </Link>
            </li>
            <li>
              <Link href="/admin/login" className="hover:text-white">
                Staff login
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
