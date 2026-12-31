// What a day shows when several leave requests of one person touch it.
// Same rule as crm-api services/attendance/leaveDays.js: approved leave wins over
// a pending, moved, rejected or cancelled request for the same day, and two
// approved halves are a full day.
const RANK = { approved: 0, pending: 1, modified_out: 2, rejected: 3, cancelled: 4 };
const rankOf = (entry) => RANK[entry.status] ?? 5;

export const strongestPerDay = (entries = []) => {
  const byDay = new Map();
  entries.forEach((entry) => {
    const kept = byDay.get(entry.date);
    if (!kept || rankOf(entry) < rankOf(kept)) {
      byDay.set(entry.date, entry);
      return;
    }
    const otherHalf =
      rankOf(entry) === rankOf(kept) && kept.isHalfDay && (!entry.isHalfDay || entry.halfDayType !== kept.halfDayType);
    if (otherHalf) byDay.set(entry.date, { ...kept, isHalfDay: false, halfDayType: null });
  });
  return [...byDay.values()];
};
