import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FiUserPlus, FiUserX } from "react-icons/fi";
import { registerTeamDialog } from "./teamQuestion";
import WorkList from "./WorkList";

const ADD = "add";

/**
 * Asks what to do when work is given to someone outside the project's team, or
 * when someone with open work is taken out of it. Mounted once for the app.
 */
const TeamQuestionDialog = () => {
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState(null);
  const [choices, setChoices] = useState({});
  const resolver = useRef(null);
  const backButton = useRef(null);

  useEffect(
    () =>
      registerTeamDialog({
        askQuestion: (body) =>
          new Promise((resolve) => {
            resolver.current?.(null); // one question at a time
            resolver.current = resolve;
            setChoices({});
            setQuestion(body);
          }),
        teamSaved: () => {
          ["projectDetails", "companyProjects", "employeeProjects", "getTaskById", "attention"].forEach((key) =>
            queryClient.invalidateQueries({ queryKey: [key] })
          );
        },
      }),
    [queryClient]
  );

  const answer = useCallback((value) => {
    resolver.current?.(value);
    resolver.current = null;
    setQuestion(null);
  }, []);

  // Escape goes back to the form, without also closing the form behind this
  useEffect(() => {
    if (!question) return undefined;
    backButton.current?.focus();
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      answer(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [question, answer]);

  if (!question) return null;

  const { people = [], project, canAddToTeam, canReassign, askTo = [], team = [] } = question;
  const removing = question.code === "TEAM_MEMBER_HAS_WORK";
  const one = people.length === 1;
  // Moving a task: each person is added or replaced. Elsewhere: added, or go back and pick again.
  const choose = !removing && canReassign;
  const choiceOf = (person) => choices[person._id] ?? (canAddToTeam ? ADD : "");
  const ready = removing || (choose ? people.every(choiceOf) : canAddToTeam);

  const submit = () => {
    if (removing) return answer({ confirmTeamRemoval: true });
    const adding = people.filter((p) => !choose || choiceOf(p) === ADD).map((p) => p._id);
    const reassign = Object.fromEntries(
      people.filter((p) => choose && choiceOf(p) !== ADD).map((p) => [p._id, choiceOf(p)])
    );
    return answer({
      ...(adding.length ? { addToTeam: adding } : {}),
      ...(Object.keys(reassign).length ? { reassign } : {}),
    });
  };

  const Icon = removing ? FiUserX : FiUserPlus;
  const askNames = askTo.length ? askTo.join(", ") : "an admin";

  return createPortal(
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/50 p-4" data-testid="team-question">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="team-question-title"
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 id="team-question-title" className="text-base font-bold leading-snug text-gray-900">
              {removing
                ? `${one ? `${people[0].name} still has` : `${people.length} people still have`} open work here`
                : `${one ? `${people[0].name} is` : `${people.length} people are`} not in this project's team`}
            </h2>
            <p className="mt-1 text-[13px] leading-snug text-gray-500">
              {removing
                ? `Their tasks in ${project.name} stay with them if you take ${one ? "them" : "these people"} out of the team. To pass the work on, go back and reassign it first.`
                : choose
                  ? `Choose what happens to their work in ${project.name}.`
                  : canAddToTeam
                    ? `Add ${one ? "them" : "these people"} to ${project.name}, or go back and pick someone from the team.`
                    : `Go back and pick someone from the team, or ask ${askNames} to add ${one ? "them" : "these people"} to ${project.name}.`}
            </p>
          </div>
        </div>

        <ul className="mt-4 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          {people.map((person) => (
            <li key={person._id} className="rounded-2xl border border-gray-100 bg-gray-50 p-3" data-testid="team-question-person">
              <p className="text-[13px] font-semibold text-gray-800">
                {person.name}
                {person.position && <span className="font-normal text-gray-500"> · {person.position}</span>}
              </p>
              <WorkList work={person.work} total={person.total} />
              {choose && (
                <select
                  value={choiceOf(person)}
                  onChange={(e) => setChoices((prev) => ({ ...prev, [person._id]: e.target.value }))}
                  aria-label={`What to do with ${person.name}'s work`}
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-[13px] text-gray-800 focus:border-blue-400 focus:outline-none"
                >
                  {canAddToTeam ? (
                    <option value={ADD}>Add {person.name} to the team</option>
                  ) : (
                    <option value="">Choose who takes this work</option>
                  )}
                  {team.length > 0 && (
                    <optgroup label="Give the work to">
                      {team.map((member) => (
                        <option key={member._id} value={member._id}>
                          {member.name}
                          {member.position ? ` (${member.position})` : ""}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              )}
            </li>
          ))}
        </ul>
        {choose && !canAddToTeam && (
          <p className="mt-2 text-[12px] text-gray-500">Only {askNames} can add people to this team.</p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={backButton}
            type="button"
            onClick={() => answer(null)}
            className="rounded-xl border border-gray-200 px-4 py-2 text-[13px] font-semibold text-gray-700 hover:bg-gray-50"
          >
            Go back
          </button>
          {(removing || choose || canAddToTeam) && (
            <button
              type="button"
              disabled={!ready}
              onClick={submit}
              className={`rounded-xl px-4 py-2 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                removing ? "bg-red-600 hover:bg-red-700" : "bg-[#3F8CFF] hover:bg-[#2f7be8]"
              }`}
              data-testid="team-question-confirm"
            >
              {removing ? "Remove anyway" : choose ? "Move task" : "Add to team and save"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default TeamQuestionDialog;
