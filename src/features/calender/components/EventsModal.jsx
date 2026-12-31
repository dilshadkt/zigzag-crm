import React from "react";
import { IoClose } from "react-icons/io5";
import { FaGift } from "react-icons/fa";
import { MdSubdirectoryArrowRight } from "react-icons/md";
import CalendarEventItem from "./CalendarEventItem";
import { ActualWorkList } from "./ActualWork";

const DONE = ["completed", "approved", "client-approved"];

// What is due that day by its status now, main tasks and subtasks apart
const DueSummary = ({ label, items }) => {
  if (!items.length) return null;
  const count = (test) => items.filter(test).length;
  const parts = [
    [count((t) => DONE.includes(t.status)), "done"],
    [count((t) => t.status === "on-review"), "on review"],
    [count((t) => t.status === "re-work"), "in re-work"],
    [count((t) => t.status === "in-progress"), "in progress"],
    [count((t) => ["todo", "pending"].includes(t.status)), "to do"],
    [count((t) => ["on-hold", "paused"].includes(t.status)), "on hold"],
  ].filter(([n]) => n > 0);
  const toPublish = count((t) => t.isPublishPending);
  return (
    <p className="text-xs text-gray-600" data-testid="due-summary">
      <span className="font-semibold text-gray-800">
        {items.length} {label}
        {items.length === 1 ? "" : "s"} due:
      </span>{" "}
      {parts.map(([n, text]) => `${n} ${text}`).join(", ")}
      {toPublish > 0 && <span className="font-semibold text-purple-700"> · {toPublish} ready to publish</span>}
    </p>
  );
};

const EventsModal = ({
  isOpen,
  selectedDayData,
  onClose,
  calendarData,
  isEmployee,
  actual = null,
}) => {
  if (!isOpen || !selectedDayData) return null;

  const { projects, tasks, subtasks, birthdays, pastRounds = [], formattedDate } = selectedDayData;
  const totalEvents =
    projects.length + tasks.length + subtasks.length + birthdays.length + pastRounds.length;
  // Upcoming work pulled onto today is due on another day
  const due = (items) => items.filter((item) => !item.isCarriedTask);

  return (
    <div className="fixed inset-0 bg-black/45 bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div>
            <h2 className="text-lg font-bold text-gray-800">
              Events for {formattedDate}
            </h2>
            <div className="mt-1 flex flex-col gap-0.5">
              <DueSummary label="main task" items={due(tasks)} />
              <DueSummary label="subtask" items={due(subtasks)} />
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors"
          >
            <IoClose className="text-xl text-gray-500" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 overflow-y-auto max-h-[75vh]">
          <ActualWorkList day={actual} />

          {/* Birthdays Section */}
          {birthdays.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <FaGift className="text-purple-500" />
                Birthdays ({birthdays.length})
              </h4>
              <div className="flex flex-col gap-y-1">
                {birthdays.map((birthday, idx) => (
                  <CalendarEventItem
                    key={`modal-birthday-${idx}`}
                    type="birthday"
                    data={birthday}
                    isEmployee={isEmployee}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Projects Section */}
          {projects.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2">
                Project Deadlines ({projects.length})
              </h4>
              <div className="flex flex-col gap-y-1">
                {projects.map((project, idx) => (
                  <CalendarEventItem
                    key={`modal-project-${idx}`}
                    type="project"
                    data={project}
                    isEmployee={isEmployee}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Parent Tasks Section */}
          {tasks.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2">
                Task Due Dates ({tasks.length})
              </h4>
              <div className="flex flex-col gap-y-1">
                {tasks.map((task, idx) => (
                  <CalendarEventItem
                    showExtraDetails={true}
                    key={`modal-task-${idx}`}
                    type="task"
                    data={task}
                    isEmployee={isEmployee}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Subtasks Section */}
          {subtasks.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <MdSubdirectoryArrowRight className="text-green-600" />
                Subtask Due Dates ({subtasks.length})
              </h4>
              <div className="flex flex-col gap-y-1">
                {subtasks.map((subtask, idx) => (
                  <CalendarEventItem
                    showExtraDetails={true}
                    key={`modal-subtask-${idx}`}
                    type="subtask"
                    data={subtask}
                    isEmployee={isEmployee}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Work planned here before it was sent back; the same subtask, due on another day now */}
          {pastRounds.length > 0 && (
            <div className="mb-4" data-testid="past-rounds">
              <h4 className="text-sm font-medium text-gray-700">
                Planned here, later sent back for re-work ({pastRounds.length})
              </h4>
              <p className="mb-2 text-[11px] text-gray-500">
                The same subtasks, now on their re-work date. Not counted again.
              </p>
              <div className="flex flex-col gap-y-1">
                {pastRounds.map((round) => (
                  <CalendarEventItem
                    showExtraDetails={true}
                    key={`modal-round-${round._id}-${round.round}`}
                    type="pastRound"
                    data={round}
                    isEmployee={isEmployee}
                  />
                ))}
              </div>
            </div>
          )}

          {totalEvents === 0 && !actual?.items.length && (
            <div className="text-center py-8 text-gray-500">
              No events scheduled for this day
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EventsModal;
