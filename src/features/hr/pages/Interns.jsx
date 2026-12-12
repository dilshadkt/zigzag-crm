import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FiAward } from "react-icons/fi";
import Modal from "../../../components/shared/modal";
import { EmptyState, ErrorState, Field, PageHeader, Spinner, StatusBadge, Table, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { useHr } from "../context";
import { useExtendInternship, useHrStaff, useInterns, useMakePermanent, useSetInternDates } from "../hooks/useHr";
import StartExitDrawer from "../components/StartExitDrawer";
import ExitDrawer from "../components/ExitDrawer";
import { EXIT_STATUS, INTERN_STATE, daysLabel, dayKey, fmtDay, fmtMoney, todayKey } from "../utils";

/** Set dates (first time) or extend (later). */
const DatesModal = ({ intern, mode, onClose }) => {
  const { data: staffData } = useHrStaff();
  const setDates = useSetInternDates();
  const extend = useExtendInternship();
  const [form, setForm] = useState({
    startDate: dayKey(intern.internship.startDate) || "",
    endDate: mode === "extend" ? "" : dayKey(intern.internship.endDate) || "",
    mentor: intern.internship.mentor?._id || "",
    reason: "",
  });
  const busy = setDates.isPending || extend.isPending;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = () =>
    mode === "extend"
      ? extend.mutate({ id: intern._id, endDate: form.endDate, reason: form.reason }, { onSuccess: onClose })
      : setDates.mutate({ id: intern._id, startDate: form.startDate, endDate: form.endDate, mentor: form.mentor }, { onSuccess: onClose });
  return (
    <Modal isOpen onClose={onClose} title={mode === "extend" ? `Extend ${intern.name}'s internship` : `${intern.name}'s internship`}>
      <div className="pt-4 space-y-3">
        {mode === "extend" ? (
          <>
            <p className="text-sm text-slate-600">Ends now on {fmtDay(intern.internship.endDate)}.</p>
            <Field label="New end date" required>
              <input type="date" className={inputCls} value={form.endDate} min={dayKey(intern.internship.endDate)} onChange={set("endDate")} />
            </Field>
            <Field label="Reason" required>
              <textarea className={inputCls} rows={2} value={form.reason} onChange={set("reason")} />
            </Field>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Started">
              <input type="date" className={inputCls} value={form.startDate} onChange={set("startDate")} />
            </Field>
            <Field label="Ends" required>
              <input type="date" className={inputCls} value={form.endDate} onChange={set("endDate")} />
            </Field>
            <Field label="Mentor" className="col-span-2">
              <select className={selectCls} value={form.mentor} onChange={set("mentor")}>
                <option value="">None</option>
                {(staffData?.staff || []).map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button className={btnPrimary} disabled={busy || !form.endDate || (mode === "extend" && !form.reason.trim())} onClick={submit}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  );
};

const PermanentModal = ({ intern, onClose }) => {
  const { meta } = useHr();
  const make = useMakePermanent();
  const [form, setForm] = useState({ from: todayKey(), startProbation: true, probationMonths: 3, position: intern.position });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  return (
    <Modal isOpen onClose={onClose} title={`Make ${intern.name} permanent staff`}>
      <div className="pt-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="From">
            <input type="date" className={inputCls} value={form.from} onChange={set("from")} />
          </Field>
          <Field label="Position">
            <select className={selectCls} value={form.position} onChange={set("position")}>
              {[intern.position, ...(meta?.positions || []).filter((p) => p !== intern.position)].filter(Boolean).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={form.startProbation} onChange={set("startProbation")} />
          Start probation from that date
        </label>
        {form.startProbation && (
          <Field label="Probation (months)">
            <input type="number" min={1} max={24} className={inputCls} value={form.probationMonths} onChange={set("probationMonths")} />
          </Field>
        )}
        <p className="text-[11px] text-slate-500">Update their salary in Accounts › Payroll › Salary structures.</p>
        <div className="flex justify-end gap-2">
          <button className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button
            className={btnPrimary}
            disabled={make.isPending}
            onClick={() =>
              make.mutate(
                { id: intern._id, from: form.from, startProbation: form.startProbation, probationMonths: Number(form.probationMonths), position: form.position !== intern.position ? form.position : undefined },
                { onSuccess: onClose }
              )
            }
            data-testid="hr-make-permanent-confirm"
          >
            {make.isPending ? "Saving…" : "Make permanent"}
          </button>
        </div>
      </div>
    </Modal>
  );
};

const Interns = () => {
  const { permissions: p } = useHr();
  const { data, isLoading, isError, error, refetch } = useInterns();
  const [dates, setDates] = useState(null); // { intern, mode }
  const [permanent, setPermanent] = useState(null);
  const [ending, setEnding] = useState(null);
  const [openExit, setOpenExit] = useState(null);
  const interns = data?.interns || [];

  return (
    <div>
      <PageHeader title="Interns" subtitle="Internships and their end dates. Extend, make permanent or end them." />
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : interns.length === 0 ? (
        <EmptyState icon={FiAward} title="No interns" text="Interns appear here when a hired intern is made staff, or a staff member's type is Intern." />
      ) : (
        <div className="bg-white border border-slate-100 rounded-2xl">
          <Table
            rows={interns}
            columns={[
              {
                key: "name",
                title: "Intern",
                render: (i) => (
                  <div>
                    <Link to={`/employees/${i._id}`} className="font-semibold text-slate-800 hover:text-[#3F8CFF]">
                      {i.name}
                    </Link>
                    <p className="text-[11px] text-slate-400">{i.position}</p>
                  </div>
                ),
              },
              { key: "start", title: "Started", render: (i) => fmtDay(i.internship.startDate) },
              {
                key: "end",
                title: "Ends",
                render: (i) => (
                  <div>
                    <p>{i.internship.endDate ? fmtDay(i.internship.endDate) : "—"}</p>
                    {i.status.daysLeft !== null && <p className="text-[11px] text-slate-400">{daysLabel(i.status.daysLeft)}</p>}
                  </div>
                ),
              },
              {
                key: "status",
                title: "Status",
                render: (i) =>
                  i.exit ? (
                    <button onClick={() => setOpenExit(i.exit._id)}>
                      <StatusBadge status={i.exit.status} map={EXIT_STATUS} />
                    </button>
                  ) : (
                    <StatusBadge status={i.status.state} map={INTERN_STATE} />
                  ),
              },
              { key: "mentor", title: "Mentor", render: (i) => i.internship.mentor?.name || "—" },
              { key: "stipend", title: "Stipend", align: "right", render: (i) => (i.stipend != null ? fmtMoney(i.stipend) : "—") },
              {
                key: "actions",
                title: "",
                render: (i) =>
                  p.manageInterns &&
                  !i.exit && (
                    <div className="flex flex-wrap gap-1.5 justify-end">
                      {i.internship.endDate ? (
                        <button className={btnSmall} onClick={() => setDates({ intern: i, mode: "extend" })}>
                          Extend
                        </button>
                      ) : null}
                      <button className={btnSmall} onClick={() => setDates({ intern: i, mode: "dates" })}>
                        {i.internship.endDate ? "Edit" : "Set dates"}
                      </button>
                      <button className={btnSmall} onClick={() => setPermanent(i)} data-testid="hr-make-permanent">
                        Make permanent
                      </button>
                      {p.manageExits && (
                        <button className={`${btnSmall} hover:text-red-600`} onClick={() => setEnding(i)}>
                          End
                        </button>
                      )}
                    </div>
                  ),
              },
            ]}
          />
        </div>
      )}
      {dates && <DatesModal intern={dates.intern} mode={dates.mode} onClose={() => setDates(null)} />}
      {permanent && <PermanentModal intern={permanent} onClose={() => setPermanent(null)} />}
      <StartExitDrawer
        isOpen={Boolean(ending)}
        onClose={() => setEnding(null)}
        employee={ending ? { _id: ending._id, name: ending.name, employmentType: "intern" } : null}
        defaultType="internship_end"
        onStarted={(exit) => setOpenExit(exit._id)}
      />
      <ExitDrawer exitId={openExit} onClose={() => setOpenExit(null)} canManage={p.manageExits} />
    </div>
  );
};

export default Interns;
