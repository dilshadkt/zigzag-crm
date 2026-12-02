import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useCreateInvestor, useUpdateInvestor } from "../hooks/useAccounts";
import { Drawer, Field, btnGhost, btnPrimary, inputCls } from "./ui";

const blank = () => ({ name: "", phone: "", email: "", address: "", notes: "" });

/** Add or edit an investor. What they put in and were paid back is recorded under Payments. */
const InvestorDrawer = ({ isOpen, onClose, investor, onSaved }) => {
  const create = useCreateInvestor();
  const update = useUpdateInvestor();
  const [form, setForm] = useState(blank());

  useEffect(() => {
    if (isOpen) setForm(investor ? { ...blank(), ...investor } : blank());
  }, [isOpen, investor]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const busy = create.isPending || update.isPending;

  const submit = async (e) => {
    e?.preventDefault();
    if (busy) return;
    if (!form.name.trim()) {
      toast.error("Enter the investor's name");
      return;
    }
    const data = { name: form.name, phone: form.phone, email: form.email, address: form.address, notes: form.notes };
    try {
      const res = investor ? await update.mutateAsync({ id: investor._id, data }) : await create.mutateAsync(data);
      onSaved?.(res.investor);
      onClose();
    } catch {
      // the mutation hook already showed the error
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-md"
      title={investor ? "Edit investor" : "Add investor"}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={submit} disabled={busy}>{busy ? "Saving…" : "Save investor"}</button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <p className="text-xs text-slate-500">After adding an investor, record their investment and the returns paid to them from their page.</p>
        <Field label="Investor name" required>
          <input className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone"><input className={inputCls} value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
          <Field label="Email"><input type="email" className={inputCls} value={form.email} onChange={(e) => set({ email: e.target.value })} /></Field>
        </div>
        <Field label="Address"><textarea className={inputCls} rows={2} value={form.address} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="Notes" hint="Agreed terms, such as the share or interest rate"><textarea className={inputCls} rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Drawer>
  );
};

export default InvestorDrawer;
