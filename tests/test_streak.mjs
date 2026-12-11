import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const StreakEngine = require("../static/streak.js");

test("date arithmetic handles month and year boundaries cleanly", () => {
  assert.equal(StreakEngine.addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(StreakEngine.addDays("2024-03-01", -1), "2024-02-29");
  assert.equal(StreakEngine.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(StreakEngine.diffDays("2026-12-08", "2026-12-11"), 3);
});

test("computeStreakStats keeps yesterday streak alive when today is pending", () => {
  const logs = {
    "2026-12-08": { "track-study": { completed: true, minutes: 45 } },
    "2026-12-09": { "track-study": { completed: true, minutes: 60 } },
    "2026-12-10": { "track-study": { completed: true, minutes: 30 } },
  };
  const stats = StreakEngine.computeStreakStats(logs, {
    todayStr: "2026-12-11",
    dailyGoal: 1,
  });
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.longestStreak, 3);
  assert.equal(stats.todayCompleted, false);
  assert.equal(stats.atRisk, true);
  assert.equal(stats.totalMinutes, 135);
});

test("computeStreakStats extends streak when today is completed and computes longest separately", () => {
  const logs = {
    // Older 4-day streak
    "2026-11-01": { "track-study": { completed: true, minutes: 30 } },
    "2026-11-02": { "track-study": { completed: true, minutes: 30 } },
    "2026-11-03": { "track-study": { completed: true, minutes: 30 } },
    "2026-11-04": { "track-study": { completed: true, minutes: 30 } },
    // Current 2-day streak
    "2026-12-10": { "track-study": { completed: true, minutes: 50 } },
    "2026-12-11": { "track-study": { completed: true, minutes: 40 } },
  };
  const stats = StreakEngine.computeStreakStats(logs, {
    todayStr: "2026-12-11",
    dailyGoal: 1,
  });
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.longestStreak, 4);
  assert.equal(stats.todayCompleted, true);
  assert.equal(stats.atRisk, false);
  assert.equal(stats.totalActiveDays, 6);
  assert.equal(stats.completedThisWeek, 2);
});

test("computeStreakStats enforces dailyGoal and per-track filtering", () => {
  const logs = {
    "2026-12-10": {
      "track-study": { completed: true, minutes: 60 },
    },
    "2026-12-11": {
      "track-study": { completed: true, minutes: 60 },
      "track-deep-work": { completed: true, minutes: 90 },
    },
  };

  const overallGoal2 = StreakEngine.computeStreakStats(logs, {
    todayStr: "2026-12-11",
    dailyGoal: 2,
  });
  assert.equal(overallGoal2.currentStreak, 1);
  assert.equal(overallGoal2.totalActiveDays, 1);

  const studyOnly = StreakEngine.computeStreakStats(logs, {
    todayStr: "2026-12-11",
    trackId: "track-study",
  });
  assert.equal(studyOnly.currentStreak, 2);
  assert.equal(studyOnly.totalMinutes, 120);
});

test("buildHeatmapGrid returns requested weeks and marks today & levels", () => {
  const logs = {
    "2026-12-11": {
      "track-study": { completed: true, minutes: 60 },
      "track-deep-work": { completed: true, minutes: 90 },
    },
  };
  const grid = StreakEngine.buildHeatmapGrid(logs, {
    todayStr: "2026-12-11",
    weeks: 8,
    dailyGoal: 1,
  });
  assert.equal(grid.length, 8);
  assert.equal(grid[0].length, 7);

  const flat = grid.flat();
  const todayCell = flat.find((d) => d.date === "2026-12-11");
  assert.ok(todayCell);
  assert.equal(todayCell.isToday, true);
  assert.equal(todayCell.level, 4);
  assert.equal(todayCell.minutes, 150);
});
