import React, { useMemo, useState } from "react";
import { FiArchive, FiBell, FiCheckCircle, FiDownload, FiEdit2, FiEye, FiRotateCcw, FiSearch, FiSend, FiTrash2 } from "react-icons/fi";
import { ConfirmModal, Drawer, ErrorState, SegmentedTabs, Spinner, Table, btnDanger, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { downloadCsv } from "../../accounts/utils/format";
import { useHr } from "../context";
import { useAuth } from "../../../hooks/useAuth";
import { useArchivePolicy, useDeletePolicy, usePolicy, usePublishPolicy, useRemindPolicy, useRestorePolicy } from "../hooks/useHr";
import { fmtDateTime, fmtDay } from "../utils";
import PolicyContent from "../policies/PolicyContent";
import PolicyEditDrawer from "./PolicyEditDrawer";

const ACK_STATUS = {
  acknowledged: { label: "Acknowledged", cls: "bg-emerald-50 text-emerald-700" },
  opened: { label: "Opened, not acknowledged", cls: "bg-amber-50 text-amber-700" },
  pending: { label: "Not opened", cls: "bg-slate-100 text-slate-600" },
};

const StatusPill = ({ person }) => {
  const s = ACK_STATUS[person.status] || ACK_STATUS.pending;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${s.cls}`}>{s.label}</span>
      {person.overdue && <span className="inline-flex rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600">Overdue</span>}
    </span>
  );
};

const Stat = ({ label, value, tone }) => (
  <div className="rounded-xl border border-slate-100 bg-white px-3 py-2">
    <p className="text-[11px] text-slate-500">{label}</p>
    <p className={`text-lg font-bold ${tone || "text-slate-800"}`}>{value}</p>
  </div>
);

/**
 * One policy / notice for HR: who has acknowledged it and who hasn't, a
 * reminder for the rest, and the document itself.
 */
const PolicyDrawer = ({ policyId, onClose }) => {
  const { permissions: p } = useHr();
  const { user } = useAuth();
  const myId = String(user?._id || user?.id || "");
  const canManage = p.managePolicies;
  const { data, isLoading, isError, error, refetch } = usePolicy(policyId);
  const publish = usePublishPolicy();
  const remind = useRemindPolicy();
  const archive = useArchivePolicy();
  const restore = useRestorePolicy();
  const remove = useDeletePolicy();
  const [tab, setTab] = useState("people");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const doc = data?.document;
  const people = useMemo(() => data?.people || [], [data]);
  const isDraft = doc?.status === "draft";
  const prog = doc?.progress;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return people.filter((person) => {
      if (filter === "acknowledged" && person.status !== "acknowledged") return false;
      if (filter === "not" && person.status === "acknowledged") return false;
      if (filter === "overdue" && !person.overdue) return false;
      if (!q) return true;
      return [person.name, person.email, person.position, person.department].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [people, filter, search]);

  const notYet = people.filter((person) => person.status !== "acknowledged");
  // A reminder never goes to the person sending it
  const toRemind = notYet.filter((person) => String(person._id) !== myId);

  const exportCsv = () => {
    downloadCsv(`${doc.title.replace(/[^\w-]+/g, "_")}_acknowledgements.csv`, [
      ["Name", "Email", "Position", "Department", "Status", "Date", "Overdue"],
      ...people.map((person) => [
        person.name,
        person.email,
        person.position,
        person.department,
        ACK_STATUS[person.status]?.label || person.status,
        person.at ? fmtDateTime(person.at) : "",
        person.overdue ? "Yes" : "",
      ]),
    ]);
  };

  const runConfirm = () => {
    const { action } = confirm;
    const done = { onSuccess: () => setConfirm(null) };
    if (action === "publish") publish.mutate(doc._id, done);
    if (action === "remind") remind.mutate({ id: doc._id }, done);
    if (action === "archive") archive.mutate(doc._id, done);
    if (action === "delete")
      remove.mutate(doc._id, {
        onSuccess: () => {
          setConfirm(null);
          onClose();
        },
      });
  };

  const CONFIRMS = doc
    ? {
        publish: {
          title: "Publish and send to staff?",
          message: `Everyone it is meant for gets a notification and sees "${doc.title}" in Policies, with an Acknowledge button.`,
          confirmLabel: "Publish",
        },
        remind: {
          title: "Send a reminder?",
          message: `${toRemind.length} ${toRemind.length === 1 ? "person hasn't" : "people haven't"} acknowledged it yet. They get a notification.`,
          confirmLabel: "Send reminder",
        },
        archive: {
          title: "Archive this document?",
          message: "Staff will no longer see it. Who acknowledged it is kept, and you can restore it later.",
          confirmLabel: "Archive",
        },
        delete: {
          title: "Delete this document?",
          message: isDraft ? "The draft and its file are deleted." : "The document, its file and the record of who acknowledged it are deleted for good. Archive it instead to keep the record.",
          confirmLabel: "Delete",
          danger: true,
        },
      }
    : {};

  const busy = publish.isPending || remind.isPending || archive.isPending || remove.isPending;

  return (
    <>
      <Drawer
        isOpen={Boolean(policyId)}
        onClose={onClose}
        width="max-w-4xl"
        title={doc?.title || "Document"}
        subtitle={
          doc
            ? [
                doc.kindLabel,
                isDraft ? "Draft: not sent yet" : doc.status === "archived" ? `Archived ${fmtDay(doc.archivedAt)}` : `Published ${fmtDay(doc.versionAt)}`,
                doc.version > 1 ? `Version ${doc.version}` : "",
                doc.dueDate ? `Acknowledge by ${fmtDay(doc.dueDate)}` : "",
                doc.audience?.all ? "All staff" : (doc.audience?.departments || []).map((d) => d.name).join(", "),
              ]
                .filter(Boolean)
                .join(" · ")
            : ""
        }
        footer={
          doc &&
          canManage && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button className={btnDanger} onClick={() => setConfirm({ action: "delete" })} disabled={busy}>
                  <FiTrash2 /> Delete
                </button>
                {doc.status === "published" && (
                  <button className={btnGhost} onClick={() => setConfirm({ action: "archive" })} disabled={busy}>
                    <FiArchive /> Archive
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                {doc.status !== "archived" && (
                  <button className={btnGhost} onClick={() => setEditing(true)} data-testid="policy-edit">
                    <FiEdit2 /> Edit
                  </button>
                )}
                {isDraft && (
                  <button className={btnPrimary} onClick={() => setConfirm({ action: "publish" })} disabled={busy || (!doc.hasBody && !doc.file)} data-testid="policy-publish">
                    <FiSend /> Publish
                  </button>
                )}
                {doc.status === "published" && (
                  <button className={btnPrimary} onClick={() => setConfirm({ action: "remind" })} disabled={busy || !toRemind.length} data-testid="policy-remind">
                    <FiBell /> Remind {toRemind.length ? `(${toRemind.length})` : ""}
                  </button>
                )}
                {doc.status === "archived" && (
                  <button className={btnPrimary} onClick={() => restore.mutate(doc._id)} disabled={restore.isPending}>
                    <FiRotateCcw /> Restore
                  </button>
                )}
              </div>
            </div>
          )
        }
      >
        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : doc ? (
          <div className="space-y-4">
            {prog && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Stat label="Asked" value={prog.total} />
                <Stat label="Acknowledged" value={prog.acknowledged} tone="text-emerald-600" />
                <Stat label="Not yet" value={prog.total - prog.acknowledged} tone={prog.total - prog.acknowledged ? "text-amber-600" : "text-slate-800"} />
                <Stat label="Overdue" value={prog.overdue} tone={prog.overdue ? "text-red-600" : "text-slate-800"} />
              </div>
            )}
            {prog && prog.total > 0 && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-emerald-500" style={{ width: `${Math.round((prog.acknowledged / prog.total) * 100)}%` }} />
              </div>
            )}
            {isDraft && (
              <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">
                This is a draft. Nobody has been asked yet. {people.length} {people.length === 1 ? "person" : "people"} will be asked when you publish it.
              </p>
            )}
            {doc.lastRemindedAt && doc.status === "published" && <p className="text-[11px] text-slate-400">Last reminder sent {fmtDateTime(doc.lastRemindedAt)}</p>}

            <SegmentedTabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "people", label: "Staff", count: people.length },
                { value: "document", label: "Document" },
              ]}
            />

            {tab === "people" ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {!isDraft && (
                    <SegmentedTabs
                      value={filter}
                      onChange={setFilter}
                      tabs={[
                        { value: "all", label: "All", count: people.length },
                        { value: "acknowledged", label: "Acknowledged", count: prog?.acknowledged ?? 0 },
                        { value: "not", label: "Not yet", count: notYet.length },
                        ...(doc.dueDate ? [{ value: "overdue", label: "Overdue", count: prog?.overdue ?? 0 }] : []),
                      ]}
                    />
                  )}
                  <div className="relative flex-1 min-w-[160px]">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input className={`${inputCls} !pl-9 !py-1.5`} placeholder="Search name, department…" value={search} onChange={(e) => setSearch(e.target.value)} />
                  </div>
                  {!isDraft && (
                    <button className={btnSmall} onClick={exportCsv} disabled={!people.length}>
                      <FiDownload /> CSV
                    </button>
                  )}
                </div>
                <div className="rounded-2xl border border-slate-100 bg-white" data-testid="policy-people">
                  <Table
                    dense
                    rows={shown}
                    empty={<p className="p-6 text-center text-sm text-slate-400">{people.length ? "Nobody matches" : "Nobody is asked: check who it is for"}</p>}
                    columns={[
                      {
                        key: "name",
                        title: "Employee",
                        render: (person) => (
                          <div>
                            <p className="font-semibold text-slate-800">{person.name}</p>
                            <p className="text-[11px] text-slate-400">{[person.position, person.department].filter(Boolean).join(" · ")}</p>
                          </div>
                        ),
                      },
                      ...(isDraft
                        ? []
                        : [
                            {
                              key: "status",
                              title: "Status",
                              render: (person) => (
                                <div>
                                  <StatusPill person={person} />
                                  {person.olderVersionAt && (
                                    <p className="mt-0.5 text-[10px] text-slate-400">Acknowledged an earlier version {fmtDay(person.olderVersionAt)}</p>
                                  )}
                                </div>
                              ),
                            },
                            {
                              key: "at",
                              title: "When",
                              render: (person) =>
                                person.at ? (
                                  <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                                    {person.status === "acknowledged" ? <FiCheckCircle className="text-emerald-500" /> : <FiEye className="text-amber-500" />}
                                    {fmtDateTime(person.at)}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-300">—</span>
                                ),
                            },
                          ]),
                    ]}
                  />
                </div>
              </div>
            ) : (
              <PolicyContent body={doc.body} file={doc.file} fileUrl={`/policies/${doc._id}/file`} version={doc.version} />
            )}
          </div>
        ) : null}
      </Drawer>

      {confirm && doc && (
        <ConfirmModal
          isOpen
          onClose={() => setConfirm(null)}
          onConfirm={runConfirm}
          busy={busy}
          title={CONFIRMS[confirm.action].title}
          message={CONFIRMS[confirm.action].message}
          confirmLabel={CONFIRMS[confirm.action].confirmLabel}
          danger={CONFIRMS[confirm.action].danger}
        />
      )}
      <PolicyEditDrawer isOpen={editing} onClose={() => setEditing(false)} policy={doc} />
    </>
  );
};

export default PolicyDrawer;
