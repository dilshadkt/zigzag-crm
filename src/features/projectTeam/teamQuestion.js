// The API refuses to save work for someone outside the project's team, or to
// take someone with open work out of it, until the user decides (409). The API
// client asks here, TeamQuestionDialog shows the question, and the same request
// is sent again with the answer, so every form gets it without its own code.

const QUESTION_CODES = ["ASSIGNEE_NOT_IN_TEAM", "TEAM_MEMBER_HAS_WORK"];

let ask = null; // set while the dialog is mounted
let onSaved = null;

export const isTeamQuestion = (body) => QUESTION_CODES.includes(body?.code);

/** Used by TeamQuestionDialog. Returns the cleanup. */
export const registerTeamDialog = ({ askQuestion, teamSaved }) => {
  ask = askQuestion;
  onSaved = teamSaved;
  return () => {
    ask = null;
    onSaved = null;
  };
};

/** The fields to add to the request, or null when the user goes back. */
export const askTeamQuestion = (body) => (ask ? ask(body) : Promise.resolve(null));

export const teamAnswerSaved = () => onSaved?.();

/** The request body with the answer added, keeping answers given earlier. */
export const withTeamAnswer = (data, answer) => {
  const body = typeof data === "string" ? JSON.parse(data || "{}") : { ...(data || {}) };
  return {
    ...body,
    ...answer,
    ...(answer.addToTeam ? { addToTeam: [...new Set([...(body.addToTeam || []), ...answer.addToTeam])] } : {}),
    ...(answer.reassign ? { reassign: { ...(body.reassign || {}), ...answer.reassign } } : {}),
  };
};
