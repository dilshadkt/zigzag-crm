import React, { useState } from "react";
import { useParams } from "react-router-dom";
import {
  useGetTaskById,
  useUpdateTaskById,
  useGetAllEmployees,
  useCompanyProjects,
  useGetSubTasksByParentTask,
} from "../../api/hooks";
import { useAuth } from "../../hooks/useAuth";
import { uploadSingleFile } from "../../api/service";
import AddTask from "../../components/projects/addTask";
import TaskDetails from "../../components/projects/taskDetails";
import TaskInfo from "../../components/projects/taskInfo";
import { processAttachments, cleanTaskData } from "../../lib/attachmentUtils";

const TaskDetailPage = () => {
  const { taskId } = useParams();
  const { user } = useAuth();
  const [showModalTask, setShowModalTask] = useState(false);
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

  // Check if task has a project
  const hasProject = !!taskDetails?.project;

  // Fetch all employees if task doesn't have a project
  const { data: allEmployeesData } = useGetAllEmployees(!hasProject);

  // Fetch all projects for project selection
  const { data: projectsData } = useCompanyProjects(user?.company);

  // Get teams based on whether task has a project or not
  const teams = hasProject
    ? taskDetails?.teams
    : allEmployeesData?.employees || [];
  const handleTaskEdit = async (values, { setSubmitting }) => {
    try {
      const updatedValues = cleanTaskData(values);

      const proccesedValue = await processAttachments(
        values?.attachments,
        uploadSingleFile
      );
      updatedValues.attachments = proccesedValue;
      mutate(updatedValues);
    } catch (error) {
      console.error("Error submitting form:", error);
    } finally {
      setSubmitting(false);
    }
  };

  // loading shimmer
  if (isLoading) {
    return (
      <section className="col-span-4 overflow-hidden grid grid-cols-1 md:grid-cols-4 gap-y-3 md:gap-y-0">
        <div className="col-span-1 md:col-span-3 bg-white rounded-3xl md:mr-5 flex flex-col min-h-[120px]"></div>
        <div className="hidden md:flex col-span-1 bg-white rounded-3xl px-2 justify-between py-5 flex-col"></div>
      </section>
    );
  }

  if (!taskDetails) {
    return (
      <section className="col-span-4 flex flex-col items-center justify-center gap-3 py-24 text-center">
        <h2 className="text-lg font-semibold text-gray-800">This task no longer exists</h2>
        <p className="max-w-sm text-sm text-gray-500">
          It may have been deleted, or the link is old.
        </p>
      </section>
    );
  }

  return (
    <section className="col-span-4 h-full overflow-y-auto md:overflow-hidden grid grid-cols-1 md:grid-cols-4 gap-y-3 md:gap-y-0">
      <TaskDetails
        setShowModalTask={setShowModalTask}
        taskDetails={taskDetails}
        teams={teams}
        computedProgress={computedProgress}
      />
      {/* task info */}
      <TaskInfo
        taskDetails={taskDetails}
        teams={teams}
        computedProgress={computedProgress}
        subTasks={subTasks}
      />
      {/* add task modal */}
      <AddTask
        isEdit={true}
        isOpen={showModalTask}
        onSubmit={handleTaskEdit}
        isLoading={isUpdating}
        setShowModalTask={setShowModalTask}
        teams={teams}
        initialValues={taskDetails}
        editShootCategory={
          [taskDetails?.taskCategory, ...subTasks.map((sub) => sub?.taskCategory)].find(
            (category) => category && typeof category === "object" && category.coversWork
          ) || null
        }
        selectedMonth={taskDetails?.taskMonth}
        showProjectSelection={!hasProject} // Enable project selection for tasks without projects
        projects={projectsData || []}
      />
    </section>
  );
};

export default TaskDetailPage;
