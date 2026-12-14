import "server-only";
import type { Metadata } from "next";
import { getClinic } from "@/lib/data/clinic";
import { getEnv } from "@/lib/env";

export async function pageMetadata(opts: { title?: string; description?: string; path: string; noindex?: boolean }): Promise<Metadata> {
  const clinic = await getClinic();
  const siteUrl = getEnv().NEXT_PUBLIC_SITE_URL;
  const title = opts.title ? `${opts.title} | ${clinic.name}` : `${clinic.name}${clinic.city ? ` | Dentist in ${clinic.city}` : ""}`;
  const description = opts.description ?? clinic.description ?? `Dental care at ${clinic.name}.`;
  const url = new URL(opts.path, siteUrl).toString();
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: opts.noindex || clinic.is_demo ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      url,
      siteName: clinic.name,
      type: "website",
      locale: "en_IN",
      images: clinic.hero_image_url ? [{ url: clinic.hero_image_url, alt: clinic.name }] : undefined,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
