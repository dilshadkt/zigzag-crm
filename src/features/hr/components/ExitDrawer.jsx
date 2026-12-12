import React, { useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { FiExternalLink, FiPlus, FiUpload } from "react-icons/fi";
import {
  ConfirmModal,
  Drawer,
  Field,
  Spinner,
  StatusBadge,
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSmall,
  inputCls,
} from "../../accounts/components/ui";
import HandoverPanel from "../../handover/HandoverPanel";
import { openHrFile } from "../api/hrApi";
import {
  useAddChecklistItem,
  useCancelExit,
  useCompleteExit,
  useExit,
  useSetChecklistItem,
  useUpdateExit,
  useUploadExitLetter,
} from "../hooks/useHr";
import {
  EXIT_STATUS,
  EXIT_TYPE_LABELS,
  daysLabel,
  dayKey,
  errorMessage,
  fmtDateTime,
  fmtDay,
} from "../utils";

/** One exit: dates, checklist, exit talk notes, relieving letter, finish / cancel. */
const ExitDrawer = ({ exitId, onClose, canManage }) => {
  const { data, isLoading } = useExit(exitId);
  const e = data?.exit;
  const update = useUpdateExit();
  const setItem = useSetChecklistItem();
  const addItem = useAddChecklistItem();
  const uploadLetter = useUploadExitLetter();
  const cancel = useCancelExit();
  const complete = useCompleteExit();
  const [notes, setNotes] = useState("");
  const [newItem, setNewItem] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [handover, setHandover] = useState(false);
  const fileRef = useRef(null);

  useEffect(
    () => setNotes(e?.exitInterviewNotes || ""),
    [e?._id, e?.exitInterviewNotes],
  );

  const open = e && ["notice", "clearance"].includes(e.status);
  const editable = open && canManage;
  const finish = () => {
    setConfirmFinish(false);
    if (e.employee?.isArchived) complete.mutate(e._id);
    else setHandover(true);
  };

  return (
    <>
      <Drawer
        isOpen={Boolean(exitId) && !handover}
        onClose={onClose}
        width="max-w-2xl"
        title={
          e
            ? `${e.employee?.name || "Employee"}: ${EXIT_TYPE_LABELS[e.type] || e.type}`
            : "Exit"
        }
        subtitle={e?.employee?.position}
        footer={
          editable && (
            <>
              <button className={btnDanger} onClick={() => setCancelling(true)}>
                Cancel exit
              </button>
              <button
                className={btnPrimary}
                onClick={() =>
                  e.progress.pending.length ? setConfirmFinish(true) : finish()
                }
                disabled={complete.isPending}
                data-testid="hr-finish-exit"
              >
                {complete.isPending ? "Finishing…" : "Finish exit & remove"}
              </button>
            </>
          )
        }
      >
        {isLoading || !e ? (
          <Spinner />
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={e.status} map={EXIT_STATUS} />
              {e.attention && (
                <span
                  className={`text-xs font-semibold ${e.attention.level === "soon" ? "text-amber-600" : "text-red-600"}`}
                >
                  Last day {daysLabel(e.attention.days)}
                </span>
              )}
            </div>
            {e.status === "notice" && (
              <p className="text-xs text-slate-500">
                They keep working until the last working day. Tick the checklist
                as things get done; finish the exit on or after the last day.
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Notice given">
                <p className="text-sm text-slate-700">{fmtDay(e.noticeDate)}</p>
              </Field>
              <Field label="Notice period">
                <p className="text-sm text-slate-700">
                  {e.noticePeriodDays} days
                </p>
              </Field>
              <Field label="Last working day">
                {editable ? (
                  <input
                    type="date"
                    className={inputCls}
                    defaultValue={dayKey(e.lastWorkingDay)}
                    onBlur={(ev) =>
                      ev.target.value &&
                      ev.target.value !== dayKey(e.lastWorkingDay) &&
                      update.mutate({
                        id: e._id,
                        lastWorkingDay: ev.target.value,
                      })
                    }
                  />
                ) : (
                  <p className="text-sm text-slate-700">
                    {fmtDay(e.lastWorkingDay)}
                  </p>
                )}
              </Field>
              <Field label="Started by">
                <p className="text-sm text-slate-700">
                  {e.initiatedBy?.name || "—"} · {fmtDateTime(e.createdAt)}
                </p>
              </Field>
            </div>
            {e.reason && (
              <Field label="Reason">
                <p className="text-sm text-slate-700 whitespace-pre-wrap">
                  {e.reason}
                </p>
              </Field>
            )}
            {e.status === "cancelled" && e.cancelReason && (
              <p className="text-xs text-slate-500">
                Cancelled: {e.cancelReason}
              </p>
            )}
            {e.status === "completed" && (
              <p className="text-xs text-slate-500">
                Finished {fmtDateTime(e.completedAt)}
                {e.completedBy?.name ? ` by ${e.completedBy.name}` : ""}.
              </p>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-800">Checklist</h3>
                <span className="text-xs text-slate-500">
                  {e.progress.done} of {e.progress.total} done
                </span>
              </div>
              <ul className="space-y-1.5">
                {e.checklist.map((c) => (
                  <li
                    key={c.key}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-100 px-3 py-2"
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={c.done}
                      disabled={!editable}
                      onChange={(ev) =>
                        setItem.mutate({
                          id: e._id,
                          key: c.key,
                          done: ev.target.checked,
                        })
                      }
                      data-testid={`hr-exit-check-${c.key}`}
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-sm ${c.done ? "text-slate-400 line-through" : "text-slate-700"}`}
                      >
                        {c.label}
                      </p>
                      {c.done && c.by?.name && (
                        <p className="text-[11px] text-slate-400">
                          {c.by.name} · {fmtDateTime(c.at)}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {editable && (
                <div className="flex gap-2 mt-2">
                  <input
                    className={inputCls}
                    placeholder="Add an item"
                    value={newItem}
                    onChange={(ev) => setNewItem(ev.target.value)}
                  />
                  <button
                    className={btnGhost}
                    disabled={!newItem.trim()}
                    onClick={() =>
                      addItem.mutate(
                        { id: e._id, label: newItem.trim() },
                        { onSuccess: () => setNewItem("") },
                      )
                    }
                    aria-label="Add item"
                  >
                    <FiPlus />
                  </button>
                </div>
              )}
            </div>

            <Field
              label="Exit talk notes"
              hint="Why they are leaving, feedback, anything to remember"
            >
              <textarea
                className={inputCls}
                rows={3}
                value={notes}
                disabled={!editable}
                onChange={(ev) => setNotes(ev.target.value)}
              />
            </Field>
            {editable && notes !== (e.exitInterviewNotes || "") && (
              <button
                className={btnSmall}
                onClick={() =>
                  update.mutate({ id: e._id, exitInterviewNotes: notes })
                }
              >
                Save notes
              </button>
            )}

            <Field label="Would you hire them again?">
              <div className="flex gap-2">
                {[
                  [true, "Yes"],
                  [false, "No"],
                  [null, "Not decided"],
                ].map(([v, label]) => (
                  <button
                    key={label}
                    type="button"
                    disabled={!canManage || e.status === "cancelled"}
                    onClick={() =>
                      update.mutate({ id: e._id, rehireEligible: v })
                    }
                    className={`h-9 px-3 rounded-lg border text-xs font-semibold ${
                      e.rehireEligible === v
                        ? "bg-[#3F8CFF] border-[#3F8CFF] text-white"
                        : "bg-white border-slate-200 text-slate-600"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Field>

            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2">
                Relieving / experience letter
              </h3>
              {e.relievingLetter ? (
                <button
                  className={btnSmall}
                  onClick={() =>
                    openHrFile(`/exits/${e._id}/letter`, {
                      fileName: e.relievingLetter.fileName,
                    }).catch((err) => toast.error(errorMessage(err)))
                  }
                >
                  <FiExternalLink /> {e.relievingLetter.fileName}
                </button>
              ) : (
                <p className="text-xs text-slate-400">Not uploaded.</p>
              )}
              {canManage && e.status !== "cancelled" && (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={(ev) => {
                      const file = ev.target.files?.[0];
                      ev.target.value = "";
                      if (file) uploadLetter.mutate({ id: e._id, file });
                    }}
                  />
                  <button
                    className={`${btnSmall} ml-2`}
                    onClick={() => fileRef.current?.click()}
                    disabled={uploadLetter.isPending}
                  >
                    <FiUpload />{" "}
                    {uploadLetter.isPending
                      ? "Uploading…"
                      : e.relievingLetter
                        ? "Replace"
                        : "Upload PDF"}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {e && (
          <>
            <ConfirmModal
              isOpen={cancelling}
              onClose={() => setCancelling(false)}
              title="Cancel this exit?"
              message="Use this when a resignation is withdrawn. They stay on as before."
              reasonLabel="Reason (optional)"
              confirmLabel="Cancel exit"
              danger
              busy={cancel.isPending}
              onConfirm={(reason) =>
                cancel.mutate(
                  { id: e._id, reason },
                  { onSuccess: () => setCancelling(false) },
                )
              }
            />
            <ConfirmModal
              isOpen={confirmFinish}
              onClose={() => setConfirmFinish(false)}
              title="Some checklist items aren't ticked"
              message={`Still open: ${e.progress.pending.join("; ")}. Finish anyway?`}
              confirmLabel="Continue"
              onConfirm={finish}
            />
          </>
        )}
      </Drawer>
      {e && handover && (
        <HandoverPanel
          employeeId={String(e.employee?._id)}
          name={e.employee?.name}
          mode="remove"
          onClose={() => setHandover(false)}
          removing={complete.isPending}
          onRemove={() =>
            complete.mutate(e._id, {
              onSuccess: () => {
                setHandover(false);
                onClose();
              },
            })
          }
        />
      )}
    </>
  );
};

export default ExitDrawer;
