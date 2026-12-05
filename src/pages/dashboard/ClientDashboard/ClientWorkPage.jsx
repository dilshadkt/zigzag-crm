import React, { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiLayers,
  FiTool,
} from "react-icons/fi";
import { useGetPortalWork } from "../../../api/hooks";
import { CLIENT_PREVIEW_ENABLED } from "../../../constants/clientPreview";
import WorkPreviewThumb, {
  getWorkPreview,
} from "../../../components/shared/task/WorkPreviewThumb";

const monthKeyOf = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const shiftMonth = (key, delta) => {
  const [year, month] = key.split("-").map(Number);
  return monthKeyOf(new Date(year, month - 1 + delta, 1));
};

const monthLabel = (key) => {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
};

const shortDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

// Drive / Docs links are almost always private to the team, so a client who
// opens one lands on "Can't access item". Never link to them from the portal.
const isPrivateDriveLink = (href) => {
  try {
    const host = new URL(href).hostname;
    return host.includes("drive.google.com") || host.includes("docs.google.com");
  } catch {
    return false;
  }
};

const percent = (done, total) =>
  total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

const ExtraTag = () => (
  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
    Extra
  </span>
);

/* ------------------------------------------------------------------ tiles */

const DeliveredTile = ({ slot }) => {
  const preview = useMemo(() => {
    const found = getWorkPreview(slot.preview);
    // Without an image we host, a Drive-only piece shows as plainly "Delivered".
    if (CLIENT_PREVIEW_ENABLED && found && !found.custom && isPrivateDriveLink(found.href)) return null;
    return found;
  }, [slot.preview]);

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="relative">
        {preview ? (
          <WorkPreviewThumb preview={preview} className="aspect-[4/5] w-full" />
        ) : (
          <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600">
            <FiCheck className="h-5 w-5" />
            <span className="text-[11px] font-semibold">Delivered</span>
            {CLIENT_PREVIEW_ENABLED && (
              <span className="px-2 text-center text-[10px] text-emerald-500">Preview coming soon</span>
            )}
          </div>
        )}
        <span className="pointer-events-none absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
          <FiCheck className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold text-slate-800" title={slot.title}>
          {slot.title || "Delivered"}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-slate-400">
          {slot.deliveredAt ? <span>Delivered {shortDate(slot.deliveredAt)}</span> : null}
          {slot.isExtra && <ExtraTag />}
        </div>
      </div>
    </div>
  );
};

const BuildingTile = ({ slot }) => {
  const hasProgress = typeof slot.progress === "number";
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="relative flex aspect-[4/5] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/60 px-3 pb-4 sm:gap-3">
        <span className="flex h-8 w-8 animate-pulse items-center justify-center rounded-xl bg-blue-100 text-blue-500">
          <FiTool className="h-4 w-4" />
        </span>
        <div className="hidden w-full space-y-1.5 sm:block">
          <div className="mx-auto h-2 w-3/4 animate-pulse rounded-full bg-blue-100" />
          <div className="mx-auto h-2 w-1/2 animate-pulse rounded-full bg-blue-100" />
        </div>
        <p className="text-[11px] font-semibold text-blue-600">Being built</p>
        {hasProgress && (
          <div className="absolute inset-x-3 bottom-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full rounded-full bg-blue-500 transition-all"
                style={{ width: `${Math.max(6, slot.progress)}%` }}
              />
            </div>
          </div>
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold text-slate-700" title={slot.title}>
          {slot.title || "In progress"}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-slate-400">
          {hasProgress && <span>{slot.progress}% done</span>}
          {slot.dueDate && (
            <span className="inline-flex items-center gap-1">
              <FiClock className="h-3 w-3" />
              Due {shortDate(slot.dueDate)}
            </span>
          )}
          {slot.isExtra && <ExtraTag />}
        </div>
      </div>
    </div>
  );
};

const NotStartedTile = ({ number }) => (
  <div className="flex min-w-0 flex-col gap-1.5">
    <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-300">
      <span className="text-xl font-bold">{number}</span>
    </div>
    <p className="text-[11px] font-medium text-slate-400">Not started yet</p>
  </div>
);

/* ---------------------------------------------------------------- sections */

const ItemSection = ({ item }) => {
  const progress = percent(Math.min(item.delivered, item.total), item.total);
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold leading-snug text-[#0A1629]">
            {item.name}
          </h3>
          <p className="mt-0.5 text-[11px] leading-snug text-gray-500">
            {item.delivered} delivered
            {item.building > 0 ? ` · ${item.building} being built` : ""}
            {item.notStarted > 0 ? ` · ${item.notStarted} not started` : ""}
            {item.extra > 0 ? ` · ${item.extra} extra` : ""}
          </p>
        </div>
        <p className="shrink-0 text-xs font-bold tabular-nums text-slate-900">
          {Math.min(item.delivered, item.total)}/{item.total}
        </p>
      </div>
      {item.total > 0 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all ${
              progress >= 100 ? "bg-emerald-500" : "bg-blue-500"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-8">
        {item.slots.map((slot, index) => {
          if (slot.stage === "delivered") return <DeliveredTile key={slot.id} slot={slot} />;
          if (slot.stage === "building") return <BuildingTile key={slot.id} slot={slot} />;
          return <NotStartedTile key={slot.id} number={index + 1} />;
        })}
      </div>
    </section>
  );
};

const LoadingState = () => (
  <div className="space-y-3">
    {[0, 1].map((key) => (
      <div key={key} className="animate-pulse rounded-2xl border border-slate-100 bg-white p-3 sm:p-4">
        <div className="h-4 w-40 rounded bg-slate-100" />
        <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {[0, 1, 2, 3].map((tile) => (
            <div key={tile} className="aspect-[4/5] rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>
    ))}
  </div>
);

/* -------------------------------------------------------------------- page */

const ClientWorkPage = () => {
  const { projectId } = useOutletContext() || {};
  const [month, setMonth] = useState(() => monthKeyOf(new Date()));
  const { data, isLoading, isFetching, isError, error } = useGetPortalWork(month, projectId);

  const forbidden = error?.response?.status === 403;

  return (
    <div className="h-full overflow-y-auto p-3 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
      <div className="flex flex-col gap-3">
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[17px] font-bold text-gray-800">Work</h1>
            <p className="truncate text-xs text-gray-500">
              Delivered and being built for you
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 rounded-xl bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setMonth((current) => shiftMonth(current, -1))}
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white hover:text-slate-800"
              aria-label="Previous month"
            >
              <FiChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[104px] text-center text-xs font-semibold text-slate-800">
              {monthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((current) => shiftMonth(current, 1))}
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white hover:text-slate-800"
              aria-label="Next month"
            >
              <FiChevronRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        {isLoading ? (
          <LoadingState />
        ) : isError ? (
          <div className="rounded-2xl border border-slate-100 bg-white px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-800">
              {forbidden
                ? "Work progress is not enabled for this login."
                : "Could not load your work progress."}
            </p>
            {!forbidden && (
              <p className="mt-1 text-sm text-slate-500">Please refresh the page and try again.</p>
            )}
          </div>
        ) : !data?.items?.length ? (
          <div className="rounded-2xl border border-slate-100 bg-white px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
              <FiLayers className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-800">
              No monthly package set for {monthLabel(month)}.
            </p>
            <p className="mt-1 text-sm text-slate-500">Try another month.</p>
          </div>
        ) : (
          <div
            className={`flex flex-col gap-3 transition-opacity ${isFetching ? "opacity-70" : ""}`}
          >
            {data.items.map((item) => (
              <ItemSection key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientWorkPage;
