import type { FieldSpec } from "@/components/form";
import { bases, dateField, roles } from "@/lib/fields";

export const employeeFields = (today: string, editing?: boolean): FieldSpec[] => [
  { name: "full_name", label: "Name" }, { name: "role", label: "Role", type: "select", options: roles, half: true }, { name: "phone", label: "Phone", type: "tel", optional: true, half: true },
  { name: "joined_on", label: "Joined on", type: "date" },
  { name: "basis", label: "Paid", type: "select", options: bases, half: true }, { name: "rate", label: "Rate", type: "money", half: true, showIf: { field: "basis", in: ["monthly", "daily", "hourly", "per_shift"] } },
  ...(editing ? [{ ...dateField("effective_from", "If the salary changed, from when", "", today), optional: true, hint: "Leave empty to start today. Earlier days keep the old rate." }, { name: "left_on", label: "Last working day", type: "date" as const, optional: true, hint: "Fill in when someone leaves" }, { name: "is_active", label: "Working here", type: "check" as const }] : []),
  { name: "notes", label: "Notes", type: "textarea", optional: true },
];
