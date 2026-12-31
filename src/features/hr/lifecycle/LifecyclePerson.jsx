import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ExtendProbationModal from "../../../components/employee/ExtendProbationModal";
import EndProbationModal from "../../../components/employee/EndProbationModal";
import { usePermissions } from "../../../hooks/usePermissions";
import { Card, ErrorState, PageHeader, Spinner, StatusBadge, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { useHrStaff } from "../hooks/useHr";
import { fmtDay } from "../utils";
import { STAGE_MAP, useLifecyclePerson, useLifecycleWrite } from "./shared";
import Checklist from "./Checklist";
import Reviews from "./Reviews";
import Goals from "./Goals";
import Settlement from "./Settlement";

const HANDOVER_LABELS = {
  subTask: "subtasks",
  task: "tasks",
  rule: "recurring tasks",
  flowStage: "task flow stages",
  checklist: "client checklist items",
};

/** Who takes over the work, and the manager's approval of it. */
const Handover = ({ data, write }) => {
  const { exit, people } = data;
  const [note, setNote] = useState(exit.handoverNote);
  if (!exit.canHandOver && !exit.canApproveHandover && !exit.successor) return null;
  const save = (body) => write.mutate({ path: "/handover", body });
  return (
    <div className="mt-3 text-sm text-slate-600">
      {exit.canHandOver ? (
        <select className={`${selectCls} !w-64`} value={exit.successor || ""} onChange={(e) => save({ successor: e.target.value })} aria-label="Who takes over">
          <option value="">Who takes over?</option>
          {data.staffOptions.map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
      ) : (
        exit.successor && <p>Taking over: {people[exit.successor]}</p>
      )}
      {exit.handoverApprovedAt ? (
        <p className="text-xs text-emerald-600 font-semibold mt-1">
          Handover approved by {people[exit.handoverApprovedBy]} on {fmtDay(exit.handoverApprovedAt)}
          {exit.handoverNote ? `: ${exit.handoverNote}` : ""}
        </p>
      ) : (
        exit.canApproveHandover &&
        exit.successor && (
          <div className="flex flex-wrap gap-2 mt-2">
            <input className={`${inputCls} !w-72`} placeholder="Note (needed if work is still open)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className={btnPrimary} disabled={write.isPending} onClick={() => save({ approve: true, note })}>
              Approve handover
            </button>
          </div>
        )
      )}
    </div>
  );
};

/** The staff list is loaded only for people who run the lifecycle. */
const WithStaff = ({ enabled, children }) => (enabled ? <Staff>{children}</Staff> : children([]));
const Staff = ({ children }) => {
  const { data } = useHrStaff();
  return children(data?.staff || []);
};

const Fact = ({ label, children }) => (
  <div>
    <p className="text-[11px] text-slate-400">{label}</p>
    <div className="text-sm text-slate-700">{children}</div>
  </div>
);

export const PersonView = ({ id, onBack }) => {
  const { data, isLoading, isError, error, refetch } = useLifecyclePerson(id);
  const write = useLifecycleWrite(id);
  const { hasPermission } = usePermissions();
  const [probation, setProbation] = useState(null);

  if (isLoading) return <Spinner />;
  if (isError || !data) return <ErrorState error={error} onRetry={refetch} />;

  const { employee: e, access, exit } = data;
  const canProbation = access.hr && hasPermission("employees", "edit") && e.isOnProbation && !e.isArchived;
  const closeProbation = () => {
    setProbation(null);
    refetch();
  };

  return (
    <WithStaff enabled={access.manage}>
      {(staff) => (
        <div className="space-y-4">
          <PageHeader
            title={e.name}
            subtitle={[e.position, e.department].filter(Boolean).join(" · ")}
            onBack={onBack}
            badge={<StatusBadge status={data.stage} map={STAGE_MAP} />}
          />

          {data.gaps.length > 0 && !access.self && (
            <p className="rounded-xl bg-amber-50 text-amber-700 text-xs px-3 py-2">Needs HR verification: {data.gaps.join(" · ")}</p>
          )}

          <Card>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Fact label="Joined">{e.joiningDate ? fmtDay(e.joiningDate) : "Missing"}</Fact>
              <Fact label="Probation">
                {e.isOnProbation
                  ? `Until ${e.probationEndDate ? fmtDay(e.probationEndDate) : "not set"}`
                  : e.probationClosedAt
                    ? `Ended ${fmtDay(e.probationClosedAt)}`
                    : "Not recorded"}
                {e.probationExtensions.length > 0 && ` · extended ${e.probationExtensions.length}×`}
              </Fact>
              {["manager", "backup"].map((field) => (
                <Fact key={field} label={field === "manager" ? "Reporting manager" : "Backup"}>
                  {access.manage ? (
                    <select
                      className={selectCls}
                      aria-label={field}
                      value={field === "manager" && data.manager?.fromDepartment ? "" : data[field]?._id || ""}
                      onChange={(ev) => write.mutate({ path: "/people", body: { [field]: ev.target.value } })}
                    >
                      <option value="">{field === "manager" ? `Department head${data.manager?.fromDepartment ? ` (${data.manager.name})` : ""}` : "None"}</option>
                      {staff
                        .filter((s) => s._id !== e._id)
                        .map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  ) : (
                    data[field]?.name || "—"
                  )}
                </Fact>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {canProbation && (
                <>
                  <button className={btnSmall} onClick={() => setProbation("extend")}>
                    Extend probation
                  </button>
                  <button className={btnSmall} onClick={() => setProbation("end")}>
                    End probation
                  </button>
                </>
              )}
              {access.hr && !e.isArchived && (
                <Link className={btnSmall} to={`/employees/${e._id}`}>
                  Employee profile and documents
                </Link>
              )}
              {access.self && (
                <Link className={btnSmall} to="/policies">
                  Policies and letters
                </Link>
              )}
            </div>
          </Card>

          <Checklist data={data} write={write} staff={staff} />
          <Reviews data={data} write={write} staff={staff} />
          <Goals data={data} write={write} />

          {data.policies.length > 0 && (
            <Card title="Documents to read" subtitle={`${data.policies.filter((p) => p.done).length} of ${data.policies.length} done`}>
              <ul className="space-y-1 text-sm">
                {data.policies.map((p) => (
                  <li key={p._id} className="flex justify-between gap-3">
                    <span className="text-slate-600">{p.title}</span>
                    <span className={`text-xs font-semibold ${p.done ? "text-emerald-600" : "text-amber-600"}`}>
                      {p.done ? (p.requiresAck ? "Acknowledged" : "Read") : "Pending"}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {data.assets.length > 0 && (
            <Card title="Company assets with them" subtitle={exit ? "To be returned. Change who has them in Accounts › Assets" : undefined}>
              <ul className="space-y-1 text-sm text-slate-600">
                {data.assets.map((a) => (
                  <li key={a._id}>{a.name}</li>
                ))}
              </ul>
            </Card>
          )}

          {exit && (
            <Card
              title="Exit and clearance"
              actions={
                access.hr &&
                ["notice", "clearance"].includes(exit.status) && (
                  <Link className={btnSmall} to={`/hr/exits?open=${exit._id}`}>
                    Open exit checklist
                  </Link>
                )
              }
            >
              <p className="text-sm text-slate-600">
                Last working day {fmtDay(exit.lastWorkingDay)} · {exit.status}
                {exit.progress ? ` · checklist ${exit.progress.done}/${exit.progress.total}` : ""}
              </p>
              {data.handover && (
                <p className="text-xs mt-1 text-slate-500">
                  Still to hand over:{" "}
                  {Object.entries(data.handover)
                    .map(([type, n]) => `${n} ${HANDOVER_LABELS[type] || type}`)
                    .join(", ") || "nothing"}
                </p>
              )}
              <Handover data={data} write={write} />
            </Card>
          )}

          {data.settlement && <Settlement key={`${data.settlement.number}-${data.settlement.status}`} data={data} write={write} />}

          {data.timeline.length > 0 && (
            <Card title="Timeline">
              <ul className="space-y-1.5">
                {data.timeline.map((t, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="text-xs text-slate-400 w-24 shrink-0">{fmtDay(t.at)}</span>
                    <span className="text-slate-600">{t.label}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {probation === "extend" && <ExtendProbationModal employee={e} employeeId={e._id} onClose={closeProbation} />}
          {probation === "end" && <EndProbationModal employee={e} employeeId={e._id} onClose={closeProbation} />}
        </div>
      )}
    </WithStaff>
  );
};

const LifecyclePerson = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  return <PersonView id={id} onBack={() => navigate("/hr/lifecycle")} />;
};

export default LifecyclePerson;
