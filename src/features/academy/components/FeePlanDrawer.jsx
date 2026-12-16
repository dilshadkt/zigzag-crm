import React, { useEffect, useState } from "react";
import { Drawer, Field, inputCls, btnGhost, btnPrimary } from "../../accounts/components/ui";
import InstallmentsEditor from "./InstallmentsEditor";
import AdmissionToggle, { includeAdmissionFlag } from "./AdmissionToggle";
import { useSetFees } from "../hooks/useAcademy";
import { dayKey, fmtMoney } from "../utils";

/** Change the fee, discount and instalment plan of an enrollment. */
const FeePlanDrawer = ({ enrollment, onClose }) => {
  const save = useSetFees();
  const [total, setTotal] = useState("");
  const [discount, setDiscount] = useState("");
  const [admission, setAdmission] = useState("");
  const [includeAdmission, setIncludeAdmission] = useState(false);
  const [installments, setInstallments] = useState([]);

  useEffect(() => {
    if (!enrollment) return;
    setTotal(String(enrollment.fee?.total ?? 0));
    setDiscount(String(enrollment.fee?.discount ?? 0));
    setAdmission(String(enrollment.fee?.admission || ""));
    setIncludeAdmission((enrollment.fee?.admission || 0) > 0);
    setInstallments(
      (enrollment.installments || []).map((i) => ({ label: i.label, dueDate: dayKey(i.dueDate), amount: i.amount }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enrollment?._id]);

  if (!enrollment) return null;
  const courseFee = Math.max(0, (Number(total) || 0) - (Number(discount) || 0));
  const admissionAmount = includeAdmission ? Math.max(0, Number(admission) || 0) : 0;
  const net = courseFee + admissionAmount;
  const paid = enrollment.feeSummary?.paid || 0;
  const standard = enrollment.course?.admissionFee || 0;
  const hadAdmission = standard > 0 || (enrollment.fee?.admission || 0) > 0 || Boolean(enrollment.fee?.admissionExcluded);
  const overpaid = paid - net > 0.005;

  const chooseInclude = (on) => {
    setIncludeAdmission(on);
    if (on && !(Number(admission) > 0) && standard > 0) setAdmission(String(standard));
  };

  const submit = () =>
    save.mutate(
      {
        id: enrollment._id,
        total: Number(total) || 0,
        discount: Number(discount) || 0,
        admission: admissionAmount,
        includeAdmission: includeAdmissionFlag(includeAdmission, hadAdmission),
        installments: installments.map((i) => ({ label: i.label, dueDate: i.dueDate, amount: Number(i.amount) })),
      },
      { onSuccess: onClose }
    );

  return (
    <Drawer
      isOpen
      onClose={onClose}
      title="Fee plan"
      subtitle={`${enrollment.course?.name || ""} · ${fmtMoney(paid)} paid so far`}
      footer={
        <>
          <button className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button className={btnPrimary} onClick={submit} disabled={save.isPending || overpaid || (includeAdmission && !(admissionAmount > 0))}>
            {save.isPending ? "Saving…" : "Save plan"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Course fee">
            <input type="number" min={0} className={inputCls} value={total} onChange={(e) => setTotal(e.target.value)} />
          </Field>
          <Field label="Discount">
            <input type="number" min={0} className={inputCls} value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </Field>
          <Field label="Student pays">
            <div className="h-10 flex items-center font-bold text-slate-800" data-testid="fee-plan-net">
              {fmtMoney(net)}
            </div>
          </Field>
        </div>
        <AdmissionToggle include={includeAdmission} onInclude={chooseInclude} amount={admission} onAmount={setAdmission} standard={standard} />
        {!includeAdmission && (enrollment.fee?.admission || 0) > 0 && paid > 0 && !overpaid && (
          <p className="text-xs text-amber-700">
            {fmtMoney(paid)} already paid will count towards the course fee instead, and receipts will show the admission fee as excluded.
          </p>
        )}
        {overpaid && (
          <p className="text-xs font-semibold text-red-600">
            {fmtMoney(paid)} is already paid, more than {fmtMoney(net)}. Remove a payment first, or keep the admission fee.
          </p>
        )}
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2">Instalments for the course fee ({fmtMoney(courseFee)})</p>
          <InstallmentsEditor value={installments} onChange={setInstallments} net={courseFee} />
        </div>
        <p className="text-xs text-slate-400">Payments cover the admission fee first, then instalments in due-date order.</p>
      </div>
    </Drawer>
  );
};

export default FeePlanDrawer;
