// The lead form in three parts. Company-made fields (Settings > Form Builder) go to the section
// chosen there, or to one guessed from their label; standard fields fill in what the company's own
// form does not already ask.

export const LEAD_SECTIONS = [
  { id: "basic", title: "Basic Data", hint: "Who they are and what they asked for" },
  { id: "qualification", title: "Qualification", hint: "How ready they are, and what happens next" },
  { id: "closing", title: "Closed Stage", hint: "Only when the lead is finished" },
];

export const URGENCY_OPTIONS = ["Immediate", "Within a month", "1-3 months", "Just exploring"];
const SOURCE_OPTIONS = ["Manual", "Website", "Import", "Facebook", "WhatsApp", "Instagram", "Phone call", "Walk-in", "Referral", "Other"];

const BASIC_KEYS = ["system_name", "system_email", "system_phone", "company", "source", "branch", "fb_created_time"];
const QUALIFICATION =
  /budget|fee|payment|decision|urgen|timeline|follow.?up|remark|note|requirement|objection|interaction|outcome|result|call|bill|demo|visit|stage/i;
const CLOSING = /lost reason|closure|closing/i;

const keyOf = (field) => String(field.key || field.id || "");

export const sectionOf = (field) => {
  if (LEAD_SECTIONS.some((section) => section.id === field.section)) return field.section;
  if (BASIC_KEYS.includes(keyOf(field))) return "basic";
  const label = String(field.label || "");
  if (CLOSING.test(label)) return "closing";
  return QUALIFICATION.test(label) ? "qualification" : "basic";
};

// `skip`: the company's form already has a field like this one
const STANDARD = [
  { id: "std_source", key: "source", label: "Source", type: "select", options: SOURCE_OPTIONS, section: "basic", skip: /source/i },
  { id: "std_address", key: "address", label: "Location", type: "text", section: "basic", skip: /city|location|place|address|district/i },
  { id: "std_services", key: "services", label: "Service / course interest", type: "text", section: "basic", skip: /course|service|interested/i },
  { id: "std_requirement", key: "requirement", label: "Requirement details", type: "textarea", section: "qualification", skip: /requirement/i },
  { id: "std_budget", key: "budget", label: "Budget / fee readiness (amount)", type: "number", section: "qualification", skip: /budget|fee/i },
  { id: "std_decisionMaker", key: "decisionMaker", label: "Decision maker", type: "text", placeholder: "Who decides? e.g. Self, Father, Owner", section: "qualification", skip: /decision/i },
  { id: "std_urgency", key: "urgency", label: "Urgency", type: "select", options: URGENCY_OPTIONS, section: "qualification", skip: /urgen|timeline/i },
  // Always shown: only this date puts the lead into the call queues
  { id: "std_scheduled", key: "scheduled", label: "Next follow-up date & time", type: "datetime-local", section: "qualification" },
  { id: "std_notes", key: "notes", label: "Remarks", type: "textarea", section: "qualification" },
];

/** { basic, qualification, closing }: fields in order. The stage itself is not a field here. */
export const buildSections = (fields) => {
  const own = (fields || []).filter((field) => keyOf(field) !== "status");
  const standard = STANDARD.filter(
    (std) =>
      !own.some((field) => keyOf(field) === std.key || (std.skip && std.skip.test(String(field.label || ""))))
  );
  const sections = { basic: [], qualification: [], closing: [] };
  [...own, ...standard].forEach((field) => sections[sectionOf(field)].push(field));
  return sections;
};

const pad = (n) => String(n).padStart(2, "0");
export const toLocalInput = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Current values of the standard fields, for the edit form. */
export const standardValues = (lead) => ({
  std_source: lead?.source || "",
  std_address: lead?.contact?.address || "",
  std_services: lead?.services || "",
  std_requirement: lead?.requirement || "",
  std_budget: lead?.budget ?? "",
  std_decisionMaker: lead?.decisionMaker || "",
  std_urgency: lead?.urgency || "",
  std_scheduled: toLocalInput(lead?.scheduled),
  std_notes: lead?.notes || "",
});

/** The standard fields that were on screen, as lead properties. Blank clears the value. */
export const standardPayload = (sections, values) => {
  const payload = {};
  Object.values(sections)
    .flat()
    .filter((field) => String(field.id).startsWith("std_"))
    .forEach((field) => {
      const raw = values[field.id];
      const value = typeof raw === "string" ? raw.trim() : raw;
      if (field.key === "address") payload.address = value || "";
      else if (field.key === "budget") payload.budget = value === "" || value == null ? null : Number(value);
      else if (field.key === "scheduled") payload.scheduled = value ? new Date(value).toISOString() : null;
      else if (field.key === "source") {
        if (value) payload.source = value;
      } else payload[field.key] = value || "";
    });
  return payload;
};
