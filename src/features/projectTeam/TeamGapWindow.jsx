import { useState } from "react";
import toast from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import apiClient from "../../api/client";
import Modal from "../../components/shared/modal";
import WorkList from "./WorkList";

const isDesktop = typeof window !== "undefined" && window.desktop;

/** Dashboard: someone has open work in a project whose team they are not in. */
const TeamGapWindow = ({ item, onClose }) => {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);

  const add = async () => {
    setSaving(true);
    try {
      await apiClient.post(`/projects/${item.projectId}/team`, { userIds: [item.userId] });
      queryClient.invalidateQueries({ queryKey: ["projectDetails"] });
      toast.success(`${item.name} added to ${item.projectName}`);
      onClose();
    } catch (error) {
      toast.error(error?.message || "Could not add them to the team");
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`${item.name} is not in the team`}>
      <div data-testid="team-gap-window">
        <p className="text-[13px] leading-snug text-gray-600">
          They have {item.total} open {item.total === 1 ? "item" : "items"} in {item.projectName}. Add them to the team, or
          open a task to give it to someone else.
        </p>
        <div className="mt-3 rounded-2xl border border-gray-100 bg-gray-50 p-3">
          <WorkList
            work={item.work}
            total={item.total}
            shown={20}
            linkFor={(taskId) => `${isDesktop ? "#" : ""}/projects/${item.projectId}/${taskId}`}
          />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-200 px-4 py-2 text-[13px] font-semibold text-gray-700 hover:bg-gray-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={add}
            disabled={saving}
            className="rounded-xl bg-[#3F8CFF] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#2f7be8] disabled:opacity-50"
            data-testid="team-gap-add"
          >
            {saving ? "Adding…" : "Add to team"}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default TeamGapWindow;
