import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiCheck, FiExternalLink, FiTrash2, FiUpload, FiUserCheck, FiX } from "react-icons/fi";
import { Card, ConfirmModal, Field, StatusBadge, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { openHrFile } from "../api/hrApi";
import { useRemoveOfferLetter, useRespondOffer, useSaveOffer, useUploadOfferLetter } from "../hooks/useHr";
import ConvertDrawer, { StaffCredentials } from "./ConvertDrawer";
import { OFFER_STATUS, dayKey, errorMessage, fmtDateTime, fmtDay, fmtMoney } from "../utils";

const OfferTab = ({ candidate: c, perms }) => {
  const intern = c.job?.employmentType === "intern";
  const offer = c.offer || {};
  const canEdit = perms.makeOffer && !c.convertedTo && !["rejected", "withdrawn"].includes(c.stage) && !(offer.status === "accepted" && c.stage === "hired");
  const [form, setForm] = useState({ amount: "", joiningDate: "", internshipEndDate: "", note: "" });
  const [sendEmail, setSendEmail] = useState(Boolean(c.email));
  const [declining, setDeclining] = useState(false);
  const [converting, setConverting] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const fileRef = useRef(null);
  const save = useSaveOffer();
  const respond = useRespondOffer();
  const upload = useUploadOfferLetter();
  const removeLetter = useRemoveOfferLetter();

  useEffect(() => {
    setForm({
      amount: offer.amount ?? c.expectedSalary ?? "",
      joiningDate: offer.joiningDate ? dayKey(offer.joiningDate) : "",
      internshipEndDate: offer.internshipEndDate ? dayKey(offer.internshipEndDate) : "",
      note: offer.note || "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c._id, offer.amount, offer.joiningDate, offer.internshipEndDate, offer.note]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const doSave = (status) =>
    save.mutate(
      { id: c._id, ...form, amount: Number(form.amount), status, sendEmail: status === "sent" && sendEmail },
      { onSuccess: (res) => (res.warnings || []).forEach((w) => toast(w, { icon: "⚠️" })) }
    );
  const valid = Number(form.amount) > 0 && form.joiningDate && (!intern || form.internshipEndDate);
  const openLetter = () => openHrFile(`/candidates/${c._id}/offer/letter`, { fileName: offer.letter?.fileName }).catch((e) => toast.error(errorMessage(e)));

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <div className="lg:col-span-3 space-y-4">
        <Card title="Offer" actions={<StatusBadge status={offer.status || "none"} map={OFFER_STATUS} />}>
          {canEdit ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label={intern ? "Stipend (₹/month)" : "Salary (₹/month)"} required>
                  <input type="number" min={0} className={inputCls} value={form.amount} onChange={set("amount")} data-testid="hr-offer-amount" />
                </Field>
                <Field label="Joining date" required>
                  <input type="date" className={inputCls} value={form.joiningDate} onChange={set("joiningDate")} data-testid="hr-offer-joining" />
                </Field>
                {intern && (
                  <Field label="Internship ends" required>
                    <input type="date" className={inputCls} value={form.internshipEndDate} onChange={set("internshipEndDate")} data-testid="hr-offer-intern-end" />
                  </Field>
                )}
              </div>
              <Field label="Note (terms, timings…)">
                <textarea className={inputCls} rows={3} value={form.note} onChange={set("note")} />
              </Field>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} disabled={!c.email} />
                Email the offer to {c.email || "the candidate (no email on file)"} when marking it sent
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <button className={btnGhost} disabled={!valid || save.isPending} onClick={() => doSave("draft")}>
                  Save draft
                </button>
                <button className={btnPrimary} disabled={!valid || save.isPending} onClick={() => doSave("sent")} data-testid="hr-offer-send">
                  {offer.status === "sent" ? "Save (sent)" : "Save & mark sent"}
                </button>
              </div>
            </div>
          ) : offer.status && offer.status !== "none" ? (
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase">{offer.payType === "stipend" ? "Stipend" : "Salary"}</p>
                <p className="font-semibold text-slate-800">{fmtMoney(offer.amount)} / month</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Joining</p>
                <p className="text-slate-700">{fmtDay(offer.joiningDate)}</p>
              </div>
              {offer.internshipEndDate && (
                <div>
                  <p className="text-[11px] font-semibold text-slate-400 uppercase">Internship ends</p>
                  <p className="text-slate-700">{fmtDay(offer.internshipEndDate)}</p>
                </div>
              )}
              {offer.note && <p className="col-span-2 text-slate-600 whitespace-pre-wrap">{offer.note}</p>}
              {offer.declineReason && <p className="col-span-2 text-red-600">Declined: {offer.declineReason}</p>}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No offer yet.</p>
          )}
          {offer.sentAt && <p className="text-[11px] text-slate-400 mt-3">Marked sent {fmtDateTime(offer.sentAt)}</p>}
        </Card>

        {perms.makeOffer && ["draft", "sent"].includes(offer.status) && !c.convertedTo && (
          <Card title="Candidate's answer">
            <div className="flex flex-wrap gap-2">
              <button
                className={btnPrimary}
                onClick={() => respond.mutate({ id: c._id, response: "accepted" })}
                disabled={respond.isPending}
                data-testid="hr-offer-accepted"
              >
                <FiCheck /> Accepted
              </button>
              <button className={btnGhost} onClick={() => setDeclining(true)}>
                <FiX /> Declined
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Accepted moves them to Hired. Declined closes the candidate; you can reopen them later.</p>
          </Card>
        )}
      </div>

      <div className="lg:col-span-2 space-y-4">
        <Card title="Offer letter" subtitle="Upload the signed PDF you prepared.">
          {offer.letter ? (
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-700 truncate">{offer.letter.fileName}</p>
              <div className="flex gap-1.5">
                <button className={btnSmall} onClick={openLetter}>
                  <FiExternalLink /> Open
                </button>
                {perms.makeOffer && !c.convertedTo && (
                  <button className={`${btnSmall} hover:text-red-600`} onClick={() => removeLetter.mutate(c._id)} aria-label="Remove letter">
                    <FiTrash2 />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">No letter uploaded.</p>
          )}
          {perms.makeOffer && !c.convertedTo && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (file.size > 10 * 1024 * 1024) return toast.error("The file is larger than 10 MB");
                  upload.mutate({ id: c._id, file });
                }}
              />
              <button className={`${btnSmall} mt-3`} onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
                <FiUpload /> {upload.isPending ? "Uploading…" : offer.letter ? "Replace" : "Upload PDF"}
              </button>
            </>
          )}
        </Card>

        {c.stage === "hired" && (
          <Card title="Staff account">
            {c.convertedTo ? (
              <div className="space-y-2">
                <p className="text-sm text-emerald-700 flex items-center gap-1.5">
                  <FiUserCheck /> Staff since {fmtDay(c.convertedAt)}
                </p>
                <Link to={`/employees/${c.convertedTo}`} className={btnSmall}>
                  Open profile
                </Link>
              </div>
            ) : perms.convert ? (
              <>
                <p className="text-xs text-slate-500 mb-3">Create their CRM login. Their details, documents and offer carry over.</p>
                <button className={btnPrimary} onClick={() => setConverting(true)} data-testid="hr-make-staff">
                  <FiUserCheck /> Make staff
                </button>
              </>
            ) : (
              <p className="text-xs text-slate-500">Someone with "Convert to Staff" permission can create their login.</p>
            )}
          </Card>
        )}
      </div>

      <ConfirmModal
        isOpen={declining}
        onClose={() => setDeclining(false)}
        title="Offer declined"
        message="The candidate is marked withdrawn. You can reopen them to make a new offer."
        reasonLabel="Reason (optional)"
        confirmLabel="Mark declined"
        busy={respond.isPending}
        onConfirm={(reason) => respond.mutate({ id: c._id, response: "declined", reason }, { onSuccess: () => setDeclining(false) })}
      />
      <ConvertDrawer isOpen={converting} onClose={() => setConverting(false)} candidate={c} onConverted={setCredentials} />
      <StaffCredentials result={credentials} onClose={() => setCredentials(null)} />
    </div>
  );
};

export default OfferTab;
