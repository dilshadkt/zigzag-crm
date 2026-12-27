import React, { useMemo, useState } from "react";
import { FiArchive, FiArrowLeft, FiBell, FiDownload, FiEdit2, FiLock, FiRotateCcw, FiSearch, FiSend, FiTrash2 } from "react-icons/fi";
import { ConfirmModal, Drawer, ErrorState, SegmentedTabs, Spinner, Table, btnDanger, btnGhost, btnPrimary, btnSmall, inputCls } from "../../accounts/components/ui";
import { downloadCsv } from "../../accounts/utils/format";
import { useHr } from "../context";
import { useAuth } from "../../../hooks/useAuth";
import { useArchivePolicy, useDeletePolicy, usePolicy, usePolicyVersion, usePublishPolicy, useRemindPolicy, useRestorePolicy } from "../hooks/useHr";
import { POLICY_STATUS, audienceText, fmtDateTime, fmtDay } from "../utils";
import PolicyContent from "../policies/PolicyContent";
import PolicyEditDrawer from "./PolicyEditDrawer";

const StatusPill = ({ person }) => {
  const s = POLICY_STATUS[person.status] || POLICY_STATUS.pending;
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

const When = ({ at, extra }) =>
  at ? (
    <span className="text-xs text-slate-600 whitespace-nowrap">
      {fmtDateTime(at)}
      {extra && <span className="block text-[10px] text-slate-400">{extra}</span>}
    </span>
  ) : (
    <span className="text-xs text-slate-300">—</span>
  );

/** An earlier version: its wording and file as they were, and who acknowledged it. */
const VersionView = ({ policyId, version, onBack }) => {
  const { data, isLoading, isError, error, refetch } = usePolicyVersion({ id: policyId, version });
  const v = data?.version;
  return (
    <div className="space-y-3" data-testid="policy-version-view">
      <button className={btnSmall} onClick={onBack}>
        <FiArrowLeft /> All versions
      </button>
      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : v ? (
        <>
          <div>
            <p className="text-sm font-bold text-slate-800">
              Version {v.version}: {v.title}
            </p>
            <p className="text-[11px] text-slate-400">
              Sent {fmtDateTime(v.versionAt)} · replaced {fmtDateTime(v.replacedAt)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-100 p-3">
            <p className="mb-1.5 text-xs font-semibold text-slate-600">Acknowledged this version ({v.acknowledgements.length})</p>
            {v.acknowledgements.length ? (
              <ul className="space-y-1 text-xs text-slate-600">
                {v.acknowledgements.map((a, i) => (
                  <li key={i}>
                    <span className="font-semibold text-slate-800">{a.name}</span> · {fmtDateTime(a.at)}
                    {a.comment && <span className="block text-[11px] text-slate-500">Reply: {a.comment}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">Nobody</p>
            )}
          </div>
          <PolicyContent body={v.body} file={v.file} fileUrl={`/policies/${policyId}/versions/${v.version}/file`} version={v.version} />
        </>
      ) : null}
    </div>
  );
};

/**
 * One HR document: everyone it was sent to (sent, viewed, acknowledged, with
 * date, time and version), reminders, the document, and earlier versions.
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
  const [openVersion, setOpenVersion] = useState(null);

  const doc = data?.document;
  const people = useMemo(() => data?.people || [], [data]);
  const versions = data?.versions || [];
  const isDraft = doc?.status === "draft";
  const prog = doc?.progress;
  const ack = doc?.requiresAck !== false;
  const doneLabel = ack ? "Acknowledged" : "Viewed";

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return people.filter((person) => {
      if (filter === "done" && person.todo) return false;
      if (filter === "todo" && !person.todo) return false;
      if (filter === "unopened" && person.viewedAt) return false;
      if (filter === "overdue" && !person.overdue) return false;
      if (!q) return true;
      return [person.name, person.email, person.position, person.department].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [people, filter, search]);

  const notYet = people.filter((person) => person.todo);
  // A reminder never goes to the person sending it
  const toRemind = notYet.filter((person) => String(person._id) !== myId);

  const exportCsv = () => {
    downloadCsv(`${doc.title.replace(/[^\w-]+/g, "_")}_v${doc.version}.csv`, [
      ["Name", "Email", "Position", "Department", "Version", "Status", "Sent", "Viewed", "Acknowledged", "Overdue", "Last reminder", "Earlier version acknowledged", "Reply"],
      ...people.map((person) => [
        person.name,
        person.email,
        person.position,
        person.department,
        person.version,
        POLICY_STATUS[person.status]?.label || person.status,
        person.sentAt ? fmtDateTime(person.sentAt) : "",
        person.viewedAt ? fmtDateTime(person.viewedAt) : "",
        person.acknowledgedAt ? fmtDateTime(person.acknowledgedAt) : "",
        person.overdue ? "Yes" : "",
        person.lastReminderAt ? fmtDateTime(person.lastReminderAt) : "",
        person.olderVersion ? `v${person.olderVersion} on ${fmtDateTime(person.olderVersionAt)}` : "",
        person.comment,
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
          title: "Publish and send?",
          message: doc.confidential
            ? `Only ${audienceText(doc.audience, { max: 5 })} will see it. The notification doesn't show the title.`
            : `Everyone it is meant for gets a notification and sees "${doc.title}" in Policies${ack ? ", with an Acknowledge button" : ""}.`,
          confirmLabel: "Publish",
        },
        remind: {
          title: "Send a reminder?",
          message: `${toRemind.length} ${toRemind.length === 1 ? "person hasn't" : "people haven't"} ${ack ? "acknowledged" : "opened"} it yet. They get a notification.`,
          confirmLabel: "Send reminder",
        },
        archive: {
          title: "Archive this document?",
          message: "Staff will no longer see it. Everything recorded is kept, and you can restore it later.",
          confirmLabel: "Archive",
        },
        delete: {
          title: "Delete this document?",
          message: isDraft
            ? "The draft and its file are deleted."
            : "The document, all its versions and files, and the record of who acknowledged it are deleted for good. Archive it instead to keep the record.",
          confirmLabel: "Delete",
          danger: true,
        },
      }
    : {};

  const busy = publish.isPending || remind.isPending || archive.isPending || remove.isPending;

  const tabs = [
    { value: "people", label: "Staff", count: people.length },
    { value: "document", label: "Document" },
    ...(versions.length > 1 ? [{ value: "versions", label: "Versions", count: versions.length }] : []),
  ];

  return (
    <>
      <Drawer
        isOpen={Boolean(policyId)}
        onClose={onClose}
        width="max-w-5xl"
        title={doc?.title || "Document"}
        subtitle={
          doc
            ? [
                doc.kindLabel,
                isDraft ? "Draft: not sent yet" : doc.status === "archived" ? `Archived ${fmtDay(doc.archivedAt)}` : `Sent ${fmtDateTime(doc.versionAt)}`,
                `Version ${doc.version}`,
                ack ? "Acknowledgement needed" : "Just for reading",
                doc.dueDate ? `${ack ? "Acknowledge" : "Read"} by ${fmtDay(doc.dueDate)}` : "",
                doc.autoRemindDays ? `Auto-remind every ${doc.autoRemindDays === 1 ? "day" : doc.autoRemindDays === 7 ? "week" : `${doc.autoRemindDays} days`}` : "",
                doc.confidential ? `Confidential · ${audienceText(doc.audience, { max: 5 })}` : audienceText(doc.audience),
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
            {doc.confidential && (
              <p className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600" data-testid="policy-confidential-badge">
                <FiLock /> Confidential: only the people it is sent to can open it
              </p>
            )}
            {prog && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2" data-testid="policy-stats">
                <Stat label="Sent to" value={prog.total} />
                <Stat label="Viewed" value={prog.viewed} tone="text-[#3F8CFF]" />
                {ack && <Stat label="Acknowledged" value={prog.acknowledged} tone="text-emerald-600" />}
                <Stat label="Pending" value={prog.total - prog.done} tone={prog.total - prog.done ? "text-amber-600" : "text-slate-800"} />
                <Stat label="Overdue" value={prog.overdue} tone={prog.overdue ? "text-red-600" : "text-slate-800"} />
              </div>
            )}
            {prog && prog.total > 0 && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-emerald-500" style={{ width: `${Math.round((prog.done / prog.total) * 100)}%` }} />
              </div>
            )}
            {isDraft && (
              <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">
                This is a draft. Nobody has been sent it yet. {people.length} {people.length === 1 ? "person" : "people"} will get it when you publish it.
              </p>
            )}
            {doc.lastRemindedAt && doc.status === "published" && <p className="text-[11px] text-slate-400">Last reminder sent {fmtDateTime(doc.lastRemindedAt)}</p>}

            <SegmentedTabs
              value={tab}
              onChange={(t) => {
                setTab(t);
                setOpenVersion(null);
              }}
              tabs={tabs}
            />

            {tab === "people" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {!isDraft && (
                    <SegmentedTabs
                      value={filter}
                      onChange={setFilter}
                      tabs={[
                        { value: "all", label: "All", count: people.length },
                        { value: "done", label: doneLabel, count: prog?.done ?? 0 },
                        { value: "todo", label: "Pending", count: notYet.length },
                        ...(ack ? [{ value: "unopened", label: "Not opened", count: people.filter((x) => !x.viewedAt).length }] : []),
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
                    empty={<p className="p-6 text-center text-sm text-slate-400">{people.length ? "Nobody matches" : "Nobody gets it: check who it is for"}</p>}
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
                                  {person.olderVersion && (
                                    <p className="mt-0.5 text-[10px] text-slate-400">
                                      Acknowledged v{person.olderVersion} on {fmtDay(person.olderVersionAt)}
                                    </p>
                                  )}
                                  {person.comment && (
                                    <p className="mt-1 max-w-xs whitespace-pre-wrap rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-600" data-testid="policy-reply">
                                      <span className="font-semibold">Their reply: </span>
                                      {person.comment}
                                    </p>
                                  )}
                                </div>
                              ),
                            },
                            {
                              key: "sent",
                              title: "Sent",
                              render: (person) => (
                                <When at={person.sentAt} extra={person.lastReminderAt ? `Reminded ${fmtDateTime(person.lastReminderAt)}` : ""} />
                              ),
                            },
                            { key: "viewed", title: "Viewed", render: (person) => <When at={person.viewedAt} /> },
                            ...(ack
                              ? [
                                  {
                                    key: "ack",
                                    title: "Acknowledged",
                                    render: (person) => <When at={person.acknowledgedAt} extra={person.acknowledgedAt ? `Version ${person.version}` : ""} />,
                                  },
                                ]
                              : []),
                          ]),
                    ]}
                  />
                </div>
              </div>
            )}

            {tab === "document" && <PolicyContent body={doc.body} file={doc.file} fileUrl={`/policies/${doc._id}/file`} version={doc.version} />}

            {tab === "versions" &&
              (openVersion ? (
                <VersionView policyId={doc._id} version={openVersion} onBack={() => setOpenVersion(null)} />
              ) : (
                <div className="rounded-2xl border border-slate-100 bg-white" data-testid="policy-versions">
                  <Table
                    dense
                    rows={versions.map((v) => ({ ...v, _id: v.version }))}
                    columns={[
                      {
                        key: "version",
                        title: "Version",
                        render: (v) => (
                          <div>
                            <p className="font-semibold text-slate-800">
                              v{v.version} {v.current && <span className="ml-1 rounded bg-emerald-50 px-1.5 py-px text-[10px] font-bold text-emerald-700">Current</span>}
                            </p>
                            <p className="text-[11px] text-slate-400">{v.title}</p>
                          </div>
                        ),
                      },
                      { key: "sent", title: "Sent", render: (v) => <When at={v.versionAt} /> },
                      { key: "replaced", title: "Replaced", render: (v) => <When at={v.replacedAt} /> },
                      { key: "viewed", title: "Viewed", render: (v) => <span className="text-xs text-slate-600">{v.viewed}</span> },
                      ...(ack ? [{ key: "ack", title: "Acknowledged", render: (v) => <span className="text-xs text-slate-600">{v.acknowledged}</span> }] : []),
                      {
                        key: "open",
                        title: "",
                        render: (v) =>
                          v.current ? (
                            <button className={btnSmall} onClick={() => setTab("document")}>
                              Open
                            </button>
                          ) : (
                            <button className={btnSmall} onClick={() => setOpenVersion(v.version)} data-testid={`policy-version-${v.version}`}>
                              Open
                            </button>
                          ),
                      },
                    ]}
                  />
                </div>
              ))}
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
