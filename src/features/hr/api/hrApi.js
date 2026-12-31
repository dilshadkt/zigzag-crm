import axios from "axios";
import apiClient from "../../../api/client";
import { openProtectedFile } from "../../academy/api/academyApi";

const clean = (params) =>
  Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== ""));

const get = async (url, params) => (await apiClient.get(`/hr${url}`, { params: clean(params) })).data;
const post = async (url, body) => (await apiClient.post(`/hr${url}`, body || {})).data;
const put = async (url, body) => (await apiClient.put(`/hr${url}`, body || {})).data;
const del = async (url, params) => (await apiClient.delete(`/hr${url}`, { params: clean(params) })).data;

const upload = async (url, fields) => {
  const form = new FormData();
  Object.entries(fields).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") form.append(k, v);
  });
  return (await apiClient.post(`/hr${url}`, form, { headers: { "Content-Type": "multipart/form-data" } })).data;
};

/** Opens (or downloads) a private HR file such as a resume. */
export const openHrFile = (url, options) => openProtectedFile(apiClient, `/hr${url}`, options);

export const hrApi = {
  meta: () => get("/meta"),
  staff: () => get("/staff"),
  summary: () => get("/summary"),
  report: (params) => get("/report", params),

  jobs: (params) => get("/jobs", params),
  job: (id) => get(`/jobs/${id}`),
  createJob: (body) => post("/jobs", body),
  updateJob: ({ id, ...body }) => put(`/jobs/${id}`, body),
  deleteJob: (id) => del(`/jobs/${id}`),

  candidates: (params) => get("/candidates", params),
  duplicates: (params) => get("/candidates/duplicates", params),
  candidate: (id) => get(`/candidates/${id}`),
  createCandidate: (body) => post("/candidates", body),
  updateCandidate: ({ id, ...body }) => put(`/candidates/${id}`, body),
  deleteCandidate: (id) => del(`/candidates/${id}`),
  moveStage: ({ id, ...body }) => post(`/candidates/${id}/stage`, body),
  addComment: ({ id, text }) => post(`/candidates/${id}/comments`, { text }),
  deleteComment: ({ id, commentId }) => del(`/candidates/${id}/comments/${commentId}`),
  uploadResume: ({ id, file }) => upload(`/candidates/${id}/resume`, { resume: file }),
  removeResume: (id) => del(`/candidates/${id}/resume`),

  interviews: (params) => get("/interviews", params),
  myInterviews: (params) => get("/my/interviews", params),
  interview: (id) => get(`/interviews/${id}`),
  candidateInterviews: (id) => get(`/candidates/${id}/interviews`),
  clashes: (body) => post("/interviews/clashes", body),
  createInterview: ({ candidateId, ...body }) => post(`/candidates/${candidateId}/interviews`, body),
  updateInterview: ({ id, ...body }) => put(`/interviews/${id}`, body),
  cancelInterview: ({ id, ...body }) => post(`/interviews/${id}/cancel`, body),
  setInterviewStatus: ({ id, status }) => post(`/interviews/${id}/status`, { status }),
  submitScorecard: ({ id, ...body }) => put(`/interviews/${id}/scorecard`, body),

  sendDetailsLink: ({ id, ...body }) => post(`/candidates/${id}/details-link`, body),
  revokeDetailsLink: (id) => del(`/candidates/${id}/details-link`),
  verifyDetails: (id) => post(`/candidates/${id}/details/verify`),
  askForChanges: ({ id, note }) => post(`/candidates/${id}/details/changes`, { note }),
  saveDetails: ({ id, details }) => put(`/candidates/${id}/details`, { details }),
  uploadDocument: ({ id, file, type, label }) => upload(`/candidates/${id}/documents`, { file, type, label }),
  reviewDocument: ({ id, docId, status, note }) => put(`/candidates/${id}/documents/${docId}`, { status, note }),
  deleteDocument: ({ id, docId }) => del(`/candidates/${id}/documents/${docId}`),

  saveOffer: ({ id, ...body }) => put(`/candidates/${id}/offer`, body),
  respondOffer: ({ id, ...body }) => post(`/candidates/${id}/offer/respond`, body),
  uploadOfferLetter: ({ id, file }) => upload(`/candidates/${id}/offer/letter`, { file }),
  removeOfferLetter: (id) => del(`/candidates/${id}/offer/letter`),
  convertPrefill: (id) => get(`/candidates/${id}/convert`),
  convert: ({ id, ...body }) => post(`/candidates/${id}/convert`, body),

  interns: () => get("/interns"),
  setInternDates: ({ id, ...body }) => put(`/interns/${id}/dates`, body),
  extendInternship: ({ id, ...body }) => post(`/interns/${id}/extend`, body),
  makePermanent: ({ id, ...body }) => post(`/interns/${id}/make-permanent`, body),

  exits: (params) => get("/exits", params),
  exit: (id) => get(`/exits/${id}`),
  startExit: (body) => post("/exits", body),
  updateExit: ({ id, ...body }) => put(`/exits/${id}`, body),
  setChecklistItem: ({ id, key, ...body }) => put(`/exits/${id}/checklist/${key}`, body),
  addChecklistItem: ({ id, label }) => post(`/exits/${id}/checklist`, { label }),
  uploadExitLetter: ({ id, file }) => upload(`/exits/${id}/letter`, { file }),
  cancelExit: ({ id, reason }) => post(`/exits/${id}/cancel`, { reason }),
  completeExit: (id) => post(`/exits/${id}/complete`),
  person: (userId) => get(`/people/${userId}`),

  // Employee lifecycle
  lifecycle: () => get("/lifecycle"),
  myLifecycle: () => get("/my/lifecycle"),
  lifecyclePerson: (id) => get(`/lifecycle/${id}`),

  // Policies and notices (HR side)
  policies: (params) => get("/policies", params),
  policy: (id) => get(`/policies/${id}`),
  createPolicy: (body) => post("/policies", body),
  updatePolicy: ({ id, ...body }) => put(`/policies/${id}`, body),
  deletePolicy: (id) => del(`/policies/${id}`),
  uploadPolicyFile: ({ id, file }) => upload(`/policies/${id}/file`, { file }),
  removePolicyFile: (id) => del(`/policies/${id}/file`),
  publishPolicy: (id) => post(`/policies/${id}/publish`),
  remindPolicy: ({ id, userIds }) => post(`/policies/${id}/remind`, { userIds }),
  archivePolicy: (id) => post(`/policies/${id}/archive`),
  restorePolicy: (id) => post(`/policies/${id}/restore`),
  policyVersion: ({ id, version }) => get(`/policies/${id}/versions/${version}`),
  policyReport: (params) => get("/policies/report", params),
  exportPolicyReport: (params) =>
    openProtectedFile(apiClient, `/hr/policies/report/export?${new URLSearchParams(clean(params))}`, {
      download: true,
      fileName: "hr-documents-report.csv",
    }),

  // Policies and notices (every staff member)
  myPolicies: () => get("/my/policies"),
  myPolicy: (id) => get(`/my/policies/${id}`),
  acknowledgePolicy: (arg) => {
    const { id, comment } = typeof arg === "object" ? arg : { id: arg };
    return post(`/my/policies/${id}/acknowledge`, comment ? { comment } : {});
  },
};

/** The policy file as a blob, to show it inside the page. */
export const fetchPolicyBlob = async (url) => (await apiClient.get(`/hr${url}`, { responseType: "blob" })).data;

// The candidate's details form is opened without signing in, so it never
// uses the signed-in client (no token is sent).
const publicBase = () => apiClient.defaults.baseURL.replace(/\/$/, "") + "/public/hr";
const unwrap = async (promise) => {
  try {
    return (await promise).data;
  } catch (error) {
    throw error?.response?.data || error;
  }
};

export const candidateFormApi = {
  view: (token) => unwrap(axios.get(`${publicBase()}/details/${token}`)),
  save: ({ token, details }) => unwrap(axios.put(`${publicBase()}/details/${token}`, { details })),
  upload: ({ token, file, type, label }) => {
    const form = new FormData();
    form.append("file", file);
    form.append("type", type);
    if (label) form.append("label", label);
    return unwrap(axios.post(`${publicBase()}/details/${token}/documents`, form));
  },
  removeDocument: ({ token, docId }) => unwrap(axios.delete(`${publicBase()}/details/${token}/documents/${docId}`)),
  submit: (token) => unwrap(axios.post(`${publicBase()}/details/${token}/submit`)),
};
