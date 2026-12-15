"use client";

import { useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

type Kind = "call" | "whatsapp";

const COPY: Record<Kind, { title: string; body: string }> = {
  call: {
    title: "Call button (demo)",
    body: "On a live clinic website this button dials the clinic's phone number directly from the patient's phone. This sample clinic has no real number, so no call is placed.",
  },
  whatsapp: {
    title: "WhatsApp button (demo)",
    body: "On a live clinic website this opens a WhatsApp chat with the clinic, with a greeting already typed in. This sample clinic has no real WhatsApp number, so no chat is opened.",
  },
};

/**
 * Demo-only stand-ins for the call and WhatsApp buttons, shown when a demo
 * clinic has no contact details. They explain what the real button does
 * instead of linking to an invented phone number.
 */
export function DemoContactButtons({ greeting }: { greeting: string | null }) {
  const [open, setOpen] = useState<Kind | null>(null);
  return (
    <>
      <Button type="button" variant="whatsapp" onClick={() => setOpen("whatsapp")}>
        <MessageCircle className="size-4" aria-hidden="true" />
        Chat on WhatsApp
        <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#1f7a4a] uppercase">Demo</span>
      </Button>
      <Button type="button" variant="outline" onClick={() => setOpen("call")}>
        <Phone className="size-4" aria-hidden="true" />
        Call the clinic
        <span className="bg-surface text-muted rounded px-1.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase">Demo</span>
      </Button>
      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? COPY[open].title : ""}
        footer={
          <Button type="button" variant="primary" size="sm" onClick={() => setOpen(null)}>
            Got it
          </Button>
        }
      >
        <p>{open ? COPY[open].body : null}</p>
        {open === "whatsapp" && greeting ? (
          <p className="bg-surface text-navy-800 mt-3 rounded-lg p-3">
            <span className="text-muted block text-xs font-medium uppercase">Pre-filled message</span>
            {greeting}
          </p>
        ) : null}
      </Modal>
    </>
  );
}
