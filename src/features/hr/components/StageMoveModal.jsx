import React, { useEffect, useState } from "react";
import Modal from "../../../components/shared/modal";
import { Field, btnGhost, btnPrimary, inputCls } from "../../accounts/components/ui";
import { useMoveStage } from "../hooks/useHr";
import { OPEN_STAGES, STAGE } from "../utils";

/** The stages a candidate can be moved to from where they are now. */
export const allowedMoves = (candidate) => {
  const from = candidate?.stage;
  if (!from) return [];
  if (from === "hired") return candidate.convertedTo ? [] : ["offer"];
  if (from === "rejected" || from === "withdrawn") return OPEN_STAGES;
  const list = OPEN_STAGES.filter((s) => s !== from);
  if (from === "offer") list.push("hired");
  return [...list, "rejected", "withdrawn"];
};

const needsReason = (stage) => stage === "rejected" || stage === "withdrawn";

/** Asks for a reason (reject / withdraw) or an optional note, then moves. */
const StageMoveModal = ({ candidate, stage, onClose, onDone }) => {
  const [text, setText] = useState("");
  const move = useMoveStage();
  useEffect(() => setText(""), [candidate?._id, stage]);
  if (!candidate || !stage) return null;

  const required = needsReason(stage);
  const submit = () =>
    move.mutate(
      { id: candidate._id, stage, ...(required ? { reason: text.trim() } : { note: text.trim() }) },
      {
        onSuccess: (res) => {
          onDone?.(res);
          onClose();
        },
      }
    );

  return (
    <Modal isOpen onClose={onClose} title={`Move ${candidate.name} to ${STAGE[stage]?.label}`}>
      <div className="pt-4 space-y-3">
        <Field label={required ? "Reason" : "Note (optional)"} required={required}>
          <textarea
            className={inputCls}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={required ? (stage === "rejected" ? "e.g. Skills don't match the role" : "e.g. Took another offer") : ""}
            autoFocus
          />
        </Field>
        <div className="flex justify-end gap-2">
          <button className={btnGhost} onClick={onClose} disabled={move.isPending}>
            Cancel
          </button>
          <button
            className={required ? "inline-flex items-center justify-center h-10 px-4 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50" : btnPrimary}
            onClick={submit}
            disabled={move.isPending || (required && !text.trim())}
            data-testid="hr-stage-confirm"
          >
            {move.isPending ? "Saving…" : `Move to ${STAGE[stage]?.label}`}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default StageMoveModal;
