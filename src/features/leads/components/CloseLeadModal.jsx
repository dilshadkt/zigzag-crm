import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import ClosingFields from "../../leadDetails/components/ClosingFields";
import { CLOSE_KINDS, closingErrors, closingPayload } from "../utils/leadClosing";

// Asks for the reason and notes before a lead is closed. target: { lead, kind: won | lost | junk }.
// onConfirm receives (kind, payload); the parent picks the stage and saves.
const CloseLeadModal = ({ target, saving, onCancel, onConfirm }) => {
  const [kind, setKind] = useState("lost");
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setKind(target?.kind || "lost");
    setValues({});
    setErrors({});
  }, [target]);

  if (!target) return null;
  const won = kind === "won";

  const submit = () => {
    const found = closingErrors(kind, values);
    setErrors(found);
    if (Object.keys(found).length === 0) onConfirm(kind, closingPayload(kind, values));
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Close lead"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
      >
        <h3 className="text-base font-bold text-slate-800">
          Close lead · {target.lead?.contact?.name || target.lead?.name || "Lead"}
        </h3>
        {target.kind !== "won" && (
          <div className="mt-3 flex gap-2">
            {CLOSE_KINDS.filter((item) => item.id !== "won").map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={kind === item.id}
                onClick={() => {
                  setKind(item.id);
                  setValues((current) => ({ ...current, lostReason: undefined }));
                }}
                className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                  kind === item.id ? "border-rose-500 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-500"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
        <div className="mt-4">
          <ClosingFields kind={kind} values={values} onChange={setValues} errors={errors} />
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${
              won ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {saving ? "Saving…" : won ? "Confirm won" : kind === "junk" ? "Confirm junk" : "Confirm lost"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CloseLeadModal;
