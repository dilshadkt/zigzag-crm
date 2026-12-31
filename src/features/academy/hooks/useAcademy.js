import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { academyApi } from "../api/academyApi";
import { errorMessage } from "../utils";

const KEY = "academy";

const useRead = (name, fn, params, options = {}) =>
  useQuery({
    queryKey: [KEY, name, params ?? null],
    queryFn: () => fn(params),
    ...options,
  });

/** Every academy mutation refreshes all academy queries. */
const useWrite = (fn, { success, silent } = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      queryClient.invalidateQueries({ queryKey: [KEY] });
      if (success) toast.success(typeof success === "function" ? success(data, vars) : success);
    },
    onError: (error) => {
      if (!silent) toast.error(errorMessage(error));
    },
  });
};

export const useAcademyMeta = () => useRead("meta", academyApi.meta, null, { staleTime: 5 * 60 * 1000, retry: false });
export const useAcademyOverview = () => useRead("overview", academyApi.overview);
export const useFeeDues = (params) => useRead("feeDues", academyApi.feeDues, params);

export const useCourses = (params) => useRead("courses", academyApi.courses, params);
export const useTrainers = () => useRead("trainers", academyApi.trainers, null, { staleTime: 10 * 60 * 1000 });
export const useBatch = (id) => useRead("batch", academyApi.batch, id, { enabled: Boolean(id) });
export const useCreateCourse = () => useWrite(academyApi.createCourse, { success: "Course created" });
export const useUpdateCourse = () => useWrite(academyApi.updateCourse, { success: "Course saved" });
export const useDeleteCourse = () => useWrite(academyApi.deleteCourse, { success: "Course deleted" });
export const useCreateBatch = () => useWrite(academyApi.createBatch, { success: "Batch created" });
export const useUpdateBatch = () => useWrite(academyApi.updateBatch, { success: "Batch saved" });
export const useDeleteBatch = () => useWrite(academyApi.deleteBatch, { success: "Batch deleted" });

export const useSaveSyllabus = () => useWrite(academyApi.updateCourse, { success: "Syllabus saved" });
export const useUploadModuleFile = () => useWrite(academyApi.uploadModuleFile, { success: "File added" });
export const useDeleteModuleFile = () => useWrite(academyApi.deleteModuleFile, { success: "File removed" });
export const useBatchSyllabus = (id) => useRead("batchSyllabus", academyApi.batchSyllabus, id, { enabled: Boolean(id) });
export const useSetBatchSyllabus = () => useWrite(academyApi.setBatchSyllabus);

export const useSetModuleFaculty = () => useWrite(academyApi.setModuleFaculty, { success: "Faculty saved" });

export const useFacultyWork = (batchId) => useRead("facultyWork", academyApi.facultyWork, batchId, { enabled: Boolean(batchId) });
export const useCreateFacultyWork = () =>
  useWrite(academyApi.createFacultyWork, {
    success: (d) => `${d.created} task${d.created === 1 ? "" : "s"} sent to Tasks${d.skipped?.length ? ` · ${d.skipped.length} day(s) skipped` : ""}`,
  });
export const useDeleteFacultyWork = () => useWrite(academyApi.deleteFacultyWork, { success: "Task removed" });

// Previews change nothing, so they do not refresh the academy queries
export const usePreviewBatchPlan = () =>
  useMutation({ mutationFn: academyApi.previewBatchPlan, onError: (e) => toast.error(errorMessage(e)) });
export const usePreviewReschedule = () =>
  useMutation({ mutationFn: academyApi.previewReschedule, onError: (e) => toast.error(errorMessage(e)) });
export const useCreateBatchPlan = () =>
  useWrite(academyApi.createBatchPlan, {
    success: (d) => `${d.created} class${d.created === 1 ? "" : "es"} sent to Tasks${d.remaining ? ` · ${d.remaining} more to create` : ""}`,
  });
export const useApplyReschedule = () =>
  useWrite(academyApi.applyReschedule, {
    success: (d) =>
      [d.moved && `${d.moved} moved`, d.substituted && `${d.substituted} given to a substitute`, d.extra && "1 extra class added"].filter(Boolean).join(" · ") ||
      "Cancelled dates saved",
  });
export const useSaveLesson = () => useWrite(academyApi.saveLesson, { success: "Lesson saved" });
export const useDelivery = () => useRead("delivery", academyApi.delivery);
export const useReopenDay = () => useWrite(academyApi.reopenDay, { success: "Day reopened" });

export const useLeaves = (params) => useRead("leaves", academyApi.leaves, params, { placeholderData: keepPreviousData });
export const useCreateLeave = () => useWrite(academyApi.createLeave, { success: (d) => (d.leave?.status === "approved" ? "Leave added and approved" : "Leave request added") });
export const useDecideLeave = () =>
  useWrite(academyApi.decideLeave, { success: (d) => ({ approved: "Leave approved", rejected: "Leave rejected", cancelled: "Leave cancelled" })[d.leave?.status] || "Saved" });

export const useFeedbackSummary = (params) => useRead("feedbackSummary", academyApi.feedbackSummary, params, { placeholderData: keepPreviousData });
export const useFeedbackList = (params, enabled = true) => useRead("feedbackList", academyApi.feedback, params, { enabled });
export const useLeadClients = () => useRead("leadClients", academyApi.leadClients);
export const useSaveLeadClients = () => useWrite(academyApi.saveLeadClients, { success: "Academy clients saved" });
export const useConvertLead = () => useWrite(academyApi.convertLead);

export const useStudents = (params) =>
  useRead("students", academyApi.students, params, { placeholderData: keepPreviousData });
export const useStudent = (id) => useRead("student", academyApi.student, id, { enabled: Boolean(id) });
export const useCreateStudent = () => useWrite(academyApi.createStudent, { success: "Student added" });
export const useUpdateStudent = () => useWrite(academyApi.updateStudent, { success: "Student saved" });
export const useResetPassword = () => useWrite(academyApi.resetPassword, { success: "New password created" });
export const useSetStudentActive = () =>
  useWrite(academyApi.setActive, { success: (d) => (d.student?.isActive ? "Portal access turned on" : "Portal access turned off") });
export const useDeleteStudent = () => useWrite(academyApi.deleteStudent, { success: "Student deleted" });

export const useAddEnrollment = () => useWrite(academyApi.addEnrollment, { success: "Enrolled" });
export const useUpdateEnrollment = () => useWrite(academyApi.updateEnrollment, { success: "Enrollment updated" });
export const useDeleteEnrollment = () => useWrite(academyApi.deleteEnrollment, { success: "Enrollment removed" });
export const useChangeCourse = () => useWrite(academyApi.changeCourse, { success: "Course changed" });
export const useSetFees = () => useWrite(academyApi.setFees, { success: "Fee plan saved" });
export const useAddPayment = () => useWrite(academyApi.addPayment, { success: "Payment recorded" });
export const useRemovePayment = () => useWrite(academyApi.removePayment, { success: "Payment removed" });

export const useTasks = (params) => useRead("tasks", academyApi.tasks, params);
export const useCreateTask = () => useWrite(academyApi.createTask, { success: "Task created" });
export const useUpdateTask = () => useWrite(academyApi.updateTask, { success: "Task saved" });
export const useDeleteTask = () => useWrite(academyApi.deleteTask, { success: "Task deleted" });
export const useSubmissions = (taskId) =>
  useRead("submissions", academyApi.submissions, taskId, { enabled: Boolean(taskId) });
export const useReviewSubmission = () => useWrite(academyApi.reviewSubmission, { success: "Review saved" });

export const useAttendanceDay = (params) =>
  useRead("attendanceDay", academyApi.attendanceDay, params, { enabled: Boolean(params?.batch && params?.day) });
export const useSaveAttendance = () => useWrite(academyApi.saveAttendance, { success: "Attendance saved" });
export const useDeleteAttendance = () => useWrite(academyApi.deleteAttendance, { success: "Attendance cleared" });
export const useAttendanceMonth = (params) =>
  useRead("attendanceMonth", academyApi.attendanceMonth, params, { enabled: Boolean(params?.batch && params?.month) });

export const useExams = (params) => useRead("exams", academyApi.exams, params, { placeholderData: keepPreviousData });
export const useExam = (id) => useRead("exam", academyApi.exam, id, { enabled: Boolean(id) });
export const useCreateExam = () => useWrite(academyApi.createExam, { success: "Exam scheduled" });
export const useUpdateExam = () => useWrite(academyApi.updateExam, { success: "Exam saved" });
export const useDeleteExam = () => useWrite(academyApi.deleteExam, { success: "Exam deleted" });
export const useSaveExamResults = () => useWrite(academyApi.saveExamResults, { success: "Marks saved" });
// silent: a 409 asks to confirm students without a result, handled by the page
export const usePublishExam = () => useWrite(academyApi.publishExam, { success: "Results published to the student portal", silent: true });
export const useUnpublishExam = () => useWrite(academyApi.unpublishExam, { success: "Results hidden from students" });
export const useReexamOptions = (id, enabled) => useRead("reexam", academyApi.reexamOptions, id, { enabled: Boolean(id && enabled) });
export const useCreateReexam = () => useWrite(academyApi.createReexam, { success: "Re-exam scheduled" });
export const useStudentExams = (id, enabled = true) => useRead("student-exams", academyApi.studentExams, id, { enabled: Boolean(id && enabled) });
export const useGradeScale = () => useRead("grade-scale", academyApi.gradeScale);
export const useSaveGradeScale = () => useWrite(academyApi.saveGradeScale, { success: "Grade scale saved" });

export const useCertificates = () => useRead("certificates", academyApi.certificates);
export const useNextCertificateNumber = (enabled) =>
  useRead("nextCertNo", academyApi.nextCertificateNumber, null, { enabled, staleTime: 0 });
export const useIssueCertificate = () => useWrite(academyApi.issueCertificate, { success: "Certificate uploaded" });
export const useRevokeCertificate = () => useWrite(academyApi.revokeCertificate, { success: "Certificate removed" });
