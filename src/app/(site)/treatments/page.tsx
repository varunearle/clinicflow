import { ServiceCard } from "@/components/site/sections";
import { CtaBand } from "@/components/site/sections";
import { getClinic, getServices } from "@/lib/data/clinic";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return pageMetadata({
    title: "Treatments",
    description: "Dental treatments offered at the clinic, from check-ups and cleaning to implants and aligners.",
    path: "/treatments",
  });
}

export default async function TreatmentsPage() {
  const clinic = await getClinic();
  const services = await getServices(clinic.id);
  return (
    <>
      <div className="from-navy-50/70 bg-gradient-to-b to-white">
        <div className="mx-auto max-w-7xl px-4 pt-12 pb-8 sm:px-6 lg:px-8 lg:pt-16">
          <p className="mb-3 text-sm font-semibold tracking-wide text-teal-700 uppercase">Treatments</p>
          <h1 className="max-w-3xl text-4xl font-semibold sm:text-5xl">Treatments at {clinic.name}</h1>
          <p className="text-muted mt-4 max-w-2xl text-lg leading-relaxed">
            Every treatment begins with an examination and a conversation about your options. Prices, where listed, are indicative and
            confirmed after consultation.
          </p>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        {services.length === 0 ? (
          <p className="text-muted">Treatment information will be published soon.</p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {services.map((s) => (
              <li key={s.id}>
                <ServiceCard service={s} headingLevel="h2" />
              </li>
            ))}
          </ul>
        )}
      </div>
      <CtaBand />
    </>
  );
}
