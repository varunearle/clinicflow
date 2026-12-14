"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, Textarea, Input } from "@/components/ui/form";
import { statusLabel } from "@/components/ui/status-badge";
import { APPOINTMENT_STATUSES, type AppointmentStatus } from "@/lib/validation/appointment";
import {
  deleteAppointmentAction,
  updateNotesAction,
  updateStatusAction,
  type ActionResult,
} from "@/app/admin/(dashboard)/appointments/actions";

function Feedback({ result }: { result: ActionResult | null }) {
  if (!result) return null;
  return (
    <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-sm text-teal-800" : "text-sm text-red-700"}>
      {result.ok ? result.message : result.error}
    </p>
  );
}

export function StatusControl({ appointmentId, status }: { appointmentId: string; status: AppointmentStatus }) {
  const [value, setValue] = useState<AppointmentStatus>(status);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setResult(null);
        start(async () => setResult(await updateStatusAction({ appointmentId, status: value })));
      }}
    >
      <label htmlFor="status-select" className="text-navy-800 block text-sm font-medium">
        Status
      </label>
      <div className="flex gap-2">
        <Select id="status-select" value={value} onChange={(e) => setValue(e.target.value as AppointmentStatus)} disabled={pending}>
          {APPOINTMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </Select>
        <Button type="submit" disabled={pending || value === status} aria-busy={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Update
        </Button>
      </div>
      <Feedback result={result} />
    </form>
  );
}

export function NotesForm({ appointmentId, notes }: { appointmentId: string; notes: string | null }) {
  const [value, setValue] = useState(notes ?? "");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setResult(null);
        start(async () => setResult(await updateNotesAction({ appointmentId, notes: value })));
      }}
    >
      <label htmlFor="notes" className="text-navy-800 block text-sm font-medium">
        Internal notes <span className="text-muted font-normal">(visible to clinic staff only)</span>
      </label>
      <Textarea id="notes" value={value} onChange={(e) => setValue(e.target.value)} maxLength={4000} rows={5} disabled={pending} />
      <div className="flex items-center justify-between gap-3">
        <Feedback result={result} />
        <Button type="submit" variant="outline" disabled={pending} aria-busy={pending} className="ml-auto">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Save notes
        </Button>
      </div>
    </form>
  );
}

export function DeleteAppointment({ appointmentId, patientName }: { appointmentId: string; patientName: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const d = dialogRef.current;
    const onClose = () => {
      setConfirmation("");
      setResult(null);
    };
    d?.addEventListener("close", onClose);
    return () => d?.removeEventListener("close", onClose);
  }, []);

  return (
    <>
      <Button type="button" variant="ghost" className="text-red-700 hover:bg-red-50" onClick={() => dialogRef.current?.showModal()}>
        <Trash2 className="size-4" aria-hidden="true" />
        Delete record
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        aria-describedby="delete-desc"
        className="backdrop:bg-navy-950/50 m-auto w-[calc(100%-2rem)] max-w-md rounded-[var(--radius-card)] p-0 shadow-[var(--shadow-raised)]"
      >
        <form
          className="space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await deleteAppointmentAction({ appointmentId, confirmation });
              if (r) setResult(r);
            });
          }}
        >
          <h2 id="delete-title" className="font-sans text-lg font-semibold">
            Delete this appointment request?
          </h2>
          <p id="delete-desc" className="text-muted text-sm">
            This permanently deletes the request from {patientName}, including internal notes. This cannot be undone. Type{" "}
            <strong>DELETE</strong> to confirm.
          </p>
          <label htmlFor="delete-confirm" className="sr-only">
            Type DELETE to confirm
          </label>
          <Input id="delete-confirm" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="off" />
          <Feedback result={result} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => dialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={confirmation !== "DELETE" || pending} aria-busy={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Delete permanently
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
