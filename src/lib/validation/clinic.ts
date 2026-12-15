import { z } from "zod";
import { sanitizeText } from "@/lib/validation/appointment";
import { HEX_COLOR, MIN_BRAND_CONTRAST, contrastWithWhite } from "@/lib/brand";

export const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

const optionalText = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform(sanitizeText)
    .pipe(z.string().max(max, `Must be ${max} characters or fewer.`))
    .transform((v) => (v === "" ? null : v));

const optionalHttpsUrl = (pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .max(2000)
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || pattern.test(v), message);

const time = /^([01]\d|2[0-3]):[0-5]\d$/;

const hourSchema = z
  .object({
    day: z.enum(WEEK_DAYS),
    closed: z.boolean(),
    open: z.string().regex(time).optional(),
    close: z.string().regex(time).optional(),
  })
  .refine((h) => h.closed || (h.open && h.close && h.open < h.close), {
    message: "Opening time must be before closing time.",
    path: ["open"],
  })
  .transform((h) => (h.closed ? { day: h.day, closed: true } : { day: h.day, open: h.open!, close: h.close! }));

/**
 * Clinic profile settings editable by OWNER/ADMIN. Strict: unknown keys (for
 * example `slug`, `id` or `is_demo`) are rejected, and the database column
 * grants only allow these columns anyway.
 */
export const clinicSettingsSchema = z.strictObject({
  name: z.string().transform(sanitizeText).pipe(z.string().min(2, "Enter the clinic name.").max(120)),
  tagline: optionalText(200),
  description: optionalText(2000),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v === "" || /^\+?[0-9][0-9 -]{6,18}$/.test(v), "Enter a phone number with digits, spaces or dashes.")
    .transform((v) => (v === "" ? null : v)),
  whatsapp_number: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s+-]/g, ""))
    .refine((v) => v === "" || /^[1-9][0-9]{7,14}$/.test(v), "Use digits with the country code, for example 919876543210.")
    .transform((v) => (v === "" ? null : v)),
  whatsapp_message: optionalText(300),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.union([z.literal(""), z.email("Enter a valid email address.")]))
    .transform((v) => (v === "" ? null : v)),
  address: optionalText(300),
  city: optionalText(100),
  state: optionalText(100),
  postal_code: optionalText(20),
  maps_url: optionalHttpsUrl(/^https:\/\/\S+$/, "Use a full https:// link."),
  maps_embed_url: optionalHttpsUrl(
    /^https:\/\/www\.google\.com\/maps\/embed\S*$/,
    "Use the https://www.google.com/maps/embed link from Google Maps > Share > Embed.",
  ),
  brand_color: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v.toLowerCase()))
    .refine((v) => v === null || HEX_COLOR.test(v), "Use a colour like #187a74.")
    .refine(
      (v) => v === null || !HEX_COLOR.test(v) || contrastWithWhite(v) >= MIN_BRAND_CONTRAST,
      "This colour is too light for white button text. Choose a darker shade.",
    ),
  opening_hours: z.array(hourSchema).length(7),
});

export type ClinicSettingsInput = z.input<typeof clinicSettingsSchema>;
export type ClinicSettings = z.output<typeof clinicSettingsSchema>;
