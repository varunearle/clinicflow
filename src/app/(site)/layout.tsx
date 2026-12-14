import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { DemoBanner } from "@/components/site/demo-banner";
import { WhatsAppFloat } from "@/components/site/whatsapp-float";
import { getClinic, getServices } from "@/lib/data/clinic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const clinic = await getClinic();
  const services = await getServices(clinic.id);
  return (
    <>
      <a
        href="#main"
        className="focus:text-navy-900 sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg"
      >
        Skip to content
      </a>
      {clinic.is_demo ? <DemoBanner /> : null}
      <SiteHeader clinicName={clinic.name} logoUrl={clinic.logo_url} />
      <main id="main">{children}</main>
      <SiteFooter clinic={clinic} services={services} />
      <WhatsAppFloat number={clinic.whatsapp_number} message={clinic.whatsapp_message} />
    </>
  );
}
