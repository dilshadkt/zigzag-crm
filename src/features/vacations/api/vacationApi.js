import apiClient from "../../../api/client";
import { openProtectedFile } from "../../academy/api/academyApi";

// The medical document goes as a multipart form; everything else as JSON
const asForm = (fields, file) => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) form.append(key, value);
  });
  form.append("medicalDocument", file);
  return form;
};
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

export const getEmployeeVacations = (employeeId, month, year, options = {}) => {
  const queryParams = new URLSearchParams();
  if (month) queryParams.append("month", month);
  if (year) queryParams.append("year", year);
  if (options.includePending) queryParams.append("includePending", "true");

  return apiClient
    .get(`/vacations/employee/${employeeId}?${queryParams.toString()}`)
    .then((res) => res.data);
};

export const getCompanyVacations = (month, year) => {
  const queryParams = new URLSearchParams();
  if (month) queryParams.append("month", month);
  if (year) queryParams.append("year", year);

  return apiClient
    .get(`/vacations/company?${queryParams.toString()}`)
    .then((res) => res.data);
};

export const getVacationsCalendar = (month, year) => {
  return apiClient
    .get(`/vacations/calendar?month=${month}&year=${year}`)
    .then((res) => res.data);
};

export const updateVacationStatusApi = ({ vacationId, status, notes }) => {
  return apiClient
    .patch(`/vacations/${vacationId}/status`, { status, notes })
    .then((res) => res.data);
};

export const updateVacationRequestApi = ({ vacationId, data }) => {
  return apiClient.put(`/vacations/${vacationId}`, data).then((res) => res.data);
};

// Owner actions on your own request (no admin permission needed)
export const updateMyVacationRequestApi = ({ vacationId, data }) => {
  return apiClient.put(`/vacations/${vacationId}/my`, data).then((res) => res.data);
};

export const cancelMyVacationRequestApi = (vacationId) => {
  return apiClient.post(`/vacations/${vacationId}/cancel`).then((res) => res.data);
};

export const createVacationRequestApi = ({ medicalDocument, ...data }) => {
  if (medicalDocument) {
    return apiClient.post("/vacations", asForm(data, medicalDocument), MULTIPART).then((res) => res.data);
  }
  return apiClient.post("/vacations", data).then((res) => res.data);
};

export const getWorkedDayApi = (params) =>
  apiClient.get("/vacations/worked-day", { params }).then((res) => res.data);

export const uploadMedicalDocumentApi = ({ vacationId, file }) =>
  apiClient
    .post(`/vacations/${vacationId}/medical-document`, asForm({}, file), MULTIPART)
    .then((res) => res.data);

export const rejectMedicalDocumentApi = ({ vacationId, note }) =>
  apiClient.post(`/vacations/${vacationId}/medical-document/reject`, { note }).then((res) => res.data);

export const openMedicalDocument = (vacationId, fileName) =>
  openProtectedFile(apiClient, `/vacations/${vacationId}/medical-document`, { fileName });

export const checkAvailabilityApi = (checks, excludeTaskId) => {
  return apiClient
    .post("/vacations/check-availability", { checks, excludeTaskId })
    .then((res) => res.data);
};

export const getOverlappingTasksApi = (vacationId) => {
  return apiClient.get(`/vacations/${vacationId}/overlapping-tasks`).then((res) => res.data);
};

// Suggestions for work due on a leave (admins, HR, the department head)
export const getLeaveCoverApi = (vacationId) =>
  apiClient.get(`/vacations/${vacationId}/cover`).then((res) => res.data);

export const applyLeaveCoverApi = ({ vacationId, actions }) =>
  apiClient.post(`/vacations/${vacationId}/cover/apply`, { actions }).then((res) => res.data);

export const undoLeaveCoverApi = ({ vacationId, coverId }) =>
  apiClient.post(`/vacations/${vacationId}/cover/${coverId}/undo`).then((res) => res.data);

export const notifyReporterApi = ({ vacationId, taskId }) => {
  return apiClient.post(`/vacations/${vacationId}/notify-reporter`, { taskId }).then((res) => res.data);
};
