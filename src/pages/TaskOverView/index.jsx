import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTaskById,
  useUpdateTaskById,
  useGetSubTasksByParentTask,
} from "../../api/hooks";
import { uploadSingleFile, updateSubTaskById } from "../../api/service";
import AddTask from "../../components/projects/addTask";
import TaskDetails from "../../components/projects/taskDetails";
import TaskInfo from "../../components/projects/taskInfo";
import { useProject } from "../../hooks/useProject";
import { processAttachments, cleanTaskData } from "../../lib/attachmentUtils";

import TaskOverViewShimmer from "./TaskOverViewShimmer";

const TaskOverView = () => {
  const { taskId, projectId } = useParams();
  const queryClient = useQueryClient();
  const [showModalTask, setShowModalTask] = useState(false);
  const { activeProject: selectProject } = useProject();
  const { data: taskDetails, isLoading } = useGetTaskById(taskId);
  const { data: subTasks = [] } = useGetSubTasksByParentTask(taskId);
  const { mutate, isPending: isUpdating } = useUpdateTaskById(taskId, () => setShowModalTask(false));

  const computedProgress = React.useMemo(() => {
    if (!subTasks || subTasks.length === 0) return 0;
    const completedSubtasks = subTasks.filter((t) =>
      ["completed", "approved", "client-approved"].includes(
        t.status?.toLowerCase()
      )
    );
    return Math.round((completedSubtasks.length / subTasks.length) * 100);
  }, [subTasks]);

  const handleTaskEdit = async (values, { setSubmitting }) => {
    try {
      const updatedValues = cleanTaskData(values);

      const proccesedValue = await processAttachments(
        values?.attachments,
        uploadSingleFile
      );
      updatedValues.attachments = proccesedValue;
      mutate(updatedValues);

      if (updatedValues.status === "on-hold") {
        const uncompletedSubTasks = subTasks.filter(
          (t) =>
            !["completed", "approved", "client-approved"].includes(
              t.status?.toLowerCase()
            )
        );

        if (uncompletedSubTasks.length > 0) {
          await Promise.all(
            uncompletedSubTasks.map((st) =>
              updateSubTaskById(st._id, { status: "on-hold" })
            )
          );
          queryClient.invalidateQueries(["subTasksByParentTask", taskId]);
        }
      }
    } catch (error) {
      console.error("Error submitting form:", error);
    } finally {
      setSubmitting(false);
    }
  };
  // loading shimmer
  if (isLoading) {
    return <TaskOverViewShimmer />;
  }

  // The task was deleted (or never existed, e.g. an old link): say so instead of
  // letting the page below crash on missing data.
  if (!taskDetails) {
    return (
      <section
        className="col-span-4 flex flex-col items-center justify-center gap-3 py-24 text-center"
        data-testid="task-not-found"
      >
        <h2 className="text-lg font-semibold text-gray-800">This task no longer exists</h2>
        <p className="max-w-sm text-sm text-gray-500">
          It may have been deleted, or the link is old. Nothing here needs your attention.
        </p>
        <Link
          to={projectId ? `/projects/${projectId}` : "/projects"}
          className="rounded-xl bg-[#3F8CFF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2f7be8]"
        >
          {projectId ? "Back to the project" : "Back to projects"}
        </Link>
      </section>
    );
  }

  return (
    <section className="col-span-4  gap-y-6 md:gap-y-0 md:overflow-hidden
     grid grid-cols-1 md:grid-cols-4">
      <TaskDetails
        setShowModalTask={setShowModalTask}
        taskDetails={taskDetails}
        teams={taskDetails?.teams}
        computedProgress={computedProgress}
      />
      {/* task info  */}
      <TaskInfo
        taskDetails={taskDetails}
        computedProgress={computedProgress}
        subTasks={subTasks}
      />
      {/* add task modal  */}
      <AddTask
        isEdit={true}
        isOpen={showModalTask}
        onSubmit={handleTaskEdit}
        isLoading={isUpdating}
        setShowModalTask={setShowModalTask}
        selectedProject={selectProject}
        teams={taskDetails?.teams}
        initialValues={{
          ...taskDetails,
          startDate: taskDetails?.startDate ? new Date(taskDetails.startDate).toISOString().split("T")[0] : "",
          dueDate: taskDetails?.dueDate ? new Date(taskDetails.dueDate).toISOString().split("T")[0] : "",
          subtasks: subTasks.map((st) => ({
            ...st,
            taskName: st.title || st.taskName,
            assignee:
              typeof st.assignedTo?.[0] === "object"
                ? st.assignedTo[0]?._id
                : st.assignedTo?.[0] || st.assignee,
            startDate: st.startDate
              ? new Date(st.startDate).toISOString().split("T")[0]
              : "",
            dueDate: st.dueDate
              ? new Date(st.dueDate).toISOString().split("T")[0]
              : "",
          })),
        }}
        selectedMonth={taskDetails?.taskMonth}
        showProjectSelection={false}
      />
    </section>
  );
};

export default TaskOverView;
