const time = (value) => {
  const t = value ? new Date(value).getTime() : 0;
  return Number.isNaN(t) ? 0 : t;
};

/*
 * The client's answer that applies to the work as it is now. Once the team has
 * sent the item back for rework or submitted new work after the answer, and it
 * is waiting on the client again (status "approved"), the old answer no longer
 * counts: the client has not seen this version. Mirrors the portal API.
 */
export const getCurrentClientReview = (item) => {
  const review = item?.clientReview;
  const decidedAt = time(review?.decidedAt);
  if (!review?.decision) return null;
  if (item.status !== "approved" || !decidedAt) return review;

  const lastRework = Math.max(0, ...(item.reworkHistory || []).map((e) => time(e?.changedAt)));
  const lastWork = Math.max(0, ...(item.workLinkHistory || []).map((e) => time(e?.submittedAt)));
  return Math.max(lastRework, lastWork) > decidedAt ? null : review;
};
