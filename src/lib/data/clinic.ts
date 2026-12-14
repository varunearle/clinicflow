import "server-only";
import { cache } from "react";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { getEnv } from "@/lib/env";
import type { Tables } from "@/types/database";

export type Clinic = Tables<"clinics">;
export type Service = Tables<"services">;
export type Doctor = Tables<"doctors">;
export type GalleryImage = Tables<"clinic_gallery">;
export type Testimonial = Tables<"testimonials">;

export type OpeningHour = { day: string; open?: string; close?: string; closed?: boolean };

/**
 * The public site renders the clinic selected by CLINIC_SLUG. All content is
 * loaded from the database (no clinic-specific content in components), so a
 * new clinic is a new row plus a deployment with a different CLINIC_SLUG.
 */
export const getClinic = cache(async (): Promise<Clinic> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from("clinics").select("*").eq("slug", getEnv().CLINIC_SLUG).maybeSingle();
  if (error) {
    console.error("[clinic] failed to load clinic", { code: error.code });
    throw new Error("Unable to load clinic information.");
  }
  if (!data) throw new Error("Clinic not found. Check the CLINIC_SLUG environment variable.");
  return data;
});

export const getServices = cache(async (clinicId: string): Promise<Service[]> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("clinic_id", clinicId)
    .eq("is_active", true)
    .order("display_order");
  if (error) throw new Error("Unable to load services.");
  return data;
});

export const getDoctors = cache(async (clinicId: string): Promise<Doctor[]> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from("doctors").select("*").eq("clinic_id", clinicId).eq("is_active", true).order("display_order");
  if (error) throw new Error("Unable to load doctors.");
  return data;
});

export const getGallery = cache(async (clinicId: string): Promise<GalleryImage[]> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from("clinic_gallery").select("*").eq("clinic_id", clinicId).order("display_order");
  if (error) throw new Error("Unable to load gallery.");
  return data;
});

export const getTestimonials = cache(async (clinicId: string): Promise<Testimonial[]> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("testimonials")
    .select("*")
    .eq("clinic_id", clinicId)
    .eq("is_approved", true)
    .order("created_at", { ascending: false })
    .limit(6);
  if (error) throw new Error("Unable to load testimonials.");
  return data;
});

export function parseOpeningHours(value: unknown): OpeningHour[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is OpeningHour => typeof v === "object" && v !== null && typeof (v as OpeningHour).day === "string");
}

export function formatAddress(clinic: Clinic): string {
  return [clinic.address, clinic.city, clinic.state, clinic.postal_code].filter(Boolean).join(", ");
}

export function formatPrice(service: Service): string | null {
  const fmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: service.currency, maximumFractionDigits: 0 });
  if (service.price_min != null && service.price_max != null && service.price_max !== service.price_min) {
    return `${fmt.format(service.price_min)} to ${fmt.format(service.price_max)}`;
  }
  if (service.price_min != null) return `From ${fmt.format(service.price_min)}`;
  return null;
}
