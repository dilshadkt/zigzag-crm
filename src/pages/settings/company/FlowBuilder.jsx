import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiArrowLeft, FiPlus, FiAlertCircle } from "react-icons/fi";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import {
  useGetAllEmployees,
  useGetTaskCategories,
  useGetPositions,
  useGetTaskFlows,
  useCreateTaskFlow,
  useUpdateTaskFlow,
} from "../../../api/hooks";
import Modal from "../../../components/shared/modal";
import FlowCanvas from "../../../components/settings/company/taskFlow/FlowCanvas";
import StageEditorPanel from "../../../components/settings/company/taskFlow/StageEditorPanel";
import {
  emptyStage,
  copyStage,
  stageFromFlow,
  stageError,
  toPayload,
} from "../../../components/settings/company/taskFlow/stages";

const LIST_PATH = "/settings/company";

// Covers the whole window, including the sidebar and header behind it
const FullScreen = ({ children }) =>
  createPortal(
    <div className="fixed inset-0 z-[1000] flex flex-col bg-gray-50">{children}</div>,
    document.body
  );

const Builder = ({ companyId, taskFlow }) => {
  const navigate = useNavigate();

  const [name, setName] = useState(taskFlow?.name || "");
  const [stages, setStages] = useState(() =>
    taskFlow?.flows?.length ? taskFlow.flows.map(stageFromFlow) : [emptyStage()]
  );
  const [selectedKey, setSelectedKey] = useState(() => (taskFlow ? null : stages[0].key));
  const [showErrors, setShowErrors] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [savedSnapshot] = useState(() => JSON.stringify(toPayload(name, stages)));
  const isDirty = JSON.stringify(toPayload(name, stages)) !== savedSnapshot;

  const { data: employeesData } = useGetAllEmployees();
  const employees = useMemo(
    () =>
      (employeesData?.employees || []).map((employee) => ({
        ...employee,
        label: employee.name || `${employee.firstName || ""} ${employee.lastName || ""}`.trim(),
      })),
    [employeesData]
  );
  const { data: positionsData } = useGetPositions(companyId);
  const { data: categories, isLoading: categoriesLoading } = useGetTaskCategories(companyId);

  // Falls back to the names saved with the flow, for people no longer in the list
  const people = useMemo(() => {
    const byId = new Map();
    (taskFlow?.flows || []).forEach(({ assignee }) => {
      if (assignee?._id) {
        byId.set(assignee._id, { name: `${assignee.firstName || ""} ${assignee.lastName || ""}`.trim() });
      }
    });
    employees.forEach((employee) =>
      byId.set(employee._id, { name: employee.label, photo: employee.profile })
    );
    return byId;
  }, [employees, taskFlow]);
  const personOf = useCallback((id) => (id && people.get(id)) || null, [people]);

  const insertStage = useCallback((index) => {
    const stage = emptyStage();
    setStages((prev) => [...prev.slice(0, index), stage, ...prev.slice(index)]);
    setSelectedKey(stage.key);
  }, []);

  const moveStageTo = useCallback((key, index) => {
    setStages((prev) => {
      const stage = prev.find((s) => s.key === key);
      if (!stage) return prev;
      const rest = prev.filter((s) => s.key !== key);
      const target = Math.max(0, Math.min(index, rest.length));
      return [...rest.slice(0, target), stage, ...rest.slice(target)];
    });
  }, []);

  const duplicateStage = useCallback((key) => {
    setStages((prev) => {
      const index = prev.findIndex((s) => s.key === key);
      if (index === -1) return prev;
      return [...prev.slice(0, index + 1), copyStage(prev[index]), ...prev.slice(index + 1)];
    });
  }, []);

  const removeStage = useCallback((key) => {
    setStages((prev) => (prev.length > 1 ? prev.filter((s) => s.key !== key) : prev));
    setSelectedKey((current) => (current === key ? null : current));
  }, []);

  const changeStage = (key, field, value) => {
    setStages((prev) =>
      prev.map((stage) => {
        if (stage.key !== key) return stage;
        const next = { ...stage, [field]: value };
        if (field === "taskName" && String(value).toLowerCase() === "campaign") {
          next.requiresCampaignReport = true;
        }
        return next;
      })
    );
  };

  const goBack = () => navigate(LIST_PATH);
  const leave = () => (isDirty ? setConfirmLeave(true) : goBack());

  const createTaskFlow = useCreateTaskFlow(companyId, () => {
    toast.success("Pipeline created");
    goBack();
  });
  const updateTaskFlow = useUpdateTaskFlow(companyId, () => {
    toast.success("Pipeline saved");
    goBack();
  });
  const isSaving = createTaskFlow.isPending || updateTaskFlow.isPending;

  // Closing the tab or reloading with unsaved changes asks first
  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const save = () => {
    setErrorMessage("");

    if (!name.trim()) {
      setErrorMessage("Give the pipeline a name");
      document.getElementById("pipeline-name")?.focus();
      return;
    }
    const incomplete = stages.find((stage) => stageError(stage));
    if (incomplete) {
      setShowErrors(true);
      setSelectedKey(incomplete.key);
      setErrorMessage("Some stages are incomplete. Fix the ones marked in red.");
      return;
    }

    const payload = toPayload(name, stages);
    const options = {
      onError: (err) =>
        setErrorMessage(err.response?.data?.message || "Could not save the pipeline. Please try again."),
    };

    if (taskFlow) {
      updateTaskFlow.mutate({ taskFlowId: taskFlow._id, taskFlowData: payload }, options);
    } else {
      createTaskFlow.mutate(payload, options);
    }
  };

  const selectedIndex = stages.findIndex((s) => s.key === selectedKey);
  const selected = stages[selectedIndex];
  const totalWeight = stages.reduce((sum, s) => sum + (Number(s.weightage) || 0), 0);

  return (
    <FullScreen>
      <header className="flex flex-wrap items-center gap-3 border-b border-gray-100 bg-white px-4 py-3 shrink-0">
        <button
          type="button"
          onClick={leave}
          aria-label="Back to pipelines"
          className="w-9 h-9 flex items-center justify-center rounded-xl border border-gray-100 text-gray-500 hover:bg-gray-50"
        >
          <FiArrowLeft className="w-4 h-4" />
        </button>
        <input
          id="pipeline-name"
          autoFocus={!taskFlow}
          aria-label="Pipeline name"
          className="flex-1 min-w-[160px] sm:max-w-sm bg-gray-50 border border-gray-100 rounded-xl py-2 px-3 text-[14px] font-bold text-gray-800 outline-none focus:border-blue-400 placeholder:font-medium placeholder:text-gray-300"
          placeholder="Pipeline name, e.g. Content Production"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <span className="text-[11px] font-bold text-gray-400 uppercase">
          {stages.length} {stages.length === 1 ? "stage" : "stages"}
        </span>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => insertStage(stages.length)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-100 text-[12px] font-bold text-blue-500 hover:bg-blue-50"
          >
            <FiPlus className="w-3.5 h-3.5" /> Add stage
          </button>
          <button
            type="button"
            onClick={leave}
            className="px-4 py-2 text-[12px] font-bold text-gray-500 border border-gray-100 rounded-xl hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={isSaving}
            className="px-5 py-2 text-[12px] font-bold text-white bg-blue-500 rounded-xl hover:bg-blue-600 disabled:opacity-50"
          >
            {isSaving ? "Saving..." : taskFlow ? "Save changes" : "Create pipeline"}
          </button>
        </div>
      </header>

      {errorMessage && (
        <div role="alert" className="flex items-center gap-2 bg-red-50 px-4 py-2 text-[12px] font-semibold text-red-700 shrink-0">
          <FiAlertCircle className="w-4 h-4 shrink-0" /> {errorMessage}
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        <div className="relative flex-1 min-h-0 min-w-0">
          <FlowCanvas
            stages={stages}
            selectedKey={selectedKey}
            showErrors={showErrors}
            personOf={personOf}
            onSelect={setSelectedKey}
            onInsert={insertStage}
            onMoveTo={moveStageTo}
            onDuplicate={duplicateStage}
            onRemove={removeStage}
          />
          <p className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 w-max max-w-[92%] rounded-full bg-white px-3 py-1 text-center text-[11px] text-gray-500 shadow-sm">
            Click a stage to edit it · press + or drag a dot to add the next one · drag a stage to reorder
          </p>
        </div>

        {selected && (
          <aside className="h-1/2 md:h-auto md:w-[340px] shrink-0 border-t md:border-t-0 md:border-l border-gray-100 bg-white min-h-0">
            <StageEditorPanel
              key={selected.key}
              stage={selected}
              index={selectedIndex}
              count={stages.length}
              totalWeight={totalWeight}
              showErrors={showErrors}
              categories={categories || []}
              categoriesLoading={categoriesLoading}
              positions={positionsData?.positions || []}
              employees={employees}
              onChange={(field, value) => changeStage(selected.key, field, value)}
              onMove={(delta) => moveStageTo(selected.key, selectedIndex + delta)}
              onDuplicate={() => duplicateStage(selected.key)}
              onRemove={() => removeStage(selected.key)}
              onClose={() => setSelectedKey(null)}
            />
          </aside>
        )}
      </div>

      <Modal isOpen={confirmLeave} onClose={() => setConfirmLeave(false)} title="Discard changes?">
        <p className="text-[13px] text-gray-500">Your changes to this pipeline are not saved.</p>
        <div className="flex justify-end gap-2 pt-5">
          <button
            type="button"
            onClick={() => setConfirmLeave(false)}
            className="px-4 py-2 text-[12px] font-bold text-gray-500 border border-gray-100 rounded-xl hover:bg-gray-50"
          >
            Keep editing
          </button>
          <button
            type="button"
            onClick={goBack}
            className="px-4 py-2 text-[12px] font-bold text-white bg-red-500 rounded-xl hover:bg-red-600"
          >
            Discard
          </button>
        </div>
      </Modal>
    </FullScreen>
  );
};

const BackToList = () => {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate(LIST_PATH)}
      className="px-4 py-2 text-[12px] font-bold text-gray-600 border border-gray-200 rounded-xl bg-white hover:bg-gray-50"
    >
      Back to pipelines
    </button>
  );
};

const FlowBuilder = () => {
  const { flowId } = useParams();
  const { companyId } = useAuth();
  const { hasPermission } = usePermissions();
  const { data: taskFlows, isLoading, error } = useGetTaskFlows(companyId);

  if (!hasPermission("settings", "manageTaskFlows")) {
    return <Navigate to={LIST_PATH} replace />;
  }

  const taskFlow = flowId ? taskFlows?.find((flow) => flow._id === flowId) : null;

  if (flowId && !taskFlow) {
    return (
      <FullScreen>
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-6">
          <p className="text-[13px] font-medium text-gray-500">
            {isLoading
              ? "Loading pipeline..."
              : error
                ? "Could not load the pipeline. Please try again."
                : "This pipeline no longer exists."}
          </p>
          <BackToList />
        </div>
      </FullScreen>
    );
  }

  return <Builder key={flowId || "new"} companyId={companyId} taskFlow={taskFlow} />;
};

export default FlowBuilder;
