import Image from "next/image";
import { DemoContactButtons } from "@/components/site/demo-contact";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Quote,
  Star,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { Section } from "./section";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import type { Clinic, Doctor, GalleryImage, Service, Testimonial } from "@/lib/data/clinic";
import { formatAddress, formatPrice, parseOpeningHours } from "@/lib/data/clinic";
import { buildTelLink, buildWhatsAppLink } from "@/lib/whatsapp";
import { initials } from "@/lib/utils";

export function AboutSection({ clinic }: { clinic: Clinic }) {
  const pillars = [
    clinic.mission ? { title: "Our mission", body: clinic.mission, Icon: HeartHandshake } : null,
    clinic.care_approach ? { title: "Our approach to care", body: clinic.care_approach, Icon: Stethoscope } : null,
  ].filter(Boolean) as { title: string; body: string; Icon: typeof Stethoscope }[];
  return (
    <Section id="about" eyebrow="About the clinic" title={`Welcome to ${clinic.name}`} intro={clinic.description}>
      <div className="grid gap-6 lg:grid-cols-3">
        {pillars.map(({ title, body, Icon }) => (
          <Card key={title} className="h-full p-6 sm:p-7">
            <Icon className="size-6 text-teal-600" aria-hidden="true" />
            <h3 className="mt-4 font-sans text-lg font-semibold">{title}</h3>
            <p className="text-muted mt-2 leading-relaxed">{body}</p>
          </Card>
        ))}
        {clinic.facilities.length > 0 ? (
          <div className="bg-navy-900 text-navy-100 h-full rounded-[var(--radius-card)] p-6 shadow-[var(--shadow-card)] sm:p-7">
            <h3 className="font-sans text-lg font-semibold text-white">Facilities</h3>
            <ul className="mt-4 space-y-3">
              {clinic.facilities.map((f) => (
                <li key={f} className="flex gap-2.5 text-sm leading-relaxed">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-300" aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Section>
  );
}

export function ServiceCard({ service, headingLevel = "h3" }: { service: Service; headingLevel?: "h2" | "h3" }) {
  const price = formatPrice(service);
  const Heading = headingLevel;
  return (
    <Card id={service.slug} className="group flex h-full scroll-mt-28 flex-col overflow-hidden">
      {service.image_url ? (
        <div className="bg-surface relative aspect-[16/10] overflow-hidden">
          <Image
            src={service.image_url}
            alt=""
            fill
            sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-5">
        <Heading className="text-navy-900 font-sans text-lg font-semibold">{service.name}</Heading>
        {service.description ? (
          <p className="text-muted mt-2 flex-1 text-sm leading-relaxed">{service.description}</p>
        ) : (
          <div className="flex-1" />
        )}
        <dl className="text-navy-600 mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {service.duration_minutes ? (
            <div className="flex items-center gap-1">
              <dt className="sr-only">Typical duration</dt>
              <Clock className="size-3.5" aria-hidden="true" />
              <dd>About {service.duration_minutes} min per visit</dd>
            </div>
          ) : null}
          <div>
            <dt className="sr-only">Price</dt>
            <dd>{price ?? "Price shared after consultation"}</dd>
          </div>
        </dl>
        <Link
          href={`/book?treatment=${encodeURIComponent(service.slug)}`}
          className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-800"
        >
          Request this treatment
          <ArrowRight className="size-4" aria-hidden="true" />
          <span className="sr-only">: {service.name}</span>
        </Link>
      </div>
    </Card>
  );
}

export function ServicesSection({ services }: { services: Service[] }) {
  return (
    <Section
      id="treatments"
      tone="surface"
      eyebrow="Treatments"
      title="Care for every stage of your dental health"
      intro="Treatment plans are always confirmed after an in-person examination."
    >
      {services.length === 0 ? (
        <p className="text-muted">Treatment information will be published soon.</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {services.map((s) => (
            <li key={s.id}>
              <ServiceCard service={s} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function DoctorsSection({ doctors }: { doctors: Doctor[] }) {
  return (
    <Section id="doctors" eyebrow="Our doctors" title="The team looking after you">
      {doctors.length === 0 ? (
        <p className="text-muted">Team profiles will be published soon.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {doctors.map((d) => (
            <li key={d.id}>
              <Card className="flex h-full flex-col overflow-hidden">
                <div className="from-navy-100 relative aspect-[4/3] bg-gradient-to-br to-teal-50">
                  {d.image_url ? (
                    <Image
                      src={d.image_url}
                      alt={`Photo of ${d.name}`}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
                      <span className="font-display text-navy-700 grid size-20 place-items-center rounded-full bg-white/80 text-2xl font-semibold shadow-sm">
                        {initials(d.name) || <UserRound className="size-8" />}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-sans text-lg font-semibold">{d.name}</h3>
                  {d.specialization ? <p className="mt-0.5 text-sm font-medium text-teal-700">{d.specialization}</p> : null}
                  {d.qualifications ? <p className="text-navy-600 mt-2 text-sm">{d.qualifications}</p> : null}
                  {d.experience_years != null ? (
                    <p className="text-navy-600 mt-1 text-sm">{d.experience_years} years of experience</p>
                  ) : null}
                  {d.biography ? <p className="text-muted mt-3 text-sm leading-relaxed">{d.biography}</p> : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function GallerySection({ images }: { images: GalleryImage[] }) {
  if (images.length === 0) return null;
  return (
    <Section id="gallery" tone="surface" eyebrow="Inside the clinic" title="A calm, clean space for your visit">
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {images.map((img, i) => (
          <li key={img.id} className={i === 0 ? "col-span-2 row-span-2 lg:col-span-2" : undefined}>
            <figure className="group bg-navy-100 relative h-full overflow-hidden rounded-[var(--radius-card)]">
              <div className={i === 0 ? "relative aspect-[4/3] h-full w-full" : "relative aspect-[4/3]"}>
                <Image
                  src={img.image_url}
                  alt={img.caption}
                  fill
                  sizes={i === 0 ? "(min-width: 1024px) 66vw, 100vw" : "(min-width: 1024px) 33vw, 50vw"}
                  className="object-cover"
                />
              </div>
              {img.category ? (
                <figcaption className="text-navy-800 absolute bottom-2 left-2 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium">
                  {img.category}
                </figcaption>
              ) : null}
            </figure>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function TestimonialsSection({ testimonials, clinic }: { testimonials: Testimonial[]; clinic: Clinic }) {
  if (testimonials.length === 0) {
    // No genuine testimonials supplied: explain the clinic's approach instead of inventing reviews.
    const commitments = [
      { title: "Clear explanations", body: "You will understand what we found and what each option involves before any treatment begins." },
      { title: "Costs discussed upfront", body: "Estimates are shared and agreed before treatment, with no surprises at the front desk." },
      { title: "Your pace, your decision", body: "Take the time you need. We support second opinions and questions at every step." },
    ];
    return (
      <Section id="testimonials" eyebrow="Patient experience" title="What you can expect from every visit">
        <ul className="grid gap-6 md:grid-cols-3">
          {commitments.map((c) => (
            <li key={c.title}>
              <Card className="h-full p-6">
                <CheckCircle2 className="size-6 text-teal-600" aria-hidden="true" />
                <h3 className="mt-4 font-sans text-lg font-semibold">{c.title}</h3>
                <p className="text-muted mt-2 text-sm leading-relaxed">{c.body}</p>
              </Card>
            </li>
          ))}
        </ul>
        <p className="text-muted mt-6 text-sm">Patient reviews are shown here only when {clinic.name} has the patient&apos;s permission.</p>
      </Section>
    );
  }
  return (
    <Section id="testimonials" eyebrow="Testimonials" title="Shared by our patients" intro="Published with each patient's permission.">
      <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {testimonials.map((t) => (
          <li key={t.id}>
            <Card className="h-full p-6">
              <figure>
                <Quote className="size-6 text-teal-500" aria-hidden="true" />
                {t.rating ? (
                  <p className="mt-3 flex gap-0.5" aria-label={`Rated ${t.rating} out of 5`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={i < t.rating! ? "size-4 fill-amber-400 text-amber-400" : "text-navy-200 size-4"}
                        aria-hidden="true"
                      />
                    ))}
                  </p>
                ) : null}
                <blockquote className="text-navy-800 mt-3 leading-relaxed">{t.content}</blockquote>
                <figcaption className="text-navy-900 mt-4 text-sm font-semibold">{t.patient_display_name}</figcaption>
              </figure>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function ContactSection({ clinic }: { clinic: Clinic }) {
  const address = formatAddress(clinic);
  const tel = buildTelLink(clinic.phone);
  const whatsapp = buildWhatsAppLink(clinic.whatsapp_number, clinic.whatsapp_message);
  const hours = parseOpeningHours(clinic.opening_hours);
  const directions =
    clinic.maps_url ??
    (address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${clinic.name}, ${address}`)}` : null);
  const hasDirectContact = Boolean(tel || whatsapp || clinic.email);

  return (
    <Section id="contact" tone="surface" eyebrow="Contact" title="Visit or get in touch">
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 sm:p-8 lg:col-span-3">
          <ul className="space-y-5">
            {address ? (
              <li className="flex gap-3">
                <MapPin className="mt-0.5 size-5 shrink-0 text-teal-600" aria-hidden="true" />
                <div>
                  <p className="text-navy-900 text-sm font-semibold">Address</p>
                  <address className="text-muted mt-0.5 not-italic">{address}</address>
                </div>
              </li>
            ) : null}
            {tel ? (
              <li className="flex gap-3">
                <Phone className="mt-0.5 size-5 shrink-0 text-teal-600" aria-hidden="true" />
                <div>
                  <p className="text-navy-900 text-sm font-semibold">Phone</p>
                  <a href={tel} className="text-muted hover:text-navy-900 mt-0.5 block">
                    {clinic.phone}
                  </a>
                </div>
              </li>
            ) : null}
            {clinic.email ? (
              <li className="flex gap-3">
                <Mail className="mt-0.5 size-5 shrink-0 text-teal-600" aria-hidden="true" />
                <div>
                  <p className="text-navy-900 text-sm font-semibold">Email</p>
                  <a href={`mailto:${clinic.email}`} className="text-muted hover:text-navy-900 mt-0.5 block break-all">
                    {clinic.email}
                  </a>
                </div>
              </li>
            ) : null}
            {!hasDirectContact ? (
              <li className="bg-surface text-muted rounded-lg p-4 text-sm">
                {clinic.is_demo
                  ? "Sample clinic: no real phone, WhatsApp or email is shown. The Demo buttons below show what patients see on a live clinic website."
                  : "Phone, WhatsApp and email details appear here once the clinic adds them. You can request an appointment online at any time."}
              </li>
            ) : null}
          </ul>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <ButtonLink href="/book" variant="secondary">
              Book Appointment
            </ButtonLink>
            {clinic.is_demo && !whatsapp && !tel ? <DemoContactButtons greeting={clinic.whatsapp_message} /> : null}
            {whatsapp ? (
              <ButtonLink href={whatsapp} variant="whatsapp" external>
                <MessageCircle className="size-4" aria-hidden="true" />
                Chat on WhatsApp
              </ButtonLink>
            ) : null}
            {directions ? (
              <ButtonLink href={directions} variant="outline" external>
                <Navigation className="size-4" aria-hidden="true" />
                Get directions
              </ButtonLink>
            ) : null}
          </div>
          {clinic.maps_embed_url ? (
            <div className="ring-border mt-8 aspect-[16/9] overflow-hidden rounded-xl ring-1">
              <iframe
                src={clinic.maps_embed_url}
                title={`Map showing the location of ${clinic.name}`}
                className="h-full w-full"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          ) : null}
        </Card>
        <Card className="p-6 sm:p-8 lg:col-span-2">
          <h3 className="flex items-center gap-2 font-sans text-lg font-semibold">
            <Clock className="size-5 text-teal-600" aria-hidden="true" />
            Opening hours
          </h3>
          {hours.length > 0 ? (
            <dl className="divide-border mt-5 divide-y">
              {hours.map((h) => (
                <div key={h.day} className="flex justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-navy-800 font-medium">{h.day}</dt>
                  <dd className={h.closed ? "text-muted" : "text-navy-700 tabular-nums"}>
                    {h.closed ? "Closed" : `${h.open} to ${h.close}`}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-muted mt-4 text-sm">Please contact the clinic for opening hours.</p>
          )}
        </Card>
      </div>
    </Section>
  );
}

export function CtaBand() {
  return (
    <section aria-labelledby="cta-heading" className="bg-navy-900">
      <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div>
          <h2 id="cta-heading" className="text-2xl font-semibold text-white sm:text-3xl">
            Ready to plan your visit?
          </h2>
          <p className="text-navy-200 mt-2">Send a request in under a minute. The clinic will call you to confirm a time.</p>
        </div>
        <ButtonLink href="/book" variant="secondary" size="lg">
          Request an appointment
        </ButtonLink>
      </div>
    </section>
  );
}
