import { headers } from "next/headers";
import { Hero } from "@/components/site/hero";
import {
  AboutSection,
  ContactSection,
  CtaBand,
  DoctorsSection,
  GallerySection,
  ServicesSection,
  TestimonialsSection,
} from "@/components/site/sections";
import { formatAddress, getClinic, getDoctors, getGallery, getServices, getTestimonials, parseOpeningHours } from "@/lib/data/clinic";
import { pageMetadata } from "@/lib/seo";
import { getEnv } from "@/lib/env";

export async function generateMetadata() {
  return pageMetadata({ path: "/" });
}

const DAY_MAP: Record<string, string> = {
  Monday: "Mo",
  Tuesday: "Tu",
  Wednesday: "We",
  Thursday: "Th",
  Friday: "Fr",
  Saturday: "Sa",
  Sunday: "Su",
};

export default async function HomePage() {
  const clinic = await getClinic();
  const [services, doctors, gallery, testimonials] = await Promise.all([
    getServices(clinic.id),
    getDoctors(clinic.id),
    getGallery(clinic.id),
    getTestimonials(clinic.id),
  ]);
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  // Structured data only for real (non-demo) clinics, and only with fields the clinic supplied.
  const jsonLd = clinic.is_demo
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "Dentist",
        name: clinic.name,
        url: getEnv().NEXT_PUBLIC_SITE_URL,
        ...(clinic.phone ? { telephone: clinic.phone } : {}),
        ...(clinic.email ? { email: clinic.email } : {}),
        ...(formatAddress(clinic)
          ? {
              address: {
                "@type": "PostalAddress",
                streetAddress: clinic.address ?? undefined,
                addressLocality: clinic.city ?? undefined,
                addressRegion: clinic.state ?? undefined,
                postalCode: clinic.postal_code ?? undefined,
                addressCountry: clinic.country,
              },
            }
          : {}),
        openingHours: parseOpeningHours(clinic.opening_hours)
          .filter((h) => !h.closed && DAY_MAP[h.day])
          .map((h) => `${DAY_MAP[h.day]} ${h.open}-${h.close}`),
      };

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          nonce={nonce}
          // JSON.stringify output with "<" escaped cannot break out of the script tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      ) : null}
      <Hero clinic={clinic} serviceCount={services.length} />
      <AboutSection clinic={clinic} />
      <ServicesSection services={services} />
      <DoctorsSection doctors={doctors} />
      <GallerySection images={gallery} />
      <TestimonialsSection testimonials={testimonials} clinic={clinic} />
      <ContactSection clinic={clinic} />
      <CtaBand />
    </>
  );
}
