// Mirrors crm-api/utils/clientRounds.js.
const time = (value) => {
  const t = value ? new Date(value).getTime() : 0;
  return Number.isNaN(t) ? 0 : t;
};

// The last time the work itself changed: sent back for rework, or a new link.
const lastWorkChangeAt = (item) =>
  Math.max(
    0,
    ...(item?.reworkHistory || []).map((e) => time(e?.changedAt)),
    ...(item?.workLinkHistory || []).map((e) => time(e?.submittedAt))
  );

// Ready again (internally approved) but the client has not been sent this version.
export const needsResend = (item) =>
  Boolean(item?.sentToClientAt) &&
  item.status === "approved" &&
  lastWorkChangeAt(item) > time(item.sentToClientAt);

/*
 * The client's answer that applies to the work as it is now. While the item is
 * waiting on the client (status "approved"), an answer given before the latest
 * change or the latest send is about an older version and no longer counts.
 */
export const getCurrentClientReview = (item) => {
  const review = item?.clientReview;
  const decidedAt = time(review?.decidedAt);
  if (!review?.decision) return null;
  if (item.status !== "approved" || !decidedAt) return review;

  return Math.max(lastWorkChangeAt(item), time(item.sentToClientAt)) > decidedAt
    ? null
    : review;
};

// Also covers a change made without a formal rework, e.g. the file was edited
// in place and the link stayed the same.
export const canSendAgain = (item) =>
  Boolean(item?.sentToClientAt) &&
  item.status === "approved" &&
  (needsResend(item) || getCurrentClientReview(item)?.decision === "changes");
