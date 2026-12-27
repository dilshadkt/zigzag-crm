import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { hrApi } from "../api/hrApi";
import { errorMessage } from "../utils";

export const HR_KEY = "hr";

const useRead = (name, fn, params, options = {}) =>
  useQuery({
    queryKey: [HR_KEY, name, params ?? null],
    queryFn: () => fn(params),
    ...options,
  });

/** Every HR mutation refreshes all HR queries, and open employee pages
 * (converting, interns and exits change the staff record). */
export const useHrWrite = (fn, { success, silent } = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      queryClient.invalidateQueries({ queryKey: [HR_KEY] });
      queryClient.invalidateQueries({ queryKey: ["employee"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["myPolicies"] });
      if (success) toast.success(typeof success === "function" ? success(data, vars) : success);
    },
    onError: (error) => {
      if (!silent) toast.error(errorMessage(error));
    },
  });
};

export const useHrMeta = () => useRead("meta", hrApi.meta, null, { staleTime: 5 * 60 * 1000, retry: false });
export const useHrSummary = (enabled = true) => useRead("summary", hrApi.summary, null, { enabled, retry: false, staleTime: 60 * 1000 });
export const useHrReport = (params) => useRead("report", hrApi.report, params, { placeholderData: keepPreviousData });
export const useHrStaff = () => useRead("staff", hrApi.staff, null, { staleTime: 10 * 60 * 1000 });

export const useJobs = (params) => useRead("jobs", hrApi.jobs, params, { placeholderData: keepPreviousData });
export const useCreateJob = () => useHrWrite(hrApi.createJob, { success: "Job added" });
export const useUpdateJob = () => useHrWrite(hrApi.updateJob, { success: "Job saved" });
export const useDeleteJob = () => useHrWrite(hrApi.deleteJob, { success: "Job deleted" });

export const useCandidates = (params) =>
  useRead("candidates", hrApi.candidates, params, { placeholderData: keepPreviousData });
export const useCandidate = (id) => useRead("candidate", hrApi.candidate, id, { enabled: Boolean(id) });
export const useCreateCandidate = () => useHrWrite(hrApi.createCandidate, { success: "Candidate added" });
export const useUpdateCandidate = () => useHrWrite(hrApi.updateCandidate, { success: "Candidate saved" });
export const useDeleteCandidate = () => useHrWrite(hrApi.deleteCandidate, { success: "Candidate deleted" });
export const useMoveStage = () => useHrWrite(hrApi.moveStage, { success: "Stage updated" });
export const useAddComment = () => useHrWrite(hrApi.addComment);
export const useDeleteComment = () => useHrWrite(hrApi.deleteComment);
export const useUploadResume = () => useHrWrite(hrApi.uploadResume, { success: "Resume uploaded" });
export const useRemoveResume = () => useHrWrite(hrApi.removeResume, { success: "Resume removed" });

// Pass undefined to switch the query off
export const useInterviews = (params) =>
  useRead("interviews", hrApi.interviews, params, { placeholderData: keepPreviousData, enabled: params !== undefined });
export const useMyInterviews = (params) =>
  useRead("myInterviews", hrApi.myInterviews, params, { placeholderData: keepPreviousData, enabled: params !== undefined });
export const useInterview = (id) => useRead("interview", hrApi.interview, id, { enabled: Boolean(id) });
export const useCandidateInterviews = (id) => useRead("candidateInterviews", hrApi.candidateInterviews, id, { enabled: Boolean(id) });
export const useCreateInterview = () => useHrWrite(hrApi.createInterview, { success: "Interview booked" });
export const useUpdateInterview = () => useHrWrite(hrApi.updateInterview, { success: "Interview updated" });
export const useCancelInterview = () => useHrWrite(hrApi.cancelInterview, { success: "Interview cancelled" });
export const useSetInterviewStatus = () => useHrWrite(hrApi.setInterviewStatus, { success: "Interview updated" });
export const useSubmitScorecard = () => useHrWrite(hrApi.submitScorecard, { success: "Marks saved" });

export const useSendDetailsLink = () => useHrWrite(hrApi.sendDetailsLink);
export const useRevokeDetailsLink = () => useHrWrite(hrApi.revokeDetailsLink, { success: "Link turned off" });
export const useVerifyDetails = () => useHrWrite(hrApi.verifyDetails, { success: "Details marked as checked" });
export const useAskForChanges = () => useHrWrite(hrApi.askForChanges, { success: "Changes asked; the link works for 7 more days" });
export const useSaveDetails = () => useHrWrite(hrApi.saveDetails, { success: "Details saved" });
export const useUploadDocument = () => useHrWrite(hrApi.uploadDocument, { success: "Document added" });
export const useReviewDocument = () => useHrWrite(hrApi.reviewDocument);
export const useDeleteDocument = () => useHrWrite(hrApi.deleteDocument, { success: "Document removed" });

export const useSaveOffer = () => useHrWrite(hrApi.saveOffer, { success: "Offer saved" });
export const useRespondOffer = () => useHrWrite(hrApi.respondOffer, { success: (_, v) => (v.response === "accepted" ? "Offer accepted: candidate hired" : "Offer declined") });
export const useUploadOfferLetter = () => useHrWrite(hrApi.uploadOfferLetter, { success: "Offer letter uploaded" });
export const useRemoveOfferLetter = () => useHrWrite(hrApi.removeOfferLetter, { success: "Offer letter removed" });
export const useConvertPrefill = (id, enabled) => useRead("convertPrefill", hrApi.convertPrefill, id, { enabled: Boolean(id) && enabled });
export const useConvert = () => useHrWrite(hrApi.convert);

export const useInterns = () => useRead("interns", hrApi.interns);
export const useSetInternDates = () => useHrWrite(hrApi.setInternDates, { success: "Internship dates saved" });
export const useExtendInternship = () => useHrWrite(hrApi.extendInternship, { success: "Internship extended" });
export const useMakePermanent = () => useHrWrite(hrApi.makePermanent, { success: "Now permanent staff" });

export const useExits = (params) => useRead("exits", hrApi.exits, params, { placeholderData: keepPreviousData });
export const useExit = (id) => useRead("exit", hrApi.exit, id, { enabled: Boolean(id) });
export const useStartExit = () => useHrWrite(hrApi.startExit, { success: "Exit started" });
export const useUpdateExit = () => useHrWrite(hrApi.updateExit, { success: "Saved" });
export const useSetChecklistItem = () => useHrWrite(hrApi.setChecklistItem);
export const useAddChecklistItem = () => useHrWrite(hrApi.addChecklistItem);
export const useUploadExitLetter = () => useHrWrite(hrApi.uploadExitLetter, { success: "Letter uploaded" });
export const useCancelExit = () => useHrWrite(hrApi.cancelExit, { success: "Exit cancelled" });
export const useCompleteExit = () => useHrWrite(hrApi.completeExit, { success: "Exit finished: removed from the CRM" });
export const usePersonHr = (userId, enabled = true) => useRead("person", hrApi.person, userId, { enabled: Boolean(userId) && enabled, retry: false });

// Policies and notices: HR side
export const usePolicies = (params) => useRead("policies", hrApi.policies, params, { placeholderData: keepPreviousData });
export const usePolicy = (id) => useRead("policy", hrApi.policy, id, { enabled: Boolean(id) });
export const useCreatePolicy = () => useHrWrite(hrApi.createPolicy);
export const useUpdatePolicy = () =>
  useHrWrite(hrApi.updatePolicy, { success: (data) => (data.askedAgain ? `Saved as version ${data.document?.version}: everyone was sent the new version` : "Saved") });
export const useDeletePolicy = () => useHrWrite(hrApi.deletePolicy, { success: "Document deleted" });
export const useUploadPolicyFile = () => useHrWrite(hrApi.uploadPolicyFile);
export const useRemovePolicyFile = () => useHrWrite(hrApi.removePolicyFile, { success: "File removed" });
export const usePublishPolicy = () =>
  useHrWrite(hrApi.publishPolicy, { success: (data) => `Published: sent to ${data.sentTo} ${data.sentTo === 1 ? "person" : "people"}` });
export const useRemindPolicy = () =>
  useHrWrite(hrApi.remindPolicy, { success: (data) => `Reminder sent to ${data.reminded} ${data.reminded === 1 ? "person" : "people"}` });
export const useArchivePolicy = () => useHrWrite(hrApi.archivePolicy, { success: "Archived: staff no longer see it" });
export const useRestorePolicy = () => useHrWrite(hrApi.restorePolicy, { success: "Restored" });
export const usePolicyVersion = (params) => useRead("policyVersion", hrApi.policyVersion, params, { enabled: Boolean(params?.version) });
export const usePolicyReport = (params) => useRead("policyReport", hrApi.policyReport, params, { placeholderData: keepPreviousData });

// Policies and notices: every staff member (own query key, so it works outside /hr)
export const MY_POLICIES_KEY = ["myPolicies"];
export const useMyPolicies = (enabled = true) =>
  useQuery({ queryKey: MY_POLICIES_KEY, queryFn: hrApi.myPolicies, enabled, retry: false, staleTime: 60 * 1000 });
export const useMyPolicy = (id) =>
  useQuery({ queryKey: [...MY_POLICIES_KEY, id], queryFn: () => hrApi.myPolicy(id), enabled: Boolean(id), retry: false });
export const useAcknowledgePolicy = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: hrApi.acknowledgePolicy,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MY_POLICIES_KEY });
      queryClient.invalidateQueries({ queryKey: [HR_KEY, "policies"] });
      queryClient.invalidateQueries({ queryKey: [HR_KEY, "policy"] });
      toast.success("Acknowledged. Thank you");
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      queryClient.invalidateQueries({ queryKey: MY_POLICIES_KEY });
    },
  });
};
