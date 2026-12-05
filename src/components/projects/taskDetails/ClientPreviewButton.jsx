import React, { useState } from "react";
import { FiImage } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useMarkSentToClient } from "../../../api/hooks";
import SendToClientModal from "../../shared/SendToClientModal";

// For finished subtasks: add or change the small image the client sees on their
// Work page, without marking anything as "sent to client".
const ClientPreviewButton = ({ subtask }) => {
  const [isOpen, setIsOpen] = useState(false);
  const mutation = useMarkSentToClient();
  const hasPreview = Boolean(subtask.clientPreview?.url);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        title="The image the client sees for this work on their portal"
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          hasPreview
            ? "border-teal-200 bg-white text-teal-700 hover:bg-teal-50"
            : "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
        }`}
      >
        <FiImage className="h-3.5 w-3.5" />
        {hasPreview ? "Client preview" : "Add client preview"}
      </button>
      <SendToClientModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={subtask.title}
        isSent
        existingPreviewUrl={subtask.clientPreview?.url || ""}
        isSubmitting={mutation.isPending}
        onSubmit={({ previewUrl }) =>
          mutation.mutate(
            { itemId: subtask._id, isSubtask: true, previewUrl, previewOnly: true },
            {
              onSuccess: () => {
                toast.success("Preview saved");
                setIsOpen(false);
              },
              onError: (error) =>
                toast.error(error?.response?.data?.message || "Failed to save preview"),
            }
          )
        }
      />
    </>
  );
};

export default ClientPreviewButton;
