// Closing a lead: which stage it goes to and what must be filled in. The API checks the same rules.

export const LOST_REASONS = [
  "Price too high",
  "Chose a competitor",
  "Not interested",
  "No budget",
  "Wrong number / not reachable",
  "Timing not right",
  "Other",
];

export const JUNK_REASONS = ["Not interested", "Wrong number", "Fake or spam enquiry", "Duplicate enquiry", "Not our service", "Other"];

export const CLOSE_KINDS = [
  { id: "won", label: "Won / Admitted" },
  { id: "lost", label: "Lost" },
  { id: "junk", label: "Junk / Not interested" },
];

export const isWonStatus = (status) => status?.category === "Won" || status?.name?.toLowerCase() === "won";
export const isLostStatus = (status) => status?.category === "Lost";
export const isClosingStatus = (status) => isWonStatus(status) || isLostStatus(status);

export const statusIdOf = (status) => String(status?._id || status?.id || status || "");

const JUNK_NAME = /junk|not interested|invalid|spam/i;

/** The stage a closed lead goes to. Junk uses a Lost stage named like it, else the normal Lost one. */
export const closingStatusFor = (statuses, kind) => {
  if (kind === "won") return (statuses || []).find(isWonStatus);
  const lost = (statuses || []).filter(isLostStatus);
  const junk = lost.find((status) => JUNK_NAME.test(status.name));
  const normal = lost.find((status) => !JUNK_NAME.test(status.name));
  return kind === "junk" ? junk || normal : normal || junk;
};

export const closeKindOf = (lead, status) => {
  if (isWonStatus(status)) return "won";
  if (!isLostStatus(status)) return "";
  return lead?.closeType === "junk" || JUNK_NAME.test(status.name || "") ? "junk" : "lost";
};

export const closingErrors = (kind, values = {}) => {
  const errors = {};
  if (!kind) return errors;
  if (kind !== "won" && !values.lostReason) errors.lostReason = "Select a reason";
  if (!String(values.closureNotes || "").trim()) errors.closureNotes = "Closure notes are required";
  if (kind === "won" && values.dealValue && !(Number(values.dealValue) >= 0)) {
    errors.dealValue = "Deal value cannot be negative";
  }
  return errors;
};

export const closingPayload = (kind, values = {}) => ({
  closeType: kind,
  closureNotes: String(values.closureNotes || "").trim(),
  ...(kind === "won"
    ? values.dealValue !== "" && values.dealValue != null
      ? { dealValue: Number(values.dealValue) }
      : {}
    : {
        lostReason: values.lostReason,
        reengageOn: values.reengageOn ? new Date(values.reengageOn).toISOString() : null,
      }),
});

/** apiClient rejects with the response body, so the message is on the error itself. */
export const apiMessage = (error, fallback) => error?.response?.data?.message || error?.message || fallback;
