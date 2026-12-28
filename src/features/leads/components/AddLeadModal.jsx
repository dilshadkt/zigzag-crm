import { useState, useEffect, useCallback, useMemo } from "react";
import { FiX } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import LeadSectionedForm, { firstSectionWithError, validateLeadForm } from "./LeadSectionedForm";
import { LEAD_SECTIONS, buildSections, standardPayload } from "../utils/leadSections";
import { apiMessage, closingPayload, closingStatusFor, statusIdOf } from "../utils/leadClosing";
import apiClient from "../../../api/client";
import {
  useGetLeadFormConfig,
  useGetLeadStatuses,
  useCreateLead,
} from "../api";
import { useCompanyActiveProjects, useProjectDetails } from "../../../api/hooks";
import { useAuth } from "../../../hooks/useAuth";

const AddLeadModal = ({ isOpen, onClose, onSuccess, projectId, branches = [], defaultBranch = "" }) => {
  const [formValues, setFormValues] = useState({});
  const [errors, setErrors] = useState({});
  const [duplicateLead, setDuplicateLead] = useState(null);
  const [section, setSection] = useState("basic");
  const [stage, setStage] = useState("");
  const [closeKind, setCloseKind] = useState("");
  const [closing, setClosing] = useState({});
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: projects = [] } = useCompanyActiveProjects();

  const activeProjectId = formValues.project || projectId;
  const { data: projectDetails } = useProjectDetails(activeProjectId);

  const activeBranches = useMemo(() => {
    if (branches && branches.length > 0) return branches;
    return projectDetails?.customFields?.branchLogins || [];
  }, [branches, projectDetails]);

  // Stable handler for form value changes
  const handleFormValueChange = useCallback((updater) => {
    setFormValues(updater);
  }, []);

  // Use React Query hooks
  const { data: formConfigData, isLoading: formConfigLoading } =
    useGetLeadFormConfig(activeProjectId);
  const { data: statusesData } = useGetLeadStatuses(activeProjectId);
  const { mutate: createLead, isPending: isSubmitting } = useCreateLead();

  useEffect(() => {
    if (isOpen) {
      setFormValues({
        project: projectId || "",
        branch: user?.branchName || defaultBranch || "",
      });
      setErrors({});
      setDuplicateLead(null);
      setSection("basic");
      setStage("");
      setCloseKind("");
      setClosing({});
    }
  }, [isOpen, projectId, defaultBranch, user?.branchName]);

  // Get form fields from config - memoized to prevent recreation
  const formFields = useMemo(() => {
    const fields = formConfigData?.data?.fields || [];
    if (fields.length === 0) {
      // Default fallback if no config exists
      return [
        {
          id: "system_name",
          key: "system_name",
          label: "Full Name",
          type: "text",
          required: true,
          placeholder: "Enter full name",
        },
        {
          id: "system_email",
          key: "system_email",
          label: "Email",
          type: "email",
          required: true,
          placeholder: "Enter email address",
        },
        {
          id: "system_phone",
          key: "system_phone",
          label: "Phone Number",
          type: "tel",
          required: true,
          placeholder: "Enter phone number",
        },
        {
          id: "company_1",
          key: "company",
          label: "Company",
          type: "text",
          required: false,
          placeholder: "Enter company name",
        },
      ];
    }
    // Normalize: ensure every field has an `id` (MongoDB returns `_id`)
    return fields.map((field, index) => {
      const id = field.id || field._id?.toString?.() || field._id || `field_${index}`;
      return {
        ...field,
        id,
        key: field.key || id,
      };
    });
  }, [formConfigData?.data?.fields]);

  // Warn early about a number this client already has. The API makes the same check on save.
  const phoneField = formFields.find(
    (f) =>
      String(f.key).toLowerCase().includes("phone") ||
      String(f.label).toLowerCase().includes("phone") ||
      f.type === "tel"
  );
  const phoneDigits = String(formValues[phoneField?.id || "system_phone"] || "")
    .replace(/\D/g, "")
    .slice(-10);
  useEffect(() => {
    setDuplicateLead(null);
    if (!isOpen || phoneDigits.length < 7) return undefined;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.get("/leads", { params: { search: phoneDigits, limit: 100 } });
        const match = (res.data?.data || []).find(
          (lead) =>
            String(lead.contact?.phone || lead.phone || "").replace(/\D/g, "").slice(-10) === phoneDigits &&
            String(lead.project?._id || lead.project || "") === String(activeProjectId || "")
        );
        if (current && match) setDuplicateLead(match);
      } catch (err) {
        console.error("Error checking for duplicate lead:", err);
      }
    }, 500);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [phoneDigits, activeProjectId, isOpen]);

  const statuses = statusesData?.data || [];
  const isLoading = formConfigLoading;

  const sections = useMemo(() => buildSections(formFields), [formFields]);
  // The API refuses a number this client already has, unless the person chooses to add it anyway
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  useEffect(() => setAllowDuplicate(false), [duplicateLead?._id, isOpen]);

  const validateForm = () => {
    const newErrors = validateLeadForm(sections, formValues, closeKind, closing);
    if (closeKind && !closingStatusFor(statuses, closeKind)) {
      newErrors.submit = `No "${closeKind === "won" ? "Won" : "Lost"}" stage is set up. Add one in Lead Settings.`;
    }
    setErrors(newErrors);
    const problem = firstSectionWithError(sections, newErrors);
    if (problem) setSection(problem);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    // Explicit mapping based on keys
    const contact = {
      name: "",
      email: "",
      phone: "",
      company: "",
    };

    const customFields = {};

    const { address, scheduled, ...standard } = standardPayload(sections, formValues);
    if (address) contact.address = address;

    formFields.forEach((field) => {
      const fieldId = String(field.id); // Frontend ID
      const fieldKey = field.key || fieldId; // Backend Key
      const fieldValue = formValues[fieldId];

      if (fieldValue === undefined || fieldValue === null || fieldValue === "") {
        return; // Skip empty fields
      }

      const stringValue = String(fieldValue).trim();

      // Map System Fields using known keys
      if (fieldKey === "system_name") {
        contact.name = stringValue;
        return;
      }
      if (fieldKey === "system_email") {
        contact.email = stringValue;
        return;
      }
      if (fieldKey === "system_phone") {
        contact.phone = stringValue;
        return;
      }

      // Map Company Name (common field)
      if (fieldKey === "company" || field.label.toLowerCase() === "company" || field.label.toLowerCase() === "company name") {
        contact.company = stringValue;
        // Also add to custom fields if it's a custom field actually
        if (fieldKey !== "company") {
          customFields[fieldKey] = fieldValue;
        }
        return;
      }

      // Everything else goes to customFields keyed by the STABLE KEY
      customFields[fieldKey] = fieldValue;
    });

    // Get default status if status not provided
    let statusId = closeKind ? statusIdOf(closingStatusFor(statuses, closeKind)) : stage;
    if (!statusId && statuses.length > 0) {
      const defaultStatus = statuses.find((s) => s.isDefault);
      statusId = defaultStatus?._id || statuses[0]?._id;
    }

    const leadData = {
      contact,
      status: statusId,
      source: "Manual Entry",
      ...standard,
      scheduled: closeKind ? null : scheduled,
      ...(closeKind ? closingPayload(closeKind, closing) : {}),
      ...(allowDuplicate ? { allowDuplicate: true } : {}),
      customFields: { ...customFields, branch: formValues.branch || "" },
      project: formValues.project || null,
      branch: formValues.branch || "",
    };

    createLead(leadData, {
      onSuccess: () => {
        if (onSuccess) {
          onSuccess();
        }
        onClose();
      },
      onError: (error) => {
        console.error("Error creating lead:", error);
        if (error?.code === "DUPLICATE_LEAD") setDuplicateLead(error.duplicate);
        setErrors({ submit: apiMessage(error, "Failed to create lead. Please try again.") });
      },
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/35 bg-opacity-50 flex items-center justify-center z-50">
      <div
        className="bg-white rounded-3xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        {isSubmitting && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm rounded-3xl flex items-center justify-center z-10">
            <div className="flex flex-col items-center gap-3">
              <svg
                className="animate-spin h-8 w-8 text-[#3f8cff]"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              <p className="text-sm font-medium text-slate-700">Creating lead...</p>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-slate-900">Add New Lead</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Close modal"
            disabled={isSubmitting}
          >
            <FiX size={16} />
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-sm text-slate-500">Loading form...</div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <LeadSectionedForm
              sections={sections}
              active={section}
              onActiveChange={setSection}
              values={formValues}
              onChange={handleFormValueChange}
              errors={errors}
              statuses={statuses}
              stage={stage || statusIdOf(statuses.find((s) => s.isDefault) || statuses[0])}
              onStageChange={setStage}
              closeKind={closeKind}
              onCloseKindChange={setCloseKind}
              closing={closing}
              onClosingChange={setClosing}
              basicExtra={
                <>
                  {!projectId && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        Client (Project)
                      </label>
                      <select
                        value={formValues.project}
                        onChange={(e) => handleFormValueChange(prev => ({ ...prev, project: e.target.value }))}
                        className="w-full h-11 px-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3f8cff]/10 focus:border-[#3f8cff] transition-all text-sm appearance-none bg-no-repeat bg-[right_1rem_center] bg-[length:1rem]"
                        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")` }}
                      >
                        <option value="">Select a client</option>
                        {projects?.map((project) => (
                          <option key={project._id} value={project._id}>
                            {project.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {(user?.branchName || defaultBranch) ? (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        Branch
                      </label>
                      <input
                        type="text"
                        value={formValues.branch || user?.branchName || defaultBranch}
                        readOnly
                        className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm cursor-not-allowed focus:outline-none"
                      />
                    </div>
                  ) : activeBranches && activeBranches.length > 0 && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        Branch
                      </label>
                      <select
                        value={formValues.branch || ""}
                        onChange={(e) => handleFormValueChange(prev => ({ ...prev, branch: e.target.value }))}
                        className="w-full h-11 px-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3f8cff]/10 focus:border-[#3f8cff] transition-all text-sm appearance-none bg-no-repeat bg-[right_1rem_center] bg-[length:1rem] bg-white"
                        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")` }}
                      >
                        <option value="">Select a branch (All Branches)</option>
                        {activeBranches.map((b) => (
                          <option key={b.id || b.name} value={b.name}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              }
            />

            {duplicateLead && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col gap-1 text-xs select-none">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-800">Existing lead found with this phone number</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/leads/${duplicateLead._id || duplicateLead.id}`);
                    }}
                    className="text-blue-600 hover:underline font-bold text-xs"
                  >
                    View Lead Details →
                  </button>
                </div>
                <div className="text-slate-600 mt-1 flex flex-col gap-0.5">
                  <p><strong>Name:</strong> {duplicateLead.contact?.name || duplicateLead.name}</p>
                  <p><strong>Email:</strong> {duplicateLead.contact?.email || duplicateLead.email}</p>
                  <p><strong>Status:</strong> {duplicateLead.status?.name || duplicateLead.statusName || "New"}</p>
                  <p><strong>Company:</strong> {duplicateLead.contact?.company || duplicateLead.companyName || "N/A"}</p>
                </div>
                <label className="mt-2 flex items-center gap-2 font-semibold text-amber-800">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                  />
                  This is a different enquiry, add it anyway
                </label>
              </div>
            )}

            {errors.submit && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200">
                <p className="text-sm text-red-600">{errors.submit}</p>
              </div>
            )}

            <div className="flex items-center gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-full border border-slate-200 text-sm font-semibold text-slate-600 hover:border-slate-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              {section !== "closing" && (
                <button
                  type="button"
                  onClick={() => setSection(LEAD_SECTIONS[LEAD_SECTIONS.findIndex((s) => s.id === section) + 1].id)}
                  className="flex-1 h-11 rounded-full border border-[#3f8cff] text-sm font-semibold text-[#3f8cff] hover:bg-blue-50 transition-colors"
                >
                  Next
                </button>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 h-11 rounded-full bg-[#3f8cff] text-white text-sm font-semibold hover:bg-[#2f6bff] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Creating...
                  </>
                ) : (
                  "Create Lead"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default AddLeadModal;
