import { LegalPage } from "@/components/site/legal-page";
import { getClinic } from "@/lib/data/clinic";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return pageMetadata({ title: "Privacy Policy", path: "/privacy" });
}

export default async function PrivacyPage() {
  const clinic = await getClinic();
  const contact = clinic.email ?? clinic.phone ?? "the clinic's front desk";
  return (
    <LegalPage title="Privacy Policy" updated="14 December 2026">
      <p>This notice explains how {clinic.name} (&quot;we&quot;) handles the personal information you share through this website.</p>
      <h2>What we collect</h2>
      <p>When you request an appointment we collect only what we need to arrange it:</p>
      <ul>
        <li>your name and phone number (required), and your email address (optional);</li>
        <li>the treatment you are interested in and your preferred date and time;</li>
        <li>any message you choose to add.</li>
      </ul>
      <p>
        We do not ask for detailed medical history through this form. Please do not include it in the message field. To protect the service
        from abuse we process a one-way hashed form of your IP address for rate limiting; we do not store the IP address itself.
      </p>
      <h2>Why we use it</h2>
      <p>
        We use your details only to contact you about your appointment request and to manage your visit. We do not sell your information,
        use it for advertising, or send it to analytics services.
      </p>
      <h2>Who can see it</h2>
      <p>
        Only authorised staff of {clinic.name} can see appointment requests, through a password-protected administration area. Our
        technology providers (website hosting and database hosting) process the data on our behalf to run the service.
      </p>
      <h2>How long we keep it</h2>
      <p>
        Appointment requests that do not lead to a visit are deleted after 12 months. Records connected to treatment are kept as required by
        applicable healthcare record-keeping rules.
      </p>
      <h2>Your choices</h2>
      <p>
        You can ask us to access, correct or delete the information you submitted, or withdraw your consent, by contacting {contact}. We
        will respond within a reasonable time.
      </p>
      <h2>Contact</h2>
      <p>For privacy questions, contact {contact}.</p>
    </LegalPage>
  );
}
