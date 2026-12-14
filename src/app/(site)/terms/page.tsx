import { LegalPage } from "@/components/site/legal-page";
import { getClinic } from "@/lib/data/clinic";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return pageMetadata({ title: "Terms and Conditions", path: "/terms" });
}

export default async function TermsPage() {
  const clinic = await getClinic();
  return (
    <LegalPage title="Terms and Conditions" updated="14 December 2026">
      <h2>About this website</h2>
      <p>
        This website provides general information about {clinic.name} and lets you request an appointment. Information on this site is not
        medical advice and does not replace an examination by a qualified dentist.
      </p>
      <h2>Appointment requests</h2>
      <p>
        Submitting the appointment form sends a request to the clinic. It is not a confirmed booking. The clinic will contact you to confirm
        availability, and an appointment is only confirmed once the clinic tells you so.
      </p>
      <h2>Prices and treatments</h2>
      <p>
        Any prices shown are indicative. The final treatment plan and cost are discussed and agreed with you after a clinical examination.
        Outcomes of treatment vary between patients and are not guaranteed.
      </p>
      <h2>Acceptable use</h2>
      <p>Please do not submit false requests, automated submissions or content that is unlawful or harmful. We may block abusive use.</p>
      <h2>WhatsApp and third-party links</h2>
      <p>
        The WhatsApp button opens WhatsApp with a pre-filled message that you choose whether to send. WhatsApp and map services are operated
        by third parties under their own terms and privacy policies.
      </p>
      <h2>Changes</h2>
      <p>We may update these terms from time to time. The date at the top shows when they last changed.</p>
    </LegalPage>
  );
}
