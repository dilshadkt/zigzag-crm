export const OPEN_REPORT_EVENT = "daily-report:open";

/** Opens today's report over the page. The layout listens, as the page itself is covered once the shift ends. */
export const openTodaysReport = () => {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  window.dispatchEvent(new CustomEvent(OPEN_REPORT_EVENT, { detail: day }));
};
