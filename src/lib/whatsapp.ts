/**
 * Builds a click-to-chat WhatsApp link (https://wa.me/<number>?text=...).
 * Nothing is sent automatically: the patient opens WhatsApp and chooses
 * whether to send the pre-filled generic message. No patient data is included.
 */
export function buildWhatsAppLink(number: string | null | undefined, message?: string | null): string | null {
  if (!number) return null;
  const digits = number.replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  const text = (message ?? "").trim().slice(0, 300);
  const url = new URL(`https://wa.me/${digits}`);
  if (text) url.searchParams.set("text", text);
  return url.toString();
}

/** tel: link from a stored phone number (digits and a leading + only). */
export function buildTelLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, "");
  if (!/^\+?\d{6,15}$/.test(cleaned)) return null;
  return `tel:${cleaned}`;
}
