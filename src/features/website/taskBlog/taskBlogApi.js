import { useQuery } from "@tanstack/react-query";
import apiClient from "../../../api/client";

// A blog written on a task for one of the company's own websites, posted to the
// site when an admin approves the task (crm-api services/website/taskBlog.js).

export const taskBlogApi = {
  get: async (taskId) => (await apiClient.get(`/website-blog/tasks/${taskId}`)).data,
  save: async ({ taskId, data, updatedAt }) =>
    (await apiClient.put(`/website-blog/tasks/${taskId}`, { data, updatedAt })).data,
  projectSites: async (projectId) => (await apiClient.get(`/website-blog/projects/${projectId}/sites`)).data,
};

/** Uploads one image for the task's blog and returns its public address. */
export const uploadTaskBlogImage = async (taskId, file) => {
  if (file.size > 10 * 1024 * 1024) throw new Error("The image is larger than 10 MB");
  const form = new FormData();
  form.append("image", file);
  const res = await apiClient.post(`/website-blog/tasks/${taskId}/uploads`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data.url;
};

export const taskBlogKey = (taskId) => ["task-website-blog", taskId];

export const useTaskBlog = (taskId, enabled) =>
  useQuery({
    queryKey: taskBlogKey(taskId),
    queryFn: () => taskBlogApi.get(taskId),
    enabled: Boolean(taskId) && enabled,
    // Never replaced under someone who is typing
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  });

/** The client's own websites (Settings > Integration), for "Post on website". */
export const useProjectSites = (projectId) =>
  useQuery({
    queryKey: ["project-websites", projectId],
    queryFn: () => taskBlogApi.projectSites(projectId),
    enabled: Boolean(projectId),
    select: (res) => res.sites || [],
    staleTime: 60_000,
  });
