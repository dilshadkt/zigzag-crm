import React, { useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { FiCheck, FiCopy, FiEdit2, FiExternalLink, FiLink, FiTrash2, FiUpload, FiX } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import Modal from "../../../components/shared/modal";
import { Card, ConfirmModal, Drawer, StatusBadge, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { openHrFile } from "../api/hrApi";
import {
  useAskForChanges,
  useDeleteDocument,
  useReviewDocument,
  useRevokeDetailsLink,
  useSaveDetails,
  useSendDetailsLink,
  useUploadDocument,
  useVerifyDetails,
} from "../hooks/useHr";
import DetailsFields from "./DetailsFields";
import { DETAILS_STATUS, DOC_STATUS, DOC_TYPE_LABELS, errorMessage, fmtDateTime, fmtDay, fmtSize, waLink } from "../utils";

/** Creates a details link, then shows it to copy or send. */
const LinkModal = ({ candidate, onClose }) => {
  const [sendEmail, setSendEmail] = useState(Boolean(candidate.email));
  const [result, setResult] = useState(null);
  const send = useSendDetailsLink();
  const message = result
    ? `Hi ${candidate.name}, please fill in your details and upload your documents here: ${result.url} (the link works for 7 days)`
    : "";

  return (
    <Modal isOpen onClose={onClose} title="Details form link">
      <div className="pt-4 space-y-4">
        {!result ? (
          <>
            <p className="text-sm text-slate-600">
              {candidate.name} gets a private link to fill in personal, address, education, work, ID and bank details and upload documents. No login needed. It works for 7 days.
            </p>
            {candidate.detailsLink?.status !== "not_sent" && (
              <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">A new link replaces the one sent before; the old link stops working.</p>
            )}
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} disabled={!candidate.email} />
              Also email it to {candidate.email || "the candidate (no email on file)"}
            </label>
            <div className="flex justify-end gap-2">
              <button className={btnGhost} onClick={onClose}>
                Cancel
              </button>
              <button
                className={btnPrimary}
                disabled={send.isPending}
                onClick={() =>
                  send.mutate(
                    { id: candidate._id, sendEmail },
                    {
                      onSuccess: (res) => {
                        setResult(res);
                        (res.warnings || []).forEach((w) => toast(w, { icon: "⚠️" }));
                        if (res.emailed) toast.success("Link emailed");
                      },
                    }
                  )
                }
                data-testid="hr-create-link"
              >
                <FiLink /> {send.isPending ? "Creating…" : "Create link"}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs text-slate-500">Copy it now; for safety it isn't shown again. You can always create a new one.</p>
            <div className="flex gap-2">
              <input className={`${inputCls} font-mono text-xs`} readOnly value={result.url} onFocus={(e) => e.target.select()} data-testid="hr-link-url" />
              <button
                className={btnGhost}
                onClick={() => navigator.clipboard?.writeText(result.url).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy"))}
                aria-label="Copy link"
              >
                <FiCopy />
              </button>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {candidate.phone && (
                <a className={btnGhost} href={waLink(candidate.phone, message)} target="_blank" rel="noreferrer">
                  <FaWhatsapp className="text-emerald-600" /> Send on WhatsApp
                </a>
              )}
              <button className={btnPrimary} onClick={onClose}>
                Done
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

const Row = ({ label, value }) => (
  <div>
    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{label}</p>
    <p className="text-sm text-slate-700 mt-0.5 break-words whitespace-pre-wrap">{value || "—"}</p>
  </div>
);

const DetailsView = ({ d }) => (
  <div className="space-y-5">
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      <Row label="Date of birth" value={d.dob ? fmtDay(d.dob) : ""} />
      <Row label="Gender" value={d.gender} />
      <Row label="Father / guardian" value={d.fatherName} />
      <Row label="Other phone" value={d.altPhone} />
      <Row label="Current address" value={[d.currentAddress, d.city, d.state, d.pincode].filter(Boolean).join(", ")} />
      <Row label="Permanent address" value={d.permanentAddress} />
      <Row label="Emergency contact" value={[d.emergencyName, d.emergencyRelation && `(${d.emergencyRelation})`, d.emergencyPhone].filter(Boolean).join(" ")} />
      <Row label="PAN" value={d.pan} />
      <Row label="Aadhaar" value={d.aadhaarLast4 ? `•••• ${d.aadhaarLast4}` : ""} />
      <Row label="UAN" value={d.uan} />
      <Row label="Bank" value={[d.bankName, d.bankAccountNumber, d.bankIfsc].filter(Boolean).join(" · ")} />
      <Row label="Name on account" value={d.bankAccountName} />
      <Row label="UPI" value={d.upiId} />
    </div>
    {d.education?.length > 0 && (
      <div>
        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-1">Education</p>
        <ul className="text-sm text-slate-700 space-y-0.5">
          {d.education.map((e, i) => (
            <li key={i}>
              {e.qualification} {e.institution && `· ${e.institution}`} {e.year && `· ${e.year}`} {e.score && `· ${e.score}`}
            </li>
          ))}
        </ul>
      </div>
    )}
    {d.experience?.length > 0 && (
      <div>
        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-1">Work experience</p>
        <ul className="text-sm text-slate-700 space-y-1">
          {d.experience.map((e, i) => (
            <li key={i}>
              <b>{e.role}</b> at {e.company} {(e.from || e.to) && `(${e.from || "?"} – ${e.to || "?"})`}
              {e.salary && ` · ${e.salary}`}
              {e.reasonForLeaving && <span className="block text-xs text-slate-500">Left: {e.reasonForLeaving}</span>}
            </li>
          ))}
        </ul>
      </div>
    )}
  </div>
);

const Documents = ({ candidate, canEdit }) => {
  const fileRef = useRef(null);
  const [type, setType] = useState("id_proof");
  const [rejecting, setRejecting] = useState(null);
  const upload = useUploadDocument();
  const review = useReviewDocument();
  const remove = useDeleteDocument();
  const docs = candidate.documents || [];
  const open = (d) =>
    openHrFile(`/candidates/${candidate._id}/documents/${d._id}`, { fileName: d.fileName }).catch((e) => toast.error(errorMessage(e)));

  return (
    <Card title="Documents" subtitle="Uploaded by the candidate through the link, or by HR.">
      <ul className="divide-y divide-slate-50">
        {docs.map((d) => (
          <li key={d._id} className="py-2.5 flex flex-wrap items-center gap-2 justify-between" data-testid="hr-document-row">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-700">{d.label || DOC_TYPE_LABELS[d.type] || d.type}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {d.fileName} · {fmtSize(d.size)} · {d.uploadedBy === "candidate" ? "from candidate" : "by HR"} · {fmtDateTime(d.uploadedAt)}
              </p>
              {d.status === "rejected" && d.note && <p className="text-[11px] text-red-600">{d.note}</p>}
            </div>
            <div className="flex items-center gap-1.5">
              <StatusBadge status={d.status} map={DOC_STATUS} />
              <button className={btnSmall} onClick={() => open(d)} aria-label="Open">
                <FiExternalLink />
              </button>
              {canEdit && d.status !== "verified" && (
                <button className={btnSmall} onClick={() => review.mutate({ id: candidate._id, docId: d._id, status: "verified" })} title="Looks fine">
                  <FiCheck />
                </button>
              )}
              {canEdit && d.status !== "rejected" && (
                <button className={btnSmall} onClick={() => setRejecting(d)} title="Ask for a new one">
                  <FiX />
                </button>
              )}
              {canEdit && (
                <button className={`${btnSmall} hover:text-red-600`} onClick={() => remove.mutate({ id: candidate._id, docId: d._id })} aria-label="Delete">
                  <FiTrash2 />
                </button>
              )}
            </div>
          </li>
        ))}
        {!docs.length && <li className="py-3 text-xs text-slate-400">No documents yet.</li>}
      </ul>
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-50">
          <select className={`${selectCls} !w-auto`} value={type} onChange={(e) => setType(e.target.value)} aria-label="Document type">
            {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > 10 * 1024 * 1024) return toast.error("The file is larger than 10 MB");
              upload.mutate({ id: candidate._id, file, type });
            }}
          />
          <button className={btnSmall} onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
            <FiUpload /> {upload.isPending ? "Uploading…" : "Upload"}
          </button>
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="Ask for a new document?"
        message="The candidate sees your note on the form. Use Ask for changes so they can upload again."
        reasonLabel="What's wrong"
        reasonRequired
        confirmLabel="Mark as needs a new one"
        busy={review.isPending}
        onConfirm={(note) => review.mutate({ id: candidate._id, docId: rejecting._id, status: "rejected", note }, { onSuccess: () => setRejecting(null) })}
      />
    </Card>
  );
};

const DetailsTab = ({ candidate, canEdit }) => {
  const [linkOpen, setLinkOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState(null);
  const verify = useVerifyDetails();
  const ask = useAskForChanges();
  const revoke = useRevokeDetailsLink();
  const save = useSaveDetails();
  const link = candidate.detailsLink || {};
  const linkLive = link.expiresAt && new Date(link.expiresAt) > new Date();
  const d = candidate.details || {};
  const hasDetails = Object.values(d).some((v) => (Array.isArray(v) ? v.length : Boolean(v)));

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-100 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <StatusBadge status={link.status || "not_sent"} map={DETAILS_STATUS} />
          <p className="text-xs text-slate-500 mt-1.5">
            {link.status === "not_sent" && "Send the candidate a link to fill in their details and upload documents."}
            {link.sentAt && `Link sent ${fmtDateTime(link.sentAt)}`}
            {link.sentAt && link.expiresAt && (linkLive ? ` · works until ${fmtDay(link.expiresAt)}` : " · link no longer works")}
            {link.submittedAt && ` · submitted ${fmtDateTime(link.submittedAt)}`}
          </p>
          {link.status === "needs_changes" && link.changeNote && <p className="text-xs text-red-600 mt-1">Asked: {link.changeNote}</p>}
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            {link.status === "submitted" && (
              <>
                <button className={btnPrimary} onClick={() => verify.mutate(candidate._id)} disabled={verify.isPending} data-testid="hr-verify-details">
                  <FiCheck /> All checked
                </button>
                <button className={btnGhost} onClick={() => setAsking(true)}>
                  Ask for changes
                </button>
              </>
            )}
            <button className={link.status === "not_sent" ? btnPrimary : btnGhost} onClick={() => setLinkOpen(true)} data-testid="hr-send-link">
              <FiLink /> {link.status === "not_sent" ? "Send details link" : "New link"}
            </button>
            {linkLive && ["sent", "needs_changes"].includes(link.status) && (
              <button className={btnGhost} onClick={() => revoke.mutate(candidate._id)}>
                Turn off link
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Card
            title="Details"
            actions={
              canEdit && (
                <button className={btnSmall} onClick={() => setEditing({ ...d })}>
                  <FiEdit2 /> {hasDetails ? "Edit" : "Fill in"}
                </button>
              )
            }
          >
            {hasDetails ? <DetailsView d={d} /> : <p className="text-xs text-slate-400">Nothing filled in yet.</p>}
          </Card>
        </div>
        <div className="lg:col-span-2">
          <Documents candidate={candidate} canEdit={canEdit} />
        </div>
      </div>

      {linkOpen && <LinkModal candidate={candidate} onClose={() => setLinkOpen(false)} />}
      <ConfirmModal
        isOpen={asking}
        onClose={() => setAsking(false)}
        title="Ask for changes"
        message="The form opens again with your note, and the same link works for 7 more days. Send the candidate a message to let them know."
        reasonLabel="What needs changing"
        reasonRequired
        confirmLabel="Ask for changes"
        busy={ask.isPending}
        onConfirm={(note) => ask.mutate({ id: candidate._id, note }, { onSuccess: () => setAsking(false) })}
      />
      <Drawer
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`${candidate.name}'s details`}
        width="max-w-2xl"
        footer={
          <>
            <button className={btnGhost} onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button className={btnPrimary} disabled={save.isPending} onClick={() => save.mutate({ id: candidate._id, details: editing }, { onSuccess: () => setEditing(null) })}>
              {save.isPending ? "Saving…" : "Save details"}
            </button>
          </>
        }
      >
        {editing && <DetailsFields value={editing} onChange={setEditing} />}
      </Drawer>
    </div>
  );
};

export default DetailsTab;
