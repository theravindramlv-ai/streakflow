(function () {
  "use strict";

  const {
    formatDateLocal,
    addDays,
    diffDays,
    getDaySummary,
    computeStreakStats,
    buildHeatmapGrid,
  } = window.StreakEngine;

  const LOCAL_BACKUP_KEY = "streakflow_local_cache_v1";

  const ICONS = {
    moon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
    sun: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    check: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    plus: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    note: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    pencil: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    play: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5Z" fill="currentColor" stroke="none"/></svg>',
    pause: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h3v16H8zM13 4h3v16h-3z" fill="currentColor" stroke="none"/></svg>',
    flame: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.6 2.2c.4 3.2-1.5 4.9-3 6.6-1.5 1.8-2.8 3.6-2.8 6.2A5.9 5.9 0 0 0 12.7 21a5.7 5.7 0 0 0 5.9-5.8c0-3.6-2.3-5.7-3.6-7.6-.5 1.1-1.2 1.8-2 2.3.4-2.7 0-5.5-.4-7.7Z"/></svg>',
  };

  const appState = {
    data: null,
    standalone: false,
    selectedDate: formatDateLocal(new Date()),
    categoryFilter: "All",
    heatmapTrackId: "",
    heatmapWeeks: 52,
    timer: {
      presetMinutes: 25,
      mode: "countdown", // "countdown" | "stopwatch"
      remainingSeconds: 25 * 60,
      elapsedSeconds: 0,
      running: false,
      intervalId: null,
    },
  };

  const el = {
    workspaceSubtitle: document.getElementById("workspaceSubtitle"),
    selectedDateInput: document.getElementById("selectedDateInput"),
    dateRelativeBadge: document.getElementById("dateRelativeBadge"),
    prevDayBtn: document.getElementById("prevDayBtn"),
    nextDayBtn: document.getElementById("nextDayBtn"),
    jumpTodayBtn: document.getElementById("jumpTodayBtn"),
    newTrackBtn: document.getElementById("newTrackBtn"),
    settingsBtn: document.getElementById("settingsBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),

    heroFlame: document.getElementById("heroFlame"),
    overallCurrentStreak: document.getElementById("overallCurrentStreak"),
    heroStreakStatus: document.getElementById("heroStreakStatus"),
    selectedDayGoalLabel: document.getElementById("selectedDayGoalLabel"),
    selectedDayGoalCount: document.getElementById("selectedDayGoalCount"),
    dailyGoalProgress: document.getElementById("dailyGoalProgress"),
    overallLongestStreak: document.getElementById("overallLongestStreak"),
    totalActiveDaysMeta: document.getElementById("totalActiveDaysMeta"),
    weeklyConsistency: document.getElementById("weeklyConsistency"),
    weeklyConsistencyMeta: document.getElementById("weeklyConsistencyMeta"),
    totalLoggedTime: document.getElementById("totalLoggedTime"),
    selectedDayTimeMeta: document.getElementById("selectedDayTimeMeta"),

    categoryFilters: document.getElementById("categoryFilters"),
    tracksList: document.getElementById("tracksList"),
    tracksHeading: document.getElementById("tracksHeading"),

    timerTrackSelect: document.getElementById("timerTrackSelect"),
    timerModeBadge: document.getElementById("timerModeBadge"),
    timerDial: document.getElementById("timerDial"),
    timerDisplay: document.getElementById("timerDisplay"),
    timerStartPauseBtn: document.getElementById("timerStartPauseBtn"),
    timerResetBtn: document.getElementById("timerResetBtn"),
    timerLogBtn: document.getElementById("timerLogBtn"),

    heatmapTrackFilter: document.getElementById("heatmapTrackFilter"),
    heatmapRangePills: document.getElementById("heatmapRangePills"),
    heatmapMonths: document.getElementById("heatmapMonths"),
    heatmapSummaryText: document.getElementById("heatmapSummaryText"),
    heatmapGrid: document.getElementById("heatmapGrid"),
    heatmapHoverInfo: document.getElementById("heatmapHoverInfo"),
    notesFeed: document.getElementById("notesFeed"),

    trackModal: document.getElementById("trackModal"),
    trackModalTitle: document.getElementById("trackModalTitle"),
    trackForm: document.getElementById("trackForm"),
    trackIdInput: document.getElementById("trackIdInput"),
    trackNameInput: document.getElementById("trackNameInput"),
    trackCategoryInput: document.getElementById("trackCategoryInput"),
    trackIconInput: document.getElementById("trackIconInput"),
    trackMinutesInput: document.getElementById("trackMinutesInput"),
    trackColorInput: document.getElementById("trackColorInput"),
    trackTargetLabelInput: document.getElementById("trackTargetLabelInput"),
    deleteTrackBtn: document.getElementById("deleteTrackBtn"),

    checkinModal: document.getElementById("checkinModal"),
    checkinForm: document.getElementById("checkinForm"),
    checkinTrackId: document.getElementById("checkinTrackId"),
    checkinDate: document.getElementById("checkinDate"),
    checkinBanner: document.getElementById("checkinBanner"),
    checkinCompletedInput: document.getElementById("checkinCompletedInput"),
    checkinDateLabel: document.getElementById("checkinDateLabel"),
    checkinMinutesInput: document.getElementById("checkinMinutesInput"),
    checkinNoteInput: document.getElementById("checkinNoteInput"),

    settingsModal: document.getElementById("settingsModal"),
    settingsForm: document.getElementById("settingsForm"),
    settingsNameInput: document.getElementById("settingsNameInput"),
    settingsGoalInput: document.getElementById("settingsGoalInput"),
    exportBackupBtn: document.getElementById("exportBackupBtn"),
    backupStorageNote: document.getElementById("backupStorageNote"),
    importBackupInput: document.getElementById("importBackupInput"),

    toastContainer: document.getElementById("toastContainer"),
  };

  function formatMinutes(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes || 0));
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }

  function showToast(message, type = "info") {
    const item = document.createElement("div");
    item.className = `toast ${type}`;
    item.textContent = message;
    el.toastContainer.appendChild(item);
    setTimeout(() => item.remove(), 3200);
  }

  function saveLocalCache(state) {
    try {
      localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function createDefaultState() {
    const today = formatDateLocal(new Date());
    return {
      version: 1,
      settings: {
        userName: "My Workspace",
        dailyGoal: 1,
        theme: "dark",
      },
      tracks: [
        {
          id: "track-study",
          name: "Study",
          category: "Learning",
          icon: "📚",
          color: "#6366f1",
          targetLabel: "60 min",
          targetMinutes: 60,
          archived: false,
          createdAt: today,
        },
        {
          id: "track-deep-work",
          name: "Deep Work",
          category: "Work",
          icon: "💻",
          color: "#10b981",
          targetLabel: "90 min",
          targetMinutes: 90,
          archived: false,
          createdAt: today,
        },
        {
          id: "track-practice",
          name: "Practice & Projects",
          category: "Skills",
          icon: "⚡",
          color: "#f59e0b",
          targetLabel: "45 min",
          targetMinutes: 45,
          archived: false,
          createdAt: today,
        },
        {
          id: "track-reading",
          name: "Reading",
          category: "Growth",
          icon: "📖",
          color: "#ec4899",
          targetLabel: "20 min",
          targetMinutes: 20,
          archived: false,
          createdAt: today,
        },
      ],
      logs: {},
    };
  }

  async function apiRequest(url, options = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("Non-JSON response");
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Request failed");
    }
    return data;
  }

  async function mutateState(url, options, localMutator) {
    if (!appState.standalone) {
      return apiRequest(url, options);
    }
    const nextState = localMutator(structuredClone(appState.data)) || appState.data;
    saveLocalCache(nextState);
    return { state: nextState };
  }

  async function loadInitialState() {
    try {
      const state = await apiRequest("./api/state");
      appState.standalone = false;
      appState.data = state;
      saveLocalCache(state);
    } catch (_) {
      appState.standalone = true;
      const cached = localStorage.getItem(LOCAL_BACKUP_KEY);
      if (cached) {
        appState.data = JSON.parse(cached);
      } else {
        appState.data = createDefaultState();
        saveLocalCache(appState.data);
      }
      if (el.backupStorageNote) {
        el.backupStorageNote.textContent =
          "Data is saved automatically in this browser. Use Export JSON to back up or transfer between devices.";
      }
    }
    applyTheme(appState.data.settings?.theme || "dark");
    renderAll();
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    el.themeToggleBtn.innerHTML = theme === "dark" ? ICONS.moon : ICONS.sun;
    el.themeToggleBtn.title = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  }

  function getActiveTracks() {
    return (appState.data?.tracks || []).filter((t) => !t.archived);
  }

  function getRelativeDateLabel(dateStr) {
    const todayStr = formatDateLocal(new Date());
    const delta = diffDays(todayStr, dateStr);
    if (delta === 0) return "Today";
    if (delta === -1) return "Yesterday";
    if (delta === 1) return "Tomorrow";
    if (delta < 0) return `${Math.abs(delta)}d ago`;
    return `In ${delta}d`;
  }

  function renderTopBar() {
    const settings = appState.data.settings || {};
    el.workspaceSubtitle.textContent = `${settings.userName || "My Workspace"} • Daily Work & Study Tracker`;
    el.selectedDateInput.value = appState.selectedDate;
    el.selectedDateInput.max = formatDateLocal(new Date());
    el.dateRelativeBadge.textContent = getRelativeDateLabel(appState.selectedDate);
    el.nextDayBtn.disabled = appState.selectedDate >= formatDateLocal(new Date());
  }

  function renderHeroStats() {
    const logs = appState.data.logs || {};
    const tracks = getActiveTracks();
    const activeIds = new Set(tracks.map((t) => t.id));
    const dailyGoal = Math.max(1, Number(appState.data.settings?.dailyGoal || 1));
    const todayStr = formatDateLocal(new Date());

    const stats = computeStreakStats(logs, {
      todayStr,
      dailyGoal,
      allowedTrackIds: activeIds,
    });

    el.overallCurrentStreak.textContent = String(stats.currentStreak);
    el.overallLongestStreak.textContent = String(stats.longestStreak);
    el.totalActiveDaysMeta.textContent = `${stats.totalActiveDays} active ${stats.totalActiveDays === 1 ? "day" : "days"} total`;
    el.weeklyConsistency.textContent = String(stats.completedThisWeek);
    el.weeklyConsistencyMeta.textContent =
      stats.completedThisWeek >= 5 ? "Strong consistency this week!" : "Show up today to build momentum";
    el.totalLoggedTime.textContent = formatMinutes(stats.totalMinutes);

    el.heroFlame.classList.toggle("lit", stats.todayCompleted || stats.currentStreak > 0);
    el.heroStreakStatus.className = "hero-status";
    if (stats.todayCompleted) {
      el.heroStreakStatus.textContent = `Today's goal locked in! ${stats.currentStreak}-day streak is safe.`;
      el.heroStreakStatus.classList.add("done");
    } else if (stats.atRisk) {
      el.heroStreakStatus.textContent = `Complete ${dailyGoal} track${dailyGoal > 1 ? "s" : ""} today to extend your ${stats.currentStreak}-day streak!`;
      el.heroStreakStatus.classList.add("highlight");
    } else {
      el.heroStreakStatus.textContent = `Complete ${dailyGoal} track${dailyGoal > 1 ? "s" : ""} today to start a fresh streak.`;
    }

    const daySummary = getDaySummary(logs[appState.selectedDate], null, activeIds);
    const pct = Math.min(100, Math.round((daySummary.completedCount / dailyGoal) * 100));
    el.selectedDayGoalLabel.textContent = `${getRelativeDateLabel(appState.selectedDate)}'s Goal`;
    el.selectedDayGoalCount.textContent = `${daySummary.completedCount} / ${dailyGoal} tracks`;
    el.dailyGoalProgress.style.width = `${pct}%`;
    el.heroFlame.style.setProperty("--goal-progress", String(pct));
    el.selectedDayTimeMeta.textContent = `${formatMinutes(daySummary.minutes)} logged on ${appState.selectedDate}`;
  }

  function renderCategoryFilters() {
    const tracks = getActiveTracks();
    const categories = ["All", ...new Set(tracks.map((t) => t.category || "General"))];
    if (!categories.includes(appState.categoryFilter)) {
      appState.categoryFilter = "All";
    }
    el.categoryFilters.innerHTML = "";
    for (const cat of categories) {
      const btn = document.createElement("button");
      btn.className = `filter-pill ${appState.categoryFilter === cat ? "active" : ""}`;
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        appState.categoryFilter = cat;
        renderCategoryFilters();
        renderTracks();
      });
      el.categoryFilters.appendChild(btn);
    }
  }

  function renderTracks() {
    const logs = appState.data.logs || {};
    const todayStr = formatDateLocal(new Date());
    const tracks = getActiveTracks().filter(
      (t) => appState.categoryFilter === "All" || (t.category || "General") === appState.categoryFilter
    );

    const relLabel = getRelativeDateLabel(appState.selectedDate);
    el.tracksHeading.textContent = relLabel === "Today" ? "Today's Tracks" : `Tracks for ${appState.selectedDate}`;

    if (tracks.length === 0) {
      el.tracksList.innerHTML = `
        <div class="empty-state">
          <p>No tracks in this category yet.</p>
          <button class="btn btn-primary btn-sm" id="emptyAddTrackBtn">${ICONS.plus} Create your first track</button>
        </div>
      `;
      document.getElementById("emptyAddTrackBtn")?.addEventListener("click", () => openTrackModal());
      return;
    }

    el.tracksList.innerHTML = "";
    const weekdayLetters = ["S", "M", "T", "W", "T", "F", "S"];

    for (const track of tracks) {
      const dayEntry = logs[appState.selectedDate]?.[track.id];
      const isDone = Boolean(dayEntry?.completed);
      const mins = Number(dayEntry?.minutes || 0);
      const note = dayEntry?.note || "";
      const trackStats = computeStreakStats(logs, { todayStr, trackId: track.id });

      const card = document.createElement("article");
      card.className = `track-card ${isDone ? "completed" : ""}`;
      card.style.setProperty("--track-color", track.color || "#6366f1");

      // Top row
      const top = document.createElement("div");
      top.className = "track-top";

      const identity = document.createElement("div");
      identity.className = "track-identity";
      identity.innerHTML = `
        <div class="track-icon">${escapeHtml(track.icon || "🔥")}</div>
        <div>
          <div class="track-title-row">
            <h3 class="track-name">${escapeHtml(track.name)}</h3>
            <span class="track-cat">${escapeHtml(track.category || "General")}</span>
          </div>
          <div class="track-meta">
            <span class="track-streak-pill">${ICONS.flame} ${trackStats.currentStreak}d streak</span>
            <span>Best: ${trackStats.longestStreak}d</span>
            <span>Target: ${escapeHtml(track.targetLabel || `${track.targetMinutes || 30} min`)}</span>
            ${mins > 0 ? `<span>Logged: <strong>${formatMinutes(mins)}</strong></span>` : ""}
          </div>
        </div>
      `;

      const actions = document.createElement("div");
      actions.className = "track-actions";

      const toggleBtn = document.createElement("button");
      toggleBtn.className = `btn btn-sm check-toggle-btn ${isDone ? "is-done" : "btn-primary"}`;
      toggleBtn.innerHTML = isDone ? `${ICONS.check} Completed` : `${ICONS.check} Check In`;
      toggleBtn.addEventListener("click", () => quickToggleTrack(track));

      const logBtn = document.createElement("button");
      logBtn.className = "btn btn-ghost btn-sm";
      logBtn.innerHTML = `${ICONS.note} Log / Note`;
      logBtn.addEventListener("click", () => openCheckinModal(track));

      const editBtn = document.createElement("button");
      editBtn.className = "btn btn-icon btn-sm";
      editBtn.title = "Edit track";
      editBtn.innerHTML = ICONS.pencil;
      editBtn.addEventListener("click", () => openTrackModal(track));

      actions.append(toggleBtn, logBtn, editBtn);
      top.append(identity, actions);

      // Bottom row: 7-day strip + note preview
      const bottom = document.createElement("div");
      bottom.className = "track-bottom";

      const strip = document.createElement("div");
      strip.className = "week-strip";
      for (let offset = -6; offset <= 0; offset++) {
        const dStr = addDays(todayStr, offset);
        const [yy, mm, dd] = dStr.split("-").map(Number);
        const dow = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
        const doneOnDate = Boolean(logs[dStr]?.[track.id]?.completed);

        const dotBtn = document.createElement("button");
        dotBtn.className = `week-dot-btn ${doneOnDate ? "done" : ""} ${dStr === appState.selectedDate ? "selected" : ""}`;
        dotBtn.title = `${dStr}${doneOnDate ? " (Completed)" : " (Click to toggle)"}`;
        dotBtn.textContent = weekdayLetters[dow];
        dotBtn.addEventListener("click", () => toggleSpecificDate(track, dStr));
        strip.appendChild(dotBtn);
      }

      const notePreview = document.createElement("div");
      notePreview.className = "track-day-note";
      notePreview.textContent = note ? `📝 ${note}` : isDone ? "Great job showing up!" : "Not checked in yet";

      bottom.append(strip, notePreview);
      card.append(top, bottom);
      el.tracksList.appendChild(card);
    }
  }

  function renderSelectOptions() {
    const tracks = getActiveTracks();

    // Focus timer track select
    const prevTimerTrack = el.timerTrackSelect.value;
    el.timerTrackSelect.innerHTML = "";
    for (const t of tracks) {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = `${t.icon || "🔥"} ${t.name}`;
      el.timerTrackSelect.appendChild(opt);
    }
    if (prevTimerTrack && tracks.some((t) => t.id === prevTimerTrack)) {
      el.timerTrackSelect.value = prevTimerTrack;
    }

    // Heatmap filter select
    el.heatmapTrackFilter.innerHTML = `<option value="">All Tracks</option>`;
    for (const t of tracks) {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = `${t.icon || "🔥"} ${t.name}`;
      el.heatmapTrackFilter.appendChild(opt);
    }
    el.heatmapTrackFilter.value = appState.heatmapTrackId;
  }

  function renderHeatmap() {
    const logs = appState.data.logs || {};
    const tracks = getActiveTracks();
    const activeIds = new Set(tracks.map((t) => t.id));
    const dailyGoal = Math.max(1, Number(appState.data.settings?.dailyGoal || 1));
    const todayStr = formatDateLocal(new Date());
    const weeks = appState.heatmapWeeks || 52;

    const columns = buildHeatmapGrid(logs, {
      todayStr,
      weeks,
      dailyGoal,
      trackId: appState.heatmapTrackId || null,
      allowedTrackIds: activeIds,
    });

    el.heatmapMonths.style.setProperty("--heatmap-weeks", String(weeks));
    el.heatmapGrid.style.setProperty("--heatmap-weeks", String(weeks));

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    el.heatmapMonths.innerHTML = "";
    let lastMonth = -1;
    columns.forEach((colDays, idx) => {
      const span = document.createElement("span");
      span.className = "heatmap-month-label";
      const firstInMonth =
        colDays.find((d) => !d.isFuture && d.date.endsWith("-01")) ||
        (idx === 0 && Number(colDays[0].date.slice(8, 10)) <= 15 ? colDays[0] : null);
      if (firstInMonth) {
        const monthIdx = Number(firstInMonth.date.slice(5, 7)) - 1;
        if (monthIdx !== lastMonth) {
          span.textContent = monthNames[monthIdx];
          lastMonth = monthIdx;
        }
      }
      el.heatmapMonths.appendChild(span);
    });

    let activeDaysInWindow = 0;
    let totalMinutesInWindow = 0;
    el.heatmapGrid.innerHTML = "";
    for (const colDays of columns) {
      const colEl = document.createElement("div");
      colEl.className = "heatmap-col";
      for (const day of colDays) {
        if (!day.isFuture && day.completedCount > 0) {
          activeDaysInWindow += 1;
          totalMinutesInWindow += day.minutes;
        }
        const cell = document.createElement("button");
        cell.className = `heat-cell level-${day.level} ${day.isFuture ? "future" : ""} ${
          day.date === appState.selectedDate ? "selected" : ""
        }`;
        const label = `${day.date}: ${day.completedCount} completed, ${formatMinutes(day.minutes)}`;
        cell.title = label;
        cell.setAttribute("aria-label", label);
        if (!day.isFuture) {
          cell.addEventListener("mouseenter", () => {
            el.heatmapHoverInfo.textContent = label;
          });
          cell.addEventListener("click", () => {
            appState.selectedDate = day.date;
            renderAll();
          });
        }
        colEl.appendChild(cell);
      }
      el.heatmapGrid.appendChild(colEl);
    }

    el.heatmapSummaryText.textContent = `${activeDaysInWindow} active ${activeDaysInWindow === 1 ? "day" : "days"} • ${formatMinutes(totalMinutesInWindow)} in the last ${weeks} weeks • click any square to inspect or update`;
  }

  function renderNotesFeed() {
    const logs = appState.data.logs || {};
    const trackMap = new Map((appState.data.tracks || []).map((t) => [t.id, t]));
    const items = [];

    const dates = Object.keys(logs).sort().reverse();
    for (const d of dates) {
      const dayLog = logs[d];
      for (const [trackId, entry] of Object.entries(dayLog)) {
        if (entry?.note) {
          items.push({
            date: d,
            track: trackMap.get(trackId),
            minutes: entry.minutes || 0,
            note: entry.note,
          });
        }
      }
      if (items.length >= 12) break;
    }

    if (items.length === 0) {
      el.notesFeed.innerHTML = `<p class="card-sub">No study or work notes logged yet. Click <strong>Log / Note</strong> on any track to record what you accomplished!</p>`;
      return;
    }

    el.notesFeed.innerHTML = "";
    for (const item of items.slice(0, 12)) {
      const div = document.createElement("div");
      div.className = "note-item";
      const trackLabel = item.track ? `${item.track.icon || "🔥"} ${item.track.name}` : "Track";
      div.innerHTML = `
        <div class="note-item-head">
          <span><strong>${escapeHtml(trackLabel)}</strong>${item.minutes > 0 ? ` • ${formatMinutes(item.minutes)}` : ""}</span>
          <span>${escapeHtml(item.date)}</span>
        </div>
        <p class="note-item-body">${escapeHtml(item.note)}</p>
      `;
      el.notesFeed.appendChild(div);
    }
  }

  function renderAll() {
    if (!appState.data) return;
    renderTopBar();
    renderHeroStats();
    renderCategoryFilters();
    renderSelectOptions();
    renderTracks();
    renderHeatmap();
    renderNotesFeed();
  }

  async function saveCheckin({ date, trackId, completed, minutes, note }) {
    const res = await mutateState(
      "./api/checkin",
      {
        method: "POST",
        body: JSON.stringify({ date, trackId, completed, minutes, note }),
      },
      (state) => {
        const dayLogs = (state.logs[date] = state.logs[date] || {});
        if (!completed && !minutes && !note) {
          delete dayLogs[trackId];
          if (Object.keys(dayLogs).length === 0) delete state.logs[date];
        } else {
          dayLogs[trackId] = {
            completed: Boolean(completed),
            minutes: Math.max(0, Number(minutes || 0)),
            note: String(note || "").trim().slice(0, 500),
            updatedAt: new Date().toISOString(),
          };
        }
        return state;
      }
    );
    appState.data = res.state;
    saveLocalCache(appState.data);
    renderAll();
  }

  async function quickToggleTrack(track) {
    await toggleSpecificDate(track, appState.selectedDate);
  }

  async function toggleSpecificDate(track, dateStr) {
    const existing = appState.data.logs?.[dateStr]?.[track.id];
    const nextCompleted = !Boolean(existing?.completed);
    const nextMinutes = nextCompleted
      ? Math.max(Number(existing?.minutes || 0), Number(track.targetMinutes || 0))
      : Number(existing?.minutes || 0);
    try {
      await saveCheckin({
        date: dateStr,
        trackId: track.id,
        completed: nextCompleted,
        minutes: nextCompleted ? nextMinutes : 0,
        note: nextCompleted ? existing?.note || "" : "",
      });
      showToast(
        nextCompleted ? `${track.icon || "🔥"} ${track.name} checked in for ${dateStr}!` : `Unchecked ${track.name} for ${dateStr}`,
        nextCompleted ? "success" : "info"
      );
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // Modals
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
  }

  function openTrackModal(track = null) {
    if (track) {
      el.trackModalTitle.textContent = "Edit Track";
      el.trackIdInput.value = track.id;
      el.trackNameInput.value = track.name || "";
      el.trackCategoryInput.value = track.category || "";
      el.trackIconInput.value = track.icon || "🔥";
      el.trackMinutesInput.value = String(track.targetMinutes ?? 30);
      el.trackColorInput.value = track.color || "#6366f1";
      el.trackTargetLabelInput.value = track.targetLabel || "";
      el.deleteTrackBtn.classList.remove("hidden");
    } else {
      el.trackModalTitle.textContent = "Add New Track";
      el.trackIdInput.value = "";
      el.trackNameInput.value = "";
      el.trackCategoryInput.value = "Learning";
      el.trackIconInput.value = "📚";
      el.trackMinutesInput.value = "45";
      el.trackColorInput.value = "#6366f1";
      el.trackTargetLabelInput.value = "45 min";
      el.deleteTrackBtn.classList.add("hidden");
    }
    openModal("trackModal");
    el.trackNameInput.focus();
  }

  function openCheckinModal(track) {
    const existing = appState.data.logs?.[appState.selectedDate]?.[track.id];
    el.checkinTrackId.value = track.id;
    el.checkinDate.value = appState.selectedDate;
    el.checkinBanner.textContent = `${track.icon || "🔥"} ${track.name}`;
    el.checkinDateLabel.textContent = appState.selectedDate;
    el.checkinCompletedInput.checked = existing ? Boolean(existing.completed) : true;
    el.checkinMinutesInput.value = String(existing?.minutes ?? track.targetMinutes ?? 30);
    el.checkinNoteInput.value = existing?.note || "";
    openModal("checkinModal");
    el.checkinNoteInput.focus();
  }

  function openSettingsModal() {
    const settings = appState.data.settings || {};
    el.settingsNameInput.value = settings.userName || "My Workspace";
    el.settingsGoalInput.value = String(settings.dailyGoal || 1);
    openModal("settingsModal");
  }

  // Focus Timer Logic
  function formatClock(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateTimerUI() {
    const t = appState.timer;
    const displaySecs = t.mode === "countdown" ? t.remainingSeconds : t.elapsedSeconds;
    el.timerDisplay.textContent = formatClock(displaySecs);
    el.timerStartPauseBtn.innerHTML = t.running
      ? `${ICONS.pause} Pause`
      : `${ICONS.play} ${t.elapsedSeconds > 0 ? "Resume" : "Start Focus"}`;
    const canLog = t.elapsedSeconds >= 60 || (t.mode === "countdown" && t.remainingSeconds === 0 && t.elapsedSeconds > 0);
    el.timerLogBtn.disabled = !canLog;
    el.timerModeBadge.textContent = t.mode === "countdown" ? "Pomodoro" : "Stopwatch";
    if (el.timerDial) {
      let progress = 100;
      if (t.mode === "countdown") {
        const total = Math.max(1, t.presetMinutes * 60);
        progress = (t.remainingSeconds / total) * 100;
      }
      el.timerDial.style.setProperty("--timer-progress", String(Math.max(0, Math.min(100, progress))));
      el.timerDial.classList.toggle("running", t.running);
    }
  }

  function stopTimerInterval() {
    if (appState.timer.intervalId) {
      clearInterval(appState.timer.intervalId);
      appState.timer.intervalId = null;
    }
    appState.timer.running = false;
  }

  function setTimerPreset(minutes) {
    stopTimerInterval();
    appState.timer.presetMinutes = minutes;
    appState.timer.elapsedSeconds = 0;
    if (minutes > 0) {
      appState.timer.mode = "countdown";
      appState.timer.remainingSeconds = minutes * 60;
    } else {
      appState.timer.mode = "stopwatch";
      appState.timer.remainingSeconds = 0;
    }
    document.querySelectorAll(".timer-preset").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.minutes) === minutes);
    });
    updateTimerUI();
  }

  function toggleTimer() {
    if (appState.timer.running) {
      stopTimerInterval();
      updateTimerUI();
      return;
    }
    appState.timer.running = true;
    appState.timer.intervalId = setInterval(() => {
      appState.timer.elapsedSeconds += 1;
      if (appState.timer.mode === "countdown") {
        appState.timer.remainingSeconds = Math.max(0, appState.timer.remainingSeconds - 1);
        if (appState.timer.remainingSeconds === 0) {
          stopTimerInterval();
          showToast("Focus session complete! Click 'Log Session' to save it.", "success");
        }
      }
      updateTimerUI();
    }, 1000);
    updateTimerUI();
  }

  async function logTimerSession() {
    const trackId = el.timerTrackSelect.value;
    if (!trackId) return;
    const loggedMins = Math.max(1, Math.round(appState.timer.elapsedSeconds / 60));
    const todayStr = formatDateLocal(new Date());
    const existing = appState.data.logs?.[todayStr]?.[trackId];
    const totalMins = Number(existing?.minutes || 0) + loggedMins;
    try {
      await saveCheckin({
        date: todayStr,
        trackId,
        completed: true,
        minutes: totalMins,
        note: existing?.note || `Completed ${loggedMins}m focus session`,
      });
      appState.selectedDate = todayStr;
      setTimerPreset(appState.timer.presetMinutes);
      showToast(`Logged ${loggedMins} minutes to your streak!`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text ?? "");
    return div.innerHTML;
  }

  // Event Listeners
  function bindEvents() {
    el.prevDayBtn.addEventListener("click", () => {
      appState.selectedDate = addDays(appState.selectedDate, -1);
      renderAll();
    });

    el.nextDayBtn.addEventListener("click", () => {
      const todayStr = formatDateLocal(new Date());
      if (appState.selectedDate < todayStr) {
        appState.selectedDate = addDays(appState.selectedDate, 1);
        renderAll();
      }
    });

    el.jumpTodayBtn.addEventListener("click", () => {
      appState.selectedDate = formatDateLocal(new Date());
      renderAll();
    });

    el.selectedDateInput.addEventListener("change", (e) => {
      if (e.target.value) {
        appState.selectedDate = e.target.value;
        renderAll();
      }
    });

    el.newTrackBtn.addEventListener("click", () => openTrackModal());
    el.settingsBtn.addEventListener("click", openSettingsModal);

    el.themeToggleBtn.addEventListener("click", async () => {
      const current = document.documentElement.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        const res = await mutateState(
          "./api/settings",
          {
            method: "PATCH",
            body: JSON.stringify({ theme: next }),
          },
          (state) => {
            state.settings = { ...(state.settings || {}), theme: next };
            return state;
          }
        );
        appState.data = res.state;
        saveLocalCache(appState.data);
      } catch (_) {
        // Theme still updated visually
      }
    });

    el.heatmapTrackFilter.addEventListener("change", (e) => {
      appState.heatmapTrackId = e.target.value;
      renderHeatmap();
    });

    el.heatmapRangePills.querySelectorAll(".range-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        appState.heatmapWeeks = Number(btn.dataset.weeks || 52);
        el.heatmapRangePills.querySelectorAll(".range-pill").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        renderHeatmap();
      });
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.add("hidden");
      });
    });

    el.trackForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = el.trackIdInput.value.trim();
      const mins = Math.max(0, Number(el.trackMinutesInput.value || 0));
      const payload = {
        name: el.trackNameInput.value.trim(),
        category: el.trackCategoryInput.value.trim() || "General",
        icon: el.trackIconInput.value.trim() || "🔥",
        targetMinutes: mins,
        color: el.trackColorInput.value || "#6366f1",
        targetLabel: el.trackTargetLabelInput.value.trim() || `${mins} min`,
      };
      try {
        const res = id
          ? await mutateState(
              `./api/tracks/${encodeURIComponent(id)}`,
              {
                method: "PATCH",
                body: JSON.stringify(payload),
              },
              (state) => {
                const track = state.tracks.find((t) => t.id === id);
                if (track) Object.assign(track, payload);
                return state;
              }
            )
          : await mutateState(
              "./api/tracks",
              {
                method: "POST",
                body: JSON.stringify(payload),
              },
              (state) => {
                state.tracks.push({
                  id: `track-${Math.random().toString(16).slice(2, 10)}`,
                  ...payload,
                  archived: false,
                  createdAt: formatDateLocal(new Date()),
                });
                return state;
              }
            );
        appState.data = res.state;
        saveLocalCache(appState.data);
        closeModal("trackModal");
        renderAll();
        showToast(id ? "Track updated" : "New track created!", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    el.deleteTrackBtn.addEventListener("click", async () => {
      const id = el.trackIdInput.value.trim();
      if (!id) return;
      try {
        const res = await mutateState(
          `./api/tracks/${encodeURIComponent(id)}`,
          {
            method: "DELETE",
          },
          (state) => {
            state.tracks = state.tracks.filter((t) => t.id !== id);
            for (const day of Object.keys(state.logs)) {
              delete state.logs[day][id];
              if (Object.keys(state.logs[day]).length === 0) delete state.logs[day];
            }
            return state;
          }
        );
        appState.data = res.state;
        saveLocalCache(appState.data);
        closeModal("trackModal");
        renderAll();
        showToast("Track deleted", "info");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    el.checkinForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await saveCheckin({
          date: el.checkinDate.value,
          trackId: el.checkinTrackId.value,
          completed: el.checkinCompletedInput.checked,
          minutes: Math.max(0, Number(el.checkinMinutesInput.value || 0)),
          note: el.checkinNoteInput.value.trim(),
        });
        closeModal("checkinModal");
        showToast("Daily progress saved!", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    el.settingsForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nextName = el.settingsNameInput.value.trim() || "My Workspace";
      const nextGoal = Math.max(1, Number(el.settingsGoalInput.value || 1));
      try {
        const res = await mutateState(
          "./api/settings",
          {
            method: "PATCH",
            body: JSON.stringify({
              userName: nextName,
              dailyGoal: nextGoal,
            }),
          },
          (state) => {
            state.settings = { ...(state.settings || {}), userName: nextName, dailyGoal: nextGoal };
            return state;
          }
        );
        appState.data = res.state;
        saveLocalCache(appState.data);
        closeModal("settingsModal");
        renderAll();
        showToast("Settings saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    el.exportBackupBtn?.addEventListener("click", (e) => {
      if (!appState.standalone) return;
      e.preventDefault();
      const blob = new Blob([JSON.stringify(appState.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "streakflow-backup.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    el.importBackupInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed || !Array.isArray(parsed.tracks) || typeof parsed.logs !== "object") {
          throw new Error("Invalid backup format");
        }
        const res = await mutateState(
          "./api/import",
          {
            method: "POST",
            body: JSON.stringify({ state: parsed }),
          },
          () => ({
            version: 1,
            settings: parsed.settings || { userName: "My Workspace", dailyGoal: 1, theme: "dark" },
            tracks: parsed.tracks,
            logs: parsed.logs,
          })
        );
        appState.data = res.state;
        saveLocalCache(appState.data);
        closeModal("settingsModal");
        renderAll();
        showToast("Backup restored successfully!", "success");
      } catch (err) {
        showToast(`Import failed: ${err.message}`, "error");
      } finally {
        e.target.value = "";
      }
    });

    // Timer controls
    document.querySelectorAll(".timer-preset").forEach((btn) => {
      btn.addEventListener("click", () => setTimerPreset(Number(btn.dataset.minutes)));
    });
    el.timerStartPauseBtn.addEventListener("click", toggleTimer);
    el.timerResetBtn.addEventListener("click", () => setTimerPreset(appState.timer.presetMinutes));
    el.timerLogBtn.addEventListener("click", logTimerSession);
  }

  bindEvents();
  updateTimerUI();
  loadInitialState().catch((err) => {
    showToast(`Failed to start: ${err.message}`, "error");
  });
})();
