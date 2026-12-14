import Image from "next/image";
import { CalendarPlus, ArrowRight, Clock, MapPin, ShieldCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "./reveal";
import { parseOpeningHours, type Clinic } from "@/lib/data/clinic";

export function Hero({ clinic, serviceCount }: { clinic: Clinic; serviceCount: number }) {
  // Trust indicators are derived only from actual clinic data.
  const openDays = parseOpeningHours(clinic.opening_hours).filter((d) => !d.closed).length;
  const indicators: { Icon: typeof Clock; text: string }[] = [];
  if (serviceCount > 0) indicators.push({ Icon: ShieldCheck, text: `${serviceCount} treatments under one roof` });
  if (clinic.city) indicators.push({ Icon: MapPin, text: `Located in ${clinic.city}` });
  if (openDays > 0) indicators.push({ Icon: Clock, text: `Open ${openDays} days a week` });

  return (
    <section aria-labelledby="hero-heading" className="from-navy-50/70 relative overflow-hidden bg-gradient-to-b to-white">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-10 pb-16 sm:px-6 sm:pt-14 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:pt-20 lg:pb-24">
        <div className="lg:col-span-6">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-teal-700 ring-1 ring-teal-200 sm:text-sm">
            <span className="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
            Dental care in {clinic.city ?? "your neighbourhood"}
          </p>
          <h1 id="hero-heading" className="text-[2.15rem] leading-[1.1] font-semibold sm:text-5xl lg:text-[3.4rem]">
            {clinic.tagline ?? `Dental care at ${clinic.name}`}
          </h1>
          <p className="text-muted mt-5 max-w-xl text-base leading-relaxed sm:text-lg">
            {clinic.name} offers general, preventive and cosmetic dentistry with clear explanations before every treatment. Request an
            appointment online and the clinic will call you to confirm a time.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/book" variant="secondary" size="lg">
              <CalendarPlus className="size-5" aria-hidden="true" />
              Book Appointment
            </ButtonLink>
            <ButtonLink href="/treatments" variant="outline" size="lg">
              Explore Treatments
              <ArrowRight className="size-5" aria-hidden="true" />
            </ButtonLink>
          </div>
          {indicators.length > 0 ? (
            <ul className="text-navy-700 mt-10 grid gap-3 text-sm sm:grid-cols-3">
              {indicators.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-2">
                  <Icon className="size-4 shrink-0 text-teal-600" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="lg:col-span-6">
          {clinic.hero_image_url ? (
            <Reveal>
              <div className="ring-navy-900/5 relative aspect-[4/3] overflow-hidden rounded-[1.25rem] shadow-[var(--shadow-raised)] ring-1 sm:aspect-[16/11]">
                <Image
                  src={clinic.hero_image_url}
                  alt={`Treatment room at ${clinic.name}`}
                  fill
                  priority
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover"
                />
              </div>
            </Reveal>
          ) : null}
        </div>
      </div>
    </section>
  );
}
