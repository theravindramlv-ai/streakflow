(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.StreakEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatDateLocal(dateObj) {
    const d = dateObj || new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseDateUTC(dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  }

  function addDays(dateStr, deltaDays) {
    const ms = parseDateUTC(dateStr) + deltaDays * 86400000;
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }

  function diffDays(fromStr, toStr) {
    return Math.round((parseDateUTC(toStr) - parseDateUTC(fromStr)) / 86400000);
  }

  function getDaySummary(dayLog, trackId = null, allowedTrackIds = null) {
    if (!dayLog || typeof dayLog !== "object") {
      return { completedCount: 0, minutes: 0, notes: [] };
    }
    if (trackId) {
      const entry = dayLog[trackId];
      if (!entry) return { completedCount: 0, minutes: 0, notes: [] };
      return {
        completedCount: entry.completed ? 1 : 0,
        minutes: Number(entry.minutes || 0),
        notes: entry.note ? [{ trackId, note: entry.note }] : [],
      };
    }

    let completedCount = 0;
    let minutes = 0;
    const notes = [];
    for (const [id, entry] of Object.entries(dayLog)) {
      if (allowedTrackIds && !allowedTrackIds.has(id)) continue;
      if (!entry || typeof entry !== "object") continue;
      if (entry.completed) completedCount += 1;
      minutes += Number(entry.minutes || 0);
      if (entry.note) notes.push({ trackId: id, note: entry.note });
    }
    return { completedCount, minutes, notes };
  }

  function isDateActive(logs, dateStr, { trackId = null, dailyGoal = 1, allowedTrackIds = null } = {}) {
    const summary = getDaySummary(logs?.[dateStr], trackId, allowedTrackIds);
    const goal = trackId ? 1 : Math.max(1, Number(dailyGoal || 1));
    return summary.completedCount >= goal;
  }

  function computeStreakStats(logs = {}, options = {}) {
    const todayStr = options.todayStr || formatDateLocal(new Date());
    const trackId = options.trackId || null;
    const dailyGoal = trackId ? 1 : Math.max(1, Number(options.dailyGoal || 1));
    const allowedTrackIds = options.allowedTrackIds || null;

    const allDates = Object.keys(logs)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= todayStr)
      .sort();

    const activeDates = allDates.filter((d) =>
      isDateActive(logs, d, { trackId, dailyGoal, allowedTrackIds })
    );

    let totalMinutes = 0;
    for (const d of allDates) {
      totalMinutes += getDaySummary(logs[d], trackId, allowedTrackIds).minutes;
    }

    // Longest streak across all active dates
    let longestStreak = 0;
    let run = 0;
    let prev = null;
    for (const d of activeDates) {
      if (prev && diffDays(prev, d) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > longestStreak) longestStreak = run;
      prev = d;
    }

    const activeSet = new Set(activeDates);
    const todayCompleted = activeSet.has(todayStr);
    const yesterdayStr = addDays(todayStr, -1);

    // Current streak stays alive if yesterday was completed and today is pending
    let currentStreak = 0;
    let cursor = todayCompleted ? todayStr : activeSet.has(yesterdayStr) ? yesterdayStr : null;
    while (cursor && activeSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }

    let completedThisWeek = 0;
    for (let i = 0; i < 7; i++) {
      if (activeSet.has(addDays(todayStr, -i))) {
        completedThisWeek += 1;
      }
    }

    return {
      currentStreak,
      longestStreak,
      todayCompleted,
      atRisk: currentStreak > 0 && !todayCompleted,
      totalActiveDays: activeDates.length,
      totalMinutes,
      completedThisWeek,
      lastActiveDate: activeDates.length > 0 ? activeDates[activeDates.length - 1] : null,
    };
  }

  function buildHeatmapGrid(logs = {}, options = {}) {
    const todayStr = options.todayStr || formatDateLocal(new Date());
    const weeks = Math.max(4, Number(options.weeks || 20));
    const dailyGoal = Math.max(1, Number(options.dailyGoal || 1));
    const trackId = options.trackId || null;
    const allowedTrackIds = options.allowedTrackIds || null;

    // Align grid end to the end of the current week (Saturday) or start on Sunday
    const [y, m, d] = todayStr.split("-").map(Number);
    const todayUtc = new Date(Date.UTC(y, m - 1, d));
    const todayDow = todayUtc.getUTCDay(); // 0=Sun..6=Sat
    const startDate = addDays(todayStr, -((weeks - 1) * 7 + todayDow));

    const columns = [];
    for (let w = 0; w < weeks; w++) {
      const days = [];
      for (let dow = 0; dow < 7; dow++) {
        const dateStr = addDays(startDate, w * 7 + dow);
        const isFuture = dateStr > todayStr;
        const summary = isFuture
          ? { completedCount: 0, minutes: 0, notes: [] }
          : getDaySummary(logs?.[dateStr], trackId, allowedTrackIds);

        let level = 0;
        if (!isFuture && summary.completedCount > 0) {
          if (trackId) {
            level = summary.minutes >= 60 ? 4 : summary.minutes >= 30 ? 3 : 2;
          } else {
            const ratio = summary.completedCount / dailyGoal;
            if (ratio >= 2 || summary.completedCount >= 4) level = 4;
            else if (ratio >= 1.5 || summary.completedCount === 3) level = 3;
            else if (ratio >= 1) level = 2;
            else level = 1;
          }
        }
        days.push({
          date: dateStr,
          isFuture,
          isToday: dateStr === todayStr,
          completedCount: summary.completedCount,
          minutes: summary.minutes,
          notes: summary.notes,
          level,
        });
      }
      columns.push(days);
    }
    return columns;
  }

  return {
    formatDateLocal,
    addDays,
    diffDays,
    getDaySummary,
    isDateActive,
    computeStreakStats,
    buildHeatmapGrid,
  };
});
