"use client";

import clsx from "clsx";
import { Command } from "cmdk";
import { ChevronDown, ChevronsUpDown, Paperclip, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog, Popover } from "radix-ui";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { button } from "@/components/ui";
import { run } from "@/lib/actions";
import { feel, type Moment } from "@/lib/feel";
import { check, type Op, type Result } from "@/lib/ops";
import { supabaseBrowser } from "@/lib/supabase/client";

export type Option = { value: string; label: string; hint?: string; group?: string };
type Value = string | boolean;
export type Values = Record<string, Value>;
export type FieldSpec = {
  name: string; label: string;
  type?: "text" | "tel" | "email" | "money" | "number" | "date" | "month" | "textarea" | "select" | "search" | "check" | "file";
  options?: Option[]; hint?: string; optional?: boolean; min?: string; max?: string;
  showIf?: { field: string; in: string[] }; bucket?: "receipts" | "products"; unit?: string; half?: boolean;
  /** rarely needed: folded away so the form stays short */ more?: boolean;
};

const connectionLost: Result = { ok: false, message: "No connection. Your entry is still here: try again when you are back online." };

/**
 * Saves once per form, however many times the button is tapped. The request id stays the same until the save succeeds,
 * so a retry after a dropped connection returns the original record instead of creating a second one.
 */
export function useSave(op: Op) {
  const router = useRouter();
  const request = useRef<string | null>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Extract<Result, { ok: false }> | null>(null);
  const save = useCallback(
    async (values: Record<string, unknown>, options: { id?: string; success?: string; mood?: Moment; then?: (id: string | null) => void } = {}) => {
      if (busyRef.current) return false;
      request.current ??= crypto.randomUUID();
      const payload = { request_id: request.current, ...values };
      const local = check(op, payload);
      if (!local.ok) return setError(local), feel("no"), false;
      busyRef.current = true;
      setBusy(true);
      setError(null);
      let result: Result;
      try {
        result = await run(op, payload, options.id);
      } catch {
        result = connectionLost;
      }
      busyRef.current = false;
      setBusy(false);
      if (!result.ok) return setError(result), feel("no"), false;
      request.current = null;
      if (options.success) { toast.success(options.success); feel(options.mood ?? "saved"); }
      if (options.then) options.then(result.id);
      else router.refresh();
      return true;
    },
    [op, router],
  );
  return { save, busy, error, setError };
}

// ------------------------------------------------------------------ inputs
export function Label({ htmlFor, children, optional }: { htmlFor?: string; children: ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold">
      {children}
      {optional && <span className="font-normal text-soft"> (optional)</span>}
    </label>
  );
}
export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  return children ? <p id={id} role="alert" className="mt-1 text-sm font-semibold text-bad">{children}</p> : null;
}

/** Digits and one decimal point, with the phone's number pad. */
export function NumberInput({ value, onChange, prefix, suffix, className, signed, ...rest }: { value: string; onChange: (v: string) => void; prefix?: string; suffix?: string; signed?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "prefix">) {
  return (
    <span className={clsx("relative block", className)}>
      {prefix && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-soft" aria-hidden="true">{prefix}</span>}
      <input {...rest} type="text" inputMode={signed ? "text" : "decimal"} autoComplete="off" value={value} className={clsx("control", prefix && "pl-7", suffix && (suffix.length > 7 ? "pr-24" : "pr-16"))}
        onChange={(e) => { const v = e.target.value.replaceAll(",", ""); if ((signed ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/).test(v)) onChange(v); }} />
      {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-soft">{suffix}</span>}
    </span>
  );
}

export function SearchSelect({ id, value, onChange, options, placeholder = "Choose", clearable, invalid, onCreate, createLabel, describedBy }: {
  id?: string; value: string; onChange: (v: string) => void; options: Option[]; placeholder?: string; clearable?: boolean; invalid?: boolean; onCreate?: (typed: string) => void; createLabel?: string; describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const selected = options.find((o) => o.value === value);
  const long = options.length > 7 || Boolean(onCreate);
  const groups = [...new Set(options.map((o) => o.group ?? ""))];
  const pick = (v: string) => { onChange(v); setOpen(false); setTyped(""); };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative">
        <Popover.Trigger asChild>
          <button id={id} type="button" role="combobox" aria-haspopup="listbox" aria-controls={`${id ?? "select"}-list`} aria-expanded={open} aria-invalid={invalid} aria-describedby={describedBy} className={clsx("control flex items-center justify-between gap-2 text-left", clearable && value && "pr-11")}>
            <span className={clsx("truncate", !selected && "text-[#7b6c74]")}>{selected?.label ?? placeholder}</span>
            {!(clearable && value) && <ChevronsUpDown className="size-4 shrink-0 text-field" aria-hidden="true" />}
          </button>
        </Popover.Trigger>
        {clearable && value && <button type="button" onClick={() => onChange("")} aria-label={`Clear ${selected?.label ?? "choice"}`} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-soft"><X className="size-4" /></button>}
      </div>
      {/* not portalled: a portal inside a dialog cannot be scrolled by touch */}
      <Popover.Content id={`${id ?? "select"}-list`} align="start" sideOffset={4} collisionPadding={12} className="z-50 w-[max(var(--radix-popover-trigger-width),16rem)] max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-line bg-surface shadow-[0_8px_30px_rgb(46_19_31/0.18)]">
        <Command filter={(v, s, k) => ((k?.join(" ") ?? "").toLowerCase().includes(s.toLowerCase()) ? 1 : 0)} label={placeholder}>
          {/* a short list needs no search box, and no keyboard jumping up */}
          <Command.Input value={typed} onValueChange={setTyped} placeholder="Type to search" autoFocus={long} readOnly={!long} className={long ? "w-full border-b border-line bg-transparent px-3 py-3 outline-none placeholder:text-[#7b6c74]" : "sr-only"} />
          <Command.List className="scroll-quiet max-h-64 overflow-y-auto overscroll-contain p-1">
            {!onCreate && <Command.Empty className="px-3 py-4 text-soft">Nothing matches</Command.Empty>}
            {groups.map((g) => (
              <Command.Group key={g} heading={g || undefined} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:text-soft">
                {options.filter((o) => (o.group ?? "") === g).map((o) => (
                  <Command.Item key={o.value} value={o.value} keywords={[o.label, o.hint ?? "", g]} onSelect={() => pick(o.value)} className={clsx("flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-sm px-3 py-2 data-[selected=true]:bg-mist", o.value === value && "font-semibold")}>
                    <span>{o.label}</span>
                    {o.hint && <span className="shrink-0 text-sm text-soft">{o.hint}</span>}
                  </Command.Item>
                ))}
              </Command.Group>
            ))}
            {onCreate && <Command.Item forceMount value="__create" keywords={[typed]} onSelect={() => { onCreate(typed); setOpen(false); setTyped(""); }} className="flex min-h-11 cursor-pointer items-center rounded-sm px-3 py-2 font-semibold text-rani data-[selected=true]:bg-mist">{typed ? `Add “${typed}”` : createLabel}</Command.Item>}
          </Command.List>
        </Command>
      </Popover.Content>
    </Popover.Root>
  );
}

function FileInput({ id, bucket, value, onChange, onBusy }: { id: string; bucket: "receipts" | "products"; value: string; onChange: (v: string) => void; onBusy: (b: boolean) => void }) {
  const [state, setState] = useState<{ name?: string; error?: string; busy?: boolean }>({});
  async function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return setState({ error: "Choose a file smaller than 8 MB" });
    setState({ name: file.name, busy: true });
    onBusy(true);
    const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }[file.type];
    const path = `${crypto.randomUUID()}.${extension}`;
    const { error } = extension ? await supabaseBrowser().storage.from(bucket).upload(path, file, { contentType: file.type }).catch((e) => ({ error: e as Error })) : { error: new Error("type") };
    onBusy(false);
    if (error) return setState({ error: extension ? "The file did not upload. Check your connection and try again." : `Use a JPG, PNG or WebP photo${bucket === "receipts" ? ", or a PDF" : ""}` });
    onChange(path);
    setState({ name: file.name });
  }
  return (
    <div>
      <label htmlFor={id} className={clsx(button("quiet"), "focus-within:outline-2 focus-within:outline-rani")}>
        <Paperclip className="size-4" aria-hidden="true" />
        {state.busy ? "Uploading" : value ? "Replace file" : "Add file"}
        <input id={id} type="file" className="sr-only" disabled={state.busy} accept={bucket === "receipts" ? "image/jpeg,image/png,image/webp,application/pdf" : "image/jpeg,image/png,image/webp"} onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      {(state.name || value) && !state.error && <span className="ml-3 text-sm text-soft">{state.name ?? "File attached"}</span>}
      <FieldError>{state.error}</FieldError>
    </div>
  );
}

export function Field({ spec, value, onChange, error, onBusy = () => {} }: { spec: FieldSpec; value: Value; onChange: (v: Value) => void; error?: string; onBusy?: (b: boolean) => void }) {
  const id = useId();
  const text = typeof value === "string" ? value : "";
  const common = { id, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-e` : spec.hint ? `${id}-h` : undefined };
  if (spec.type === "check")
    return (
      <div>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-rani" checked={value === true} onChange={(e) => onChange(e.target.checked)} /><span className="font-semibold">{spec.label}</span></label>
        {spec.hint && <p className="text-sm text-soft">{spec.hint}</p>}
      </div>
    );
  return (
    <div>
      <Label htmlFor={id} optional={spec.optional}>{spec.label}</Label>
      {spec.type === "textarea" ? <textarea {...common} rows={2} className="control" value={text} onChange={(e) => onChange(e.target.value)} />
        : spec.type === "select" ? (
          <select {...common} className="control" value={text} onChange={(e) => onChange(e.target.value)}>
            {!spec.options?.some((o) => o.value === "") && <option value="">Choose</option>}
            {spec.options?.map((o) => <option key={o.value} value={o.value}>{o.label}{o.hint ? ` (${o.hint})` : ""}</option>)}
          </select>
        ) : spec.type === "search" ? <SearchSelect id={id} value={text} onChange={onChange} options={spec.options ?? []} clearable={spec.optional} invalid={Boolean(error)} describedBy={common["aria-describedby"]} />
        : spec.type === "file" ? <FileInput id={id} bucket={spec.bucket ?? "receipts"} value={text} onChange={onChange} onBusy={onBusy} />
        : spec.type === "money" ? <NumberInput {...common} prefix="₹" value={text} onChange={onChange} />
        : spec.type === "number" ? <NumberInput {...common} suffix={spec.unit} value={text} onChange={onChange} />
        : <input {...common} type={spec.type ?? "text"} min={spec.min} max={spec.max} className="control" value={text} onChange={(e) => onChange(e.target.value)} />}
      {spec.hint && !error && <p id={`${id}-h`} className="mt-1 text-sm text-soft">{spec.hint}</p>}
      <FieldError id={`${id}-e`}>{error}</FieldError>
    </div>
  );
}

// ------------------------------------------------------------------ sheet
/** Keeps a drawer above the phone's keyboard, which on an iPhone covers the page instead of shrinking it. */
function useKeyboard(on: boolean) {
  const [box, setBox] = useState<{ bottom: number; height: number } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!on || !v) return;
    const read = () => { const covered = window.innerHeight - v.height - v.offsetTop; setBox(v.scale < 1.05 && covered > 80 ? { bottom: covered, height: v.height } : null); };
    v.addEventListener("resize", read); v.addEventListener("scroll", read);
    return () => { v.removeEventListener("resize", read); v.removeEventListener("scroll", read); setBox(null); };
  }, [on]);
  return box;
}

/** A drawer from the bottom on a phone, a window on a computer. The title and the last button stay in view while the middle scrolls. */
export function Sheet({ open, onOpenChange, title, description, children, wide }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; children: ReactNode; wide?: boolean }) {
  const keyboard = useKeyboard(open);
  const typed = useRef(false), from = useRef<{ y: number; t: number } | null>(null);
  const [pull, setPull] = useState(0);
  const change = (o: boolean) => { typed.current = false; setPull(0); onOpenChange(o); };
  // pulled down by its handle, unless something was typed: then only the cross closes it, so nothing is lost by accident
  const drag = {
    onPointerDown: (e: React.PointerEvent) => { if (e.pointerType === "mouse" || (e.target as Element).closest("button")) return; from.current = { y: e.clientY, t: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => { if (from.current) { const d = Math.max(0, e.clientY - from.current.y); setPull(typed.current ? d / 6 : d); } },
    onPointerUp: (e: React.PointerEvent) => { const s = from.current; from.current = null; if (!s) return; const d = e.clientY - s.y; if (!typed.current && (d > 120 || (d > 30 && d / Math.max(1, e.timeStamp - s.t) > 0.5))) change(false); else setPull(0); },
    onPointerCancel: () => { from.current = null; setPull(0); },
  };
  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-wine/55 motion-safe:animate-[fade_150ms_ease-out]" />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} onInputCapture={(e) => { if (!(e.target as Element).closest("[data-search]")) typed.current = true; }}
          onInteractOutside={(e) => { if (typed.current || (e.target as Element | null)?.closest?.("[data-sonner-toaster]")) e.preventDefault(); }}
          style={{ ...(keyboard ? { bottom: keyboard.bottom, maxHeight: keyboard.height - 12 } : {}), ...(pull ? { transform: `translateY(${pull}px)` } : { transition: "transform 200ms var(--ease-out)" }) }}
          className={clsx("fixed inset-x-0 bottom-0 z-50 flex max-h-[calc(100dvh-var(--top)-1.25rem)] flex-col overflow-hidden rounded-t-xl bg-surface outline-none! motion-safe:animate-[sheet-up_300ms_var(--ease-out)] sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[min(92dvh,60rem)] sm:w-[calc(100vw-3rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:motion-safe:animate-[pop_200ms_var(--ease-out)]", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
          <div {...drag} className="shrink-0 touch-none select-none px-5 pb-3 pt-2 sm:touch-auto sm:select-auto sm:px-7 sm:pt-6">
            <span className="mx-auto mb-2 block h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <Dialog.Title className="text-2xl [overflow-wrap:anywhere]">{title}</Dialog.Title>
                {description && <div className="mt-1 text-soft">{description}</div>}
              </div>
              <Dialog.Close className="press -mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full text-soft hover:bg-mist" aria-label="Close"><X className="size-5" /></Dialog.Close>
            </div>
          </div>
          <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,var(--foot))] pt-1 has-[.sheet-foot]:pb-0 sm:px-7 sm:pb-7">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** "Paid from" stores cash:<id>, partner:<id> or unpaid; the database wants separate columns. */
export function splitPaidFrom(v: Value | undefined): Record<string, unknown> {
  const [kind, id] = String(v ?? "").split(":");
  return { cash_account_id: kind === "cash" ? id : "", partner_id: kind === "partner" ? id : "", ...(kind === "unpaid" ? { is_unpaid: true } : {}) };
}

export type FormProps = { op: Op; id?: string; fields: FieldSpec[]; initial?: Values; extra?: Record<string, unknown>; submit: string; success: string; danger?: boolean; goTo?: string };

export function ActionForm({ op, id, fields, initial = {}, extra, submit, success, danger, goTo, onDone }: FormProps & { onDone?: () => void }) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? (f.type === "check" ? false : "")])));
  const [uploading, setUploading] = useState(false);
  const { save, busy, error } = useSave(op);
  const visible = fields.filter((f) => !f.showIf || f.showIf.in.includes(String(values[f.showIf.field])));
  const folded = visible.filter((f) => f.more);
  const grid = (list: FieldSpec[]) => (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4">
      {list.map((f) => (
        <div key={f.name} className={f.half ? clsx("col-span-1 min-w-0", !error?.fields && "self-end") : "col-span-2 min-w-0"}>
          <Field spec={f} value={values[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} error={error?.fields?.[f.name]} onBusy={setUploading} />
        </div>
      ))}
    </div>
  );
  return (
    <form noValidate onSubmit={(e) => {
      e.preventDefault();
      const { paid_from, ...rest } = Object.fromEntries(visible.map((f) => [f.name, values[f.name]]));
      void save({ ...rest, ...(paid_from !== undefined ? splitPaidFrom(paid_from) : {}), ...extra }, { id, success, then: (saved) => { onDone?.(); if (goTo) router.push(goTo.replace("[id]", saved ?? "")); router.refresh(); } });
    }}>
      {grid(visible.filter((f) => !f.more))}
      {folded.length > 0 && (
        <details className="group mt-4" open={folded.some((f) => error?.fields?.[f.name]) || undefined}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-rani [&::-webkit-details-marker]:hidden"><ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />More details</summary>
          <div className="pt-2">{grid(folded)}</div>
        </details>
      )}
      <div className="sheet-foot mt-5">
        {error && <p role="alert" className="mb-3 rounded-md bg-bad-tint px-4 py-3 font-semibold text-bad">{visible.some((f) => error.fields?.[f.name]) ? "Check the fields marked in red" : error.message}</p>}
        <button type="submit" disabled={busy || uploading} className={button(danger ? "danger" : "primary", "min-h-13 w-full")}>{busy ? "Saving" : submit}</button>
      </div>
    </form>
  );
}

/** A button that opens a form. Most of the app's smaller jobs are one of these. */
export function FormButton({ label, title, description, tone = "primary", className, ...form }: FormProps & { label: ReactNode; title: string; description?: ReactNode; tone?: Parameters<typeof button>[0]; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={button(tone, className)} onClick={() => setOpen(true)}>{label}</button>
      <Sheet open={open} onOpenChange={setOpen} title={title} description={description}><ActionForm {...form} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}
