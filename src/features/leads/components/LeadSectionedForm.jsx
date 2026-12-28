import DynamicLeadForm from "./DynamicLeadForm";
import CustomSelect from "../../leadSettings/components/CustomSelect";
import ClosingFields from "../../leadDetails/components/ClosingFields";
import { isFieldVisible } from "../../leadSettings/fieldRuleUtils";
import { LEAD_SECTIONS } from "../utils/leadSections";
import { CLOSE_KINDS, closingErrors, isClosingStatus, statusIdOf } from "../utils/leadClosing";

/** Errors keyed by field id; closing errors sit under `closing`. */
export const validateLeadForm = (sections, values, closeKind, closing) => {
  const errors = {};
  Object.values(sections)
    .flat()
    .filter((field) => isFieldVisible(field, values))
    .forEach((field) => {
      const value = values[field.id];
      const empty = value === undefined || value === null || String(value).trim() === "" || value === false;
      if (field.required && empty) errors[field.id] = `${field.label} is required`;
      else if (!empty && field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())) {
        errors[field.id] = "Enter a valid email address";
      } else if (!empty && field.type === "number" && Number.isNaN(Number(value))) {
        errors[field.id] = "Must be a valid number";
      }
    });
  const closingIssues = closingErrors(closeKind, closing);
  if (Object.keys(closingIssues).length) errors.closing = closingIssues;
  return errors;
};

const countErrors = (section, sections, errors) =>
  sections[section].filter((field) => errors[field.id]).length + (section === "closing" && errors.closing ? 1 : 0);

/** The first section with a problem, to open it. */
export const firstSectionWithError = (sections, errors) =>
  LEAD_SECTIONS.find((section) => countErrors(section.id, sections, errors) > 0)?.id;

// The add and edit lead form in three tabs.
const LeadSectionedForm = ({
  sections,
  active,
  onActiveChange,
  values,
  onChange,
  errors = {},
  statuses = [],
  stage,
  onStageChange,
  closeKind,
  onCloseKindChange,
  closing,
  onClosingChange,
  basicExtra,
}) => {
  const openStages = statuses.filter((status) => !isClosingStatus(status));
  const hint = LEAD_SECTIONS.find((section) => section.id === active)?.hint;

  return (
    <div>
      <div role="tablist" aria-label="Lead form sections" className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
        {LEAD_SECTIONS.map((section, index) => {
          const problems = countErrors(section.id, sections, errors);
          const selected = section.id === active;
          return (
            <button
              key={section.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onActiveChange(section.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                selected ? "bg-white text-[#3f8cff] shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span className="hidden sm:inline">{index + 1}.</span>
              {section.title}
              {problems > 0 && (
                <span
                  aria-label={`${problems} to fix`}
                  className="flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white"
                >
                  {problems}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mb-4 mt-2 text-xs text-slate-400">{hint}</p>

      <div className="space-y-4">
        {active === "basic" && basicExtra}

        {active === "qualification" && openStages.length > 0 && !closeKind && (
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-slate-700">Stage</span>
            <CustomSelect
              value={stage || ""}
              onChange={onStageChange}
              options={[
                { value: "", label: "Select stage" },
                ...openStages.map((status) => ({ value: statusIdOf(status), label: status.name })),
              ]}
            />
          </div>
        )}

        {active === "closing" && (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="How did this lead end?">
              {[{ id: "", label: "Still open" }, ...CLOSE_KINDS].map((item) => (
                <button
                  key={item.id || "open"}
                  type="button"
                  aria-pressed={closeKind === item.id}
                  onClick={() => {
                    if (item.id === closeKind) return;
                    onCloseKindChange(item.id);
                    onClosingChange({ ...closing, lostReason: undefined });
                  }}
                  className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                    closeKind === item.id
                      ? "border-[#3f8cff] bg-blue-50 text-[#3f8cff]"
                      : "border-slate-200 text-slate-500 hover:border-slate-300"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {closeKind ? (
              <ClosingFields kind={closeKind} values={closing} onChange={onClosingChange} errors={errors.closing} />
            ) : (
              <p className="text-sm text-slate-500">
                Nothing to fill in while the lead is open. Choose an outcome above to close it.
              </p>
            )}
          </>
        )}

        <DynamicLeadForm fields={sections[active]} values={values} onChange={onChange} errors={errors} />
      </div>
    </div>
  );
};

export default LeadSectionedForm;
