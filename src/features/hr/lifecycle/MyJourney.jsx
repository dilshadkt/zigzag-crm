import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import { Card, ErrorState, Spinner, StatusBadge } from "../../accounts/components/ui";
import { fmtDay } from "../utils";
import { PersonView } from "./LifecyclePerson";
import { REVIEW_TYPE_LABELS, SETTLEMENT_LABELS, STAGE_MAP, useMyTeam } from "./shared";

/** Own onboarding and reviews; reporting managers also see their team. */
const MyJourney = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useMyTeam();

  const wrap = (children) => <section className="rounded-2xl bg-[#FAFCFE] h-full overflow-y-auto p-4 md:p-6">{children}</section>;
  if (id) return wrap(<PersonView id={id} onBack={() => navigate("/my-journey")} />);
  if (isLoading) return wrap(<Spinner />);
  if (isError) return wrap(<ErrorState error={error} onRetry={refetch} />);

  const { team, settlements, userId } = data;
  const row = (key, title, detail, badge, to) => (
    <li key={key}>
      <button type="button" className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2 text-left hover:bg-slate-50" onClick={() => navigate(to)}>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-slate-700">{title}</span>
          <span className="block text-[11px] text-slate-400">{detail}</span>
        </span>
        {badge}
      </button>
    </li>
  );

  return wrap(
    <div className="space-y-4">
      {settlements.length > 0 && (
        <Card title="Final settlements waiting for you">
          <ul className="space-y-1.5">
            {settlements.map((s) => row(s.number, s.employee?.name, `${s.number} · ${SETTLEMENT_LABELS[s.status]}`, null, `/my-journey/${s.employee?._id}`))}
          </ul>
        </Card>
      )}
      {team.length > 0 && (
        <Card title="My team">
          <ul className="space-y-1.5">
            {team.map((r) =>
              row(
                r._id,
                r.name,
                [
                  r.position,
                  r.review ? `${REVIEW_TYPE_LABELS[r.review.type]} ${fmtDay(r.review.date)}${r.review.overdue ? " (overdue)" : ""}` : "",
                  r.outstanding.total ? `${r.outstanding.total} open` : "",
                ]
                  .filter(Boolean)
                  .join(" · "),
                <StatusBadge status={r.stage} map={STAGE_MAP} />,
                `/my-journey/${r._id}`,
              ),
            )}
          </ul>
        </Card>
      )}
      {/* The company admin has no employee record of their own */}
      {user?.role === "employee" ? <PersonView id={userId} /> : !team.length && !settlements.length && <p className="text-sm text-slate-500">Staff lifecycles are under HR › Employee Lifecycle.</p>}
    </div>,
  );
};

export default MyJourney;
