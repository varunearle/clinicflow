import { PhoneCall, ShieldCheck, CalendarClock } from "lucide-react";
import { BookingForm } from "@/components/site/booking-form";
import { Card } from "@/components/ui/card";
import { getClinic, getServices } from "@/lib/data/clinic";
import { getEnv } from "@/lib/env";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return pageMetadata({
    title: "Book an appointment",
    description: "Request a dental appointment online. The clinic will call you to confirm a time.",
    path: "/book",
  });
}

export default async function BookPage({ searchParams }: { searchParams: Promise<{ treatment?: string | string[] }> }) {
  const clinic = await getClinic();
  const services = await getServices(clinic.id);
  const { treatment } = await searchParams;
  const initial = typeof treatment === "string" ? treatment.slice(0, 80) : undefined;

  const steps = [
    { Icon: CalendarClock, title: "Send your request", body: "Choose a treatment and a preferred date and time." },
    { Icon: PhoneCall, title: "The clinic calls you", body: "The team checks availability and calls to confirm." },
    { Icon: ShieldCheck, title: "Your details stay private", body: "Used only to arrange your appointment." },
  ];

  return (
    <div className="from-navy-50/70 bg-gradient-to-b to-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
        <div className="lg:col-span-5">
          <p className="mb-3 text-sm font-semibold tracking-wide text-teal-700 uppercase">Appointments</p>
          <h1 className="text-4xl font-semibold sm:text-5xl">Request an appointment</h1>
          <p className="text-muted mt-4 text-lg leading-relaxed">
            Tell us what you need and when suits you. This is a request, not a confirmed booking.
          </p>
          <ol className="mt-8 space-y-5">
            {steps.map(({ Icon, title, body }, i) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-teal-700 ring-1 ring-teal-200">
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="sr-only">Step {i + 1}</span>
                </span>
                <div>
                  <p className="text-navy-900 font-semibold">{title}</p>
                  <p className="text-muted text-sm">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="lg:col-span-7">
          <Card className="p-5 sm:p-8">
            <BookingForm
              services={services.map((s) => ({ id: s.id, name: s.name, slug: s.slug }))}
              timeZone={clinic.timezone}
              allowInternational={getEnv().ALLOW_INTERNATIONAL_PHONES}
              initialServiceSlug={initial}
              clinicName={clinic.name}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
