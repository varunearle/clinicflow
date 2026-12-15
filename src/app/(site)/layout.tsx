import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { DemoBanner } from "@/components/site/demo-banner";
import { WhatsAppFloat } from "@/components/site/whatsapp-float";
import { getClinic, getServices } from "@/lib/data/clinic";
import { brandStyle } from "@/lib/brand";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const clinic = await getClinic();
  const services = await getServices(clinic.id);
  return (
    // Per-clinic accent colour (only accessible colours are applied; see lib/brand.ts).
    <div className="contents" style={brandStyle(clinic.brand_color)}>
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
    </div>
  );
}
