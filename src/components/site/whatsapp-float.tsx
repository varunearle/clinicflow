import { MessageCircle } from "lucide-react";
import { buildWhatsAppLink } from "@/lib/whatsapp";

export function WhatsAppFloat({ number, message }: { number: string | null; message: string | null }) {
  const href = buildWhatsAppLink(number, message);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed right-4 bottom-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#1f7a4a] px-4 py-3 text-sm font-semibold text-white shadow-[var(--shadow-raised)] hover:bg-[#186139] sm:right-6 sm:bottom-6"
    >
      <MessageCircle className="size-5" aria-hidden="true" />
      <span>WhatsApp us</span>
      <span className="sr-only">(opens WhatsApp in a new tab)</span>
    </a>
  );
}
