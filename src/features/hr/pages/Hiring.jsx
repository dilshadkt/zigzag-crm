import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiColumns, FiFileText, FiList, FiPlus, FiSearch, FiUsers } from "react-icons/fi";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SegmentedTabs,
  Spinner,
  StatusBadge,
  Table,
  btnPrimary,
  inputCls,
  selectCls,
} from "../../accounts/components/ui";
import { useHr } from "../context";
import { useCandidates, useJobs } from "../hooks/useHr";
import CandidateDrawer from "../components/CandidateDrawer";
import StageMoveModal, { allowedMoves } from "../components/StageMoveModal";
import { BOARD_STAGES, DETAILS_STATUS, SOURCE_LABELS, STAGE, fmtDay, sinceLabel } from "../utils";

const useDebounced = (value, ms = 300) => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
};

/** A compact "Move to…" select. Picking an option opens the confirm dialog. */
const MoveSelect = ({ candidate, onPick }) => {
  const options = allowedMoves(candidate);
  if (!options.length) return null;
  return (
    <select
      aria-label={`Move ${candidate.name}`}
      className="h-7 text-[11px] font-semibold rounded-lg border border-slate-200 bg-white text-slate-600 px-1.5 cursor-pointer"
      value=""
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        e.stopPropagation();
        if (e.target.value) onPick(candidate, e.target.value);
      }}
    >
      <option value="">Move to…</option>
      {options.map((s) => (
        <option key={s} value={s}>
          {STAGE[s].label}
        </option>
      ))}
    </select>
  );
};

const CandidateCard = ({ c, canMove, onOpen, onMove }) => (
  <div
    role="button"
    tabIndex={0}
    onClick={() => onOpen(c)}
    onKeyDown={(e) => e.key === "Enter" && onOpen(c)}
    className="bg-white rounded-xl border border-slate-100 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-[#3F8CFF]/40 cursor-pointer"
    data-testid="hr-candidate-card"
  >
    <div className="flex items-start justify-between gap-2">
      <p className="text-sm font-semibold text-slate-800 truncate">{c.name}</p>
      {c.hasResume && <FiFileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" title="Resume uploaded" />}
    </div>
    <p className="text-[11px] text-slate-500 truncate mt-0.5">{c.job?.title || "—"}</p>
    <div className="flex flex-wrap items-center gap-1 mt-2">
      {c.detailsStatus !== "not_sent" && <StatusBadge status={c.detailsStatus} map={DETAILS_STATUS} />}
      {c.stage === "hired" && c.convertedTo && (
        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-600 text-white">Staff</span>
      )}
    </div>
    <div className="flex items-center justify-between gap-2 mt-2">
      <span className="text-[11px] text-slate-400">{sinceLabel(c.stageChangedAt) === "today" ? "Moved here today" : `${sinceLabel(c.stageChangedAt)} in this stage`}</span>
      {canMove && <MoveSelect candidate={c} onPick={onMove} />}
    </div>
  </div>
);

const Hiring = () => {
  const { permissions: p } = useHr();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const job = params.get("job") || "";
  const view = params.get("view") || "board";
  const [source, setSource] = useState("");
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText);
  const [showClosed, setShowClosed] = useState(false);
  const [stage, setStage] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState(null);

  useEffect(() => setPage(1), [job, source, search, stage, view]);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const { data: jobsData } = useJobs({ status: "all" });
  const query = useMemo(
    () =>
      view === "board"
        ? { view: "board", job, source, search, closed: showClosed ? "1" : "" }
        : { job, source, search, stage, page },
    [view, job, source, search, showClosed, stage, page]
  );
  const { data, isLoading, isError, error, refetch, isFetching } = useCandidates(query);
  const candidates = data?.candidates || [];
  const counts = data?.counts || {};

  const columns = showClosed ? [...BOARD_STAGES, "rejected", "withdrawn"] : BOARD_STAGES;
  const grouped = useMemo(() => {
    const g = Object.fromEntries(columns.map((s) => [s, []]));
    candidates.forEach((c) => g[c.stage]?.push(c));
    return g;
  }, [candidates, columns]);

  const open = (c) => navigate(`/hr/candidates/${c._id}`);
  const onMove = (candidate, to) => setMoving({ candidate, stage: to });

  const jobs = jobsData?.jobs || [];

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Hiring"
        subtitle="Every candidate and where they are in hiring."
        actions={
          p.manageCandidates && (
            <button className={btnPrimary} onClick={() => setAdding(true)}>
              <FiPlus /> Add candidate
            </button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <select className={`${selectCls} !w-auto min-w-[180px]`} value={job} onChange={(e) => setParam("job", e.target.value)} aria-label="Job">
          <option value="">All jobs</option>
          {jobs.map((j) => (
            <option key={j._id} value={j._id}>
              {j.title}
              {j.status !== "open" ? ` (${j.status.replace("_", " ")})` : ""}
            </option>
          ))}
        </select>
        <select className={`${selectCls} !w-auto`} value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source">
          <option value="">Any source</option>
          {Object.entries(SOURCE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input className={`${inputCls} pl-9`} placeholder="Name, phone, email, skill" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        </div>
        {view === "board" && (
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
            <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
            Show rejected / withdrawn
          </label>
        )}
        <div className="ml-auto">
          <SegmentedTabs
            value={view}
            onChange={(v) => setParam("view", v === "board" ? "" : v)}
            tabs={[
              { value: "board", label: <span className="inline-flex items-center gap-1"><FiColumns /> Board</span> },
              { value: "list", label: <span className="inline-flex items-center gap-1"><FiList /> List</span> },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : view === "board" ? (
        candidates.length === 0 && !search && !source ? (
          <EmptyState
            icon={FiUsers}
            title="No candidates yet"
            text={jobs.length ? "Add a candidate to start hiring." : "Add a job opening first, then add candidates to it."}
            action={
              p.manageCandidates &&
              (jobs.length ? (
                <button className={btnPrimary} onClick={() => setAdding(true)}>
                  <FiPlus /> Add candidate
                </button>
              ) : (
                <button className={btnPrimary} onClick={() => navigate("/hr/jobs")}>
                  Go to Jobs
                </button>
              ))
            }
          />
        ) : (
          <div className={`flex gap-3 overflow-x-auto pb-2 flex-1 min-h-0 ${isFetching ? "opacity-70" : ""}`}>
            {columns.map((s) => (
              <div key={s} className="w-64 shrink-0 flex flex-col bg-slate-50/80 rounded-2xl" data-testid={`hr-column-${s}`}>
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <span className={`w-2 h-2 rounded-full ${STAGE[s].dot}`} />
                    {STAGE[s].label}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">{counts[s] ?? grouped[s].length}</span>
                </div>
                <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-2">
                  {grouped[s].map((c) => (
                    <CandidateCard key={c._id} c={c} canMove={p.manageCandidates} onOpen={open} onMove={onMove} />
                  ))}
                  {!grouped[s].length && <p className="text-[11px] text-slate-400 text-center py-4">Nobody here</p>}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="bg-white border border-slate-100 rounded-2xl">
          <div className="p-3 border-b border-slate-50">
            <SegmentedTabs
              value={stage}
              onChange={setStage}
              tabs={[
                { value: "", label: "All", count: Object.values(counts).reduce((a, b) => a + b, 0) },
                ...Object.keys(STAGE).map((s) => ({ value: s, label: STAGE[s].label, count: counts[s] || 0 })),
              ]}
            />
          </div>
          <Table
            rows={candidates}
            onRowClick={open}
            empty={<EmptyState icon={FiUsers} title="No candidates match" />}
            columns={[
              { key: "name", title: "Name", render: (c) => <span className="font-semibold text-slate-800">{c.name}</span> },
              { key: "job", title: "Job", render: (c) => c.job?.title || "—" },
              { key: "stage", title: "Stage", render: (c) => <StatusBadge status={c.stage} map={STAGE} /> },
              { key: "contact", title: "Contact", render: (c) => <span className="text-xs text-slate-500">{c.phone || c.email}</span> },
              { key: "source", title: "Source", render: (c) => SOURCE_LABELS[c.source] || c.source },
              { key: "exp", title: "Exp.", align: "right", render: (c) => (c.experienceYears ?? "—") },
              { key: "added", title: "Added", render: (c) => fmtDay(c.createdAt) },
              {
                key: "move",
                title: "",
                render: (c) => (p.manageCandidates ? <MoveSelect candidate={c} onPick={onMove} /> : null),
              },
            ]}
          />
          {data?.pages > 1 && (
            <div className="p-3 border-t border-slate-50">
              <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
            </div>
          )}
        </div>
      )}

      {data?.capped && <p className="text-[11px] text-amber-600 mt-2">Showing the latest 500. Choose a job to see the rest.</p>}

      <CandidateDrawer isOpen={adding} onClose={() => setAdding(false)} defaultJob={job} onCreated={(id) => navigate(`/hr/candidates/${id}`)} />
      <StageMoveModal candidate={moving?.candidate} stage={moving?.stage} onClose={() => setMoving(null)} />
    </div>
  );
};

export default Hiring;
