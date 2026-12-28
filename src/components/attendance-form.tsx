"use client";

import clsx from "clsx";
import { useState } from "react";
import { FieldError, NumberInput, useSave } from "@/components/form";
import { button } from "@/components/ui";

const statuses = [["present", "Present"], ["half_day", "Half day"], ["absent", "Absent"], ["paid_leave", "Paid leave"], ["unpaid_leave", "Unpaid leave"]] as const;
type Staff = { id: string; full_name: string; role: string; basis: string; mark: { status: string; hours: number | null; shifts: number | null } | null };

export function AttendanceForm({ date, staff }: { date: string; staff: Staff[] }) {
  const [rows, setRows] = useState(() => Object.fromEntries(staff.map((s) => [s.id, { status: s.mark?.status ?? "", hours: s.mark?.hours?.toString() ?? "", shifts: s.mark?.shifts?.toString() ?? "" }])));
  const [touched, setTouched] = useState(false);
  const { save, busy, error } = useSave("mark_attendance");
  const set = (id: string, patch: Partial<(typeof rows)[string]>) => { setTouched(true); setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } })); };
  const marked = staff.filter((s) => rows[s.id].status);
  const missing = marked.find((s) => ["present", "half_day"].includes(rows[s.id].status) && ((s.basis === "hourly" && !rows[s.id].hours) || (s.basis === "per_shift" && !rows[s.id].shifts)));
  return (
    <div>
      {staff.some((s) => !rows[s.id].status) && <button type="button" className={button("quiet", "mb-4")} onClick={() => { setTouched(true); setRows((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.status ? v : { ...v, status: "present", shifts: v.shifts || "1" }]))); }}>Mark everyone else present</button>}
      <ul className="divide-y divide-line border-y border-line">
        {staff.map((s) => (
          <li key={s.id} className="py-4 md:flex md:items-center md:justify-between md:gap-6">
            <p className="mb-2 font-semibold md:mb-0">{s.full_name}<span className="block text-sm font-normal text-soft">{s.role}</span></p>
            <div className="flex flex-wrap items-center gap-2">
              {["hourly", "per_shift"].includes(s.basis) && ["present", "half_day"].includes(rows[s.id].status) && (s.basis === "hourly"
                ? <NumberInput aria-label={`Hours for ${s.full_name}`} suffix="hours" className="w-32" value={rows[s.id].hours} onChange={(v) => set(s.id, { hours: v })} />
                : <NumberInput aria-label={`Shifts for ${s.full_name}`} suffix="shifts" className="w-32" value={rows[s.id].shifts} onChange={(v) => set(s.id, { shifts: v })} />)}
              <div role="group" aria-label={`Attendance for ${s.full_name}`} className="flex flex-wrap gap-1.5">
                {statuses.map(([v, label]) => <button key={v} type="button" aria-pressed={rows[s.id].status === v} onClick={() => set(s.id, { status: v })} className={clsx("min-h-11 rounded-md border px-3 text-sm font-semibold", rows[s.id].status === v ? (v === "absent" || v === "unpaid_leave" ? "border-burgundy bg-burgundy text-white" : "border-green bg-green text-white") : "border-field/60 bg-paper hover:bg-leaf")}>{label}</button>)}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {missing && <p className="mt-3 text-soft">Enter {missing.basis === "hourly" ? "hours" : "shifts"} for {missing.full_name}, or their pay for the day will be zero.</p>}
      <FieldError>{error?.message}</FieldError>
      <button type="button" disabled={busy || !touched || !marked.length} className={button("primary", "mt-5 w-full sm:w-auto")} onClick={async () => {
        const ok = await save({ date, rows: marked.map((s) => ({ employee_id: s.id, status: rows[s.id].status, hours: s.basis === "hourly" ? rows[s.id].hours : "", shifts: s.basis === "per_shift" ? rows[s.id].shifts : "" })) }, { success: "Attendance saved" });
        if (ok) setTouched(false);
      }}>{busy ? "Saving" : "Save attendance"}</button>
    </div>
  );
}
