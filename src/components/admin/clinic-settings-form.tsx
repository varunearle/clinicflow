"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Field, inputClasses } from "@/components/ui/form";
import { updateClinicSettingsAction } from "@/app/admin/(dashboard)/clinic/actions";
import { contrastWithWhite, HEX_COLOR } from "@/lib/brand";
import type { ClinicSettingsInput } from "@/lib/validation/clinic";

type Hours = ClinicSettingsInput["opening_hours"];
type TextKey = Exclude<keyof ClinicSettingsInput, "opening_hours">;

export function ClinicSettingsForm({ initial, canEdit }: { initial: ClinicSettingsInput; canEdit: boolean }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const set = (key: TextKey) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));
  const setHour = (i: number, patch: Partial<Hours[number]>) =>
    setValues((v) => ({ ...v, opening_hours: v.opening_hours.map((h, j) => (j === i ? { ...h, ...patch } : h)) }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    startTransition(async () => {
      const res = await updateClinicSettingsAction(values);
      if (res.ok) {
        setErrors({});
        setResult({ ok: true, text: res.message });
      } else {
        setErrors(res.fieldErrors ?? {});
        setResult({ ok: false, text: res.error });
      }
    });
  }

  const text = (
    key: TextKey,
    label: string,
    opts: { hint?: string; required?: boolean; type?: string; textarea?: boolean; placeholder?: string } = {},
  ) => {
    const props = {
      id: key,
      name: key,
      value: values[key] as string,
      onChange: set(key),
      disabled: !canEdit,
      placeholder: opts.placeholder,
      "aria-invalid": errors[key] ? true : undefined,
      "aria-describedby": errors[key] ? `${key}-error` : opts.hint ? `${key}-hint` : undefined,
      className: inputClasses,
    };
    return (
      <Field id={key} label={label} hint={opts.hint} error={errors[key]} required={opts.required}>
        {opts.textarea ? <textarea rows={4} {...props} /> : <input type={opts.type ?? "text"} {...props} />}
      </Field>
    );
  };

  const brand = values.brand_color.trim();
  const brandValid = HEX_COLOR.test(brand);
  const brandRatio = brandValid ? contrastWithWhite(brand) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <Card className="p-5 sm:p-6">
        <h2 className="font-sans text-base font-semibold">Clinic profile</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {text("name", "Clinic name", { required: true })}
          {text("tagline", "Tagline", { hint: "One short sentence shown at the top of the home page." })}
          <div className="md:col-span-2">{text("description", "About the clinic", { textarea: true })}</div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-sans text-base font-semibold">Contact details</h2>
        <p className="text-muted mt-1 text-sm">Call, WhatsApp and email buttons appear on the website only when these are filled in.</p>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {text("phone", "Phone number", { type: "tel", placeholder: "+91 80 1234 5678" })}
          {text("email", "Email", { type: "email" })}
          {text("whatsapp_number", "WhatsApp number", { type: "tel", hint: "Digits with country code, for example 919876543210." })}
          {text("whatsapp_message", "WhatsApp greeting", { hint: "Pre-filled message when a patient taps WhatsApp." })}
          <div className="md:col-span-2">{text("address", "Street address")}</div>
          {text("city", "City")}
          {text("state", "State")}
          {text("postal_code", "PIN code")}
          {text("maps_url", "Google Maps link", { type: "url", hint: "Used for the Get directions button." })}
          <div className="md:col-span-2">
            {text("maps_embed_url", "Google Maps embed link", {
              type: "url",
              hint: "Google Maps > Share > Embed a map > copy only the src link.",
            })}
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-sans text-base font-semibold">Opening hours</h2>
        {errors["opening_hours"] ? <p className="mt-2 text-sm text-red-700">{errors["opening_hours"]}</p> : null}
        <div className="divide-border mt-4 divide-y">
          {values.opening_hours.map((h, i) => {
            const err = errors[`opening_hours.${i}.open`];
            return (
              <fieldset key={h.day} className="grid grid-cols-[6.5rem_1fr] items-center gap-3 py-3 sm:grid-cols-[8rem_7rem_1fr]">
                <legend className="sr-only">{h.day}</legend>
                <span className="text-navy-900 text-sm font-medium" aria-hidden="true">
                  {h.day}
                </span>
                <label className="text-muted flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={h.closed}
                    disabled={!canEdit}
                    onChange={(e) => setHour(i, { closed: e.target.checked })}
                    className="size-4 accent-teal-600"
                  />
                  Closed
                </label>
                {!h.closed ? (
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    <input
                      type="time"
                      aria-label={`${h.day} opening time`}
                      value={h.open ?? ""}
                      disabled={!canEdit}
                      aria-invalid={err ? true : undefined}
                      onChange={(e) => setHour(i, { open: e.target.value })}
                      className={`${inputClasses} max-w-[9rem]`}
                    />
                    <span className="text-muted text-sm">to</span>
                    <input
                      type="time"
                      aria-label={`${h.day} closing time`}
                      value={h.close ?? ""}
                      disabled={!canEdit}
                      onChange={(e) => setHour(i, { close: e.target.value })}
                      className={`${inputClasses} max-w-[9rem]`}
                    />
                    {err ? (
                      <span role="alert" className="text-sm text-red-700">
                        {err}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </fieldset>
            );
          })}
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-sans text-base font-semibold">Branding</h2>
        <div className="mt-5 grid items-end gap-5 md:grid-cols-[1fr_auto]">
          {text("brand_color", "Accent colour", {
            placeholder: "#187a74",
            hint: "Hex colour for buttons and highlights. Leave empty for ClinicFlow teal. Must be dark enough for white text.",
          })}
          <div className="flex items-center gap-3 pb-1">
            <span
              aria-hidden="true"
              className="ring-border size-11 rounded-lg ring-1"
              style={{ background: brandValid ? brand : "var(--color-teal-600)" }}
            />
            {brandRatio ? <span className="text-muted text-xs">Contrast {brandRatio.toFixed(1)}:1</span> : null}
          </div>
        </div>
      </Card>

      {result ? <Alert tone={result.ok ? "success" : "error"}>{result.text}</Alert> : null}
      {canEdit ? (
        <div className="flex justify-end">
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? "Saving…" : "Save clinic settings"}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
