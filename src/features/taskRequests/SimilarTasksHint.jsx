import React from "react";
import SimilarWork from "./SimilarWork";
import { useSimilarWork } from "./api";
import { useSettled } from "./utils";

/** Under the name in Add Task: tasks this client already has with such a name. Only a hint, never stops saving. */
const SimilarTasksHint = ({ title, project, taskCategory, month }) => {
  const isId = /^[a-f\d]{24}$/i;
  const name = String(title || "").trim();
  const work = useSettled(
    isId.test(project || "") && name.length >= 4
      ? { project, title: name, month: month || undefined, taskCategory: isId.test(taskCategory || "") ? taskCategory : undefined }
      : null
  );
  const { data } = useSimilarWork(work);
  if (!work) return null;
  const strong = (data || []).filter((m) => m.level !== "possible");
  return <SimilarWork matches={strong} compact title="A task like this may already exist" />;
};

export default SimilarTasksHint;
