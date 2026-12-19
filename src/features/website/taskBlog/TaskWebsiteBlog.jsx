import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { FiAlertCircle, FiCheckCircle, FiChevronDown, FiChevronRight, FiExternalLink, FiGlobe } from "react-icons/fi";
import { WebsiteContext } from "../context";
import FieldRenderer from "../components/FieldRenderer";
import { formValues, toData } from "../formValues";
import { errorMessage } from "../../accounts/utils/format";
import { Spinner, btnPrimary } from "../../accounts/components/ui";
import { taskBlogApi, taskBlogKey, uploadTaskBlogImage, useTaskBlog } from "./taskBlogApi";

const when = (value) =>
  value
    ? new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";

/** Neighbouring fields of the same section share a block, as in Websites. */
const toSections = (fields) =>
  fields.reduce((sections, field) => {
    const title = field.section || "Article";
    const last = sections[sections.length - 1];
    if (last?.title === title) last.fields.push(field);
    else sections.push({ title, fields: [field] });
    return sections;
  }, []);

const Form = ({ taskId, blog }) => {
  const queryClient = useQueryClient();
  const fields = blog.type.fields;
  const [initial, setInitial] = useState(() => formValues(fields, blog.data));
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");
  const [savedAt, setSavedAt] = useState(blog.updatedAt);
  const readOnly = !blog.canWrite;
  const dirty = JSON.stringify(toData(values)) !== JSON.stringify(toData(initial));

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Stable, so the article editor is not rebuilt (and reset) on every render
  const upload = useCallback((file) => uploadTaskBlogImage(taskId, file), [taskId]);
  const context = useMemo(
    () => ({ permissions: { manageContent: !readOnly }, sites: [], types: {}, uploadsReady: blog.uploadsReady, upload }),
    [readOnly, blog.uploadsReady, upload]
  );

  const save = async () => {
    if (readOnly || saving || !dirty) return;
    setSaving(true);
    setFailure("");
    try {
      const next = await taskBlogApi.save({ taskId, data: toData(values), updatedAt: savedAt });
      // Keep what is on screen (the editor holds it); only the saved copy moves on
      setInitial(values);
      setSavedAt(next.updatedAt);
      queryClient.setQueryData(taskBlogKey(taskId), { ...next, data: toData(values) });
      toast.success("Blog saved");
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <WebsiteContext.Provider value={context}>
      <div className="space-y-4">
        {failure && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {failure}
          </p>
        )}
        {toSections(fields).map((section) => (
          <div key={section.title} className="space-y-4">
            {section.title !== "Article" && (
              <p className="border-t border-gray-100 pt-3 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {section.title}
              </p>
            )}
            {section.fields.map((field) => (
              <FieldRenderer
                key={field.key}
                field={field}
                value={values[field.key]}
                onChange={(v) => setValues((current) => ({ ...current, [field.key]: v }))}
                disabled={readOnly}
                siteId={blog.site._id}
              />
            ))}
          </div>
        ))}
        {!readOnly && (
          <div className="flex flex-wrap items-center justify-end gap-3">
            <span className="text-[11px] text-gray-400">
              {dirty ? "Unsaved changes" : savedAt ? `Saved ${when(savedAt)}` : ""}
            </span>
            <button type="button" className={btnPrimary} disabled={saving || !dirty} onClick={save}>
              {saving ? "Saving…" : "Save blog"}
            </button>
          </div>
        )}
      </div>
    </WebsiteContext.Provider>
  );
};

const Summary = ({ blog }) => {
  if (blog.entry) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
        <FiCheckCircle className="h-3 w-3" /> On the website
      </span>
    );
  }
  if (blog.missing?.length) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
        <FiAlertCircle className="h-3 w-3" /> Not ready
      </span>
    );
  }
  return (
    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">Ready for approval</span>
  );
};

/**
 * The blog box on a task that posts to one of the company's websites. Shown
 * only when the task has a website (recurring work with "Post on website").
 */
const TaskWebsiteBlog = ({ taskDetails }) => {
  const taskId = taskDetails?._id;
  const hasSite = Boolean(taskDetails?.websiteBlog?.site);
  const { data: blog, isLoading, isError, error, refetch } = useTaskBlog(taskId, hasSite);
  // Open while it is being written; once posted it starts folded away
  const [openChoice, setOpen] = useState(null);
  const queryClient = useQueryClient();

  // Approving the task posts the blog: read the box again when the status moves
  useEffect(() => {
    if (hasSite) queryClient.invalidateQueries({ queryKey: taskBlogKey(taskId) });
  }, [taskDetails?.status, hasSite, taskId, queryClient]);

  if (!hasSite) return null;
  const open = openChoice ?? !blog?.entry;
  const Chevron = open ? FiChevronDown : FiChevronRight;

  return (
    <section aria-label="Website blog" className="mt-3 rounded-xl border border-gray-200 bg-white">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-left"
        >
          <Chevron className="h-4 w-4 text-gray-400" />
          <FiGlobe className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-semibold text-gray-800">Website blog</span>
          {blog && <span className="text-xs text-gray-500">· {blog.site.name}</span>}
          {blog && <Summary blog={blog} />}
        </button>
        {blog?.entry && (
          <Link
            to={`/website/${blog.site._id}/${blog.type.key}/${blog.entry}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            Open in Websites <FiExternalLink className="h-3 w-3" />
          </Link>
        )}
      </div>

      {open && (
        <div className="border-t border-gray-100 px-4 py-4">
          {isLoading && <Spinner label="Loading blog" />}
          {isError && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-red-600">
              {errorMessage(error, "The blog could not be loaded")}
              <button type="button" className="font-semibold text-blue-600 hover:underline" onClick={() => refetch()}>
                Try again
              </button>
            </div>
          )}
          {blog && (
            <>
              {blog.entry ? (
                <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  Posted to {blog.site.name} {when(blog.publishedAt)}
                  {blog.publishedBy && ` when ${blog.publishedBy} approved the task`}. Changes are made in Websites &gt; Blogs now.
                </p>
              ) : (
                <p className="mb-4 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
                  Write the blog here. It is not on the website until an admin sets this task to{" "}
                  <strong>Approved</strong>; then it is posted to {blog.site.name} automatically.
                  {blog.missing?.length > 0 && (
                    <span className="mt-1 block text-amber-700">Still needed before approval: {blog.missing.join(", ")}.</span>
                  )}
                  {!blog.canWrite && <span className="mt-1 block">Only the people on this task can write it.</span>}
                </p>
              )}
              {/* A save or a reload starts the form again from the stored copy */}
              <Form key={`${blog.entry || ""}`} taskId={taskId} blog={blog} />
            </>
          )}
        </div>
      )}
    </section>
  );
};

export default TaskWebsiteBlog;
