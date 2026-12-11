# StreakFlow

Local daily habit and work streak tracker. Backed by a stdlib Python HTTP server and a single JSON file (`streak_data.json`), with a plain HTML/CSS/JS frontend. No build step, database, or third-party packages.

## Quick start

```bash
./start.sh
# or
python3 server.py
```

Open `http://127.0.0.1:8765`.

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `STREAKFLOW_HOST` | `127.0.0.1` | Bind address |
| `STREAKFLOW_PORT` | `8765` | Listen port |

## Features

- **Overall & per-track streaks**: Tracks active streaks, longest streak, weekly consistency, and logged minutes. Keeps yesterday's streak open until you check in today.
- **Activity heatmap**: 52-week / 26-week / 13-week calendar grid, filterable by track. Click any cell to inspect or backfill that date.
- **Tracks & daily notes**: Create, edit, categorize, or delete tracks with custom daily minute targets, 7-day quick toggles, and work notes.
- **Focus timer**: 25m / 45m / 60m countdown presets and a stopwatch mode that logs elapsed time straight to a track.
- **Backup & themes**: JSON export/import and dark/light theme toggle.

## API

All state lives in `streak_data.json` (written atomically via temp file + `os.replace`).

| Method & Path | Description |
| --- | --- |
| `GET /api/health` | Health check |
| `GET /api/state` | Current settings, tracks, and logs |
| `POST /api/tracks` | Create a track |
| `PATCH /api/tracks/<id>` | Update or archive a track |
| `DELETE /api/tracks/<id>` | Delete a track and its log entries |
| `POST /api/checkin` | Set completion, minutes, and note for a date + track |
| `PATCH /api/settings` | Update workspace name, daily goal, or theme |
| `GET /api/export` | Download `streakflow-backup.json` |
| `POST /api/import` | Replace state from a JSON backup |

## Tests

Requires Python 3.10+ (for server tests) and Node 22+ (for streak engine tests):

```bash
python3 -m unittest discover -s tests -v
node --test tests/test_streak.mjs
```

## Layout

```text
.
├── server.py              # ThreadingHTTPServer + JSON persistence API
├── start.sh               # Launcher script
├── streak_data.json       # Generated at runtime (gitignored)
├── static/
│   ├── index.html
│   ├── styles.css
│   ├── streak.js          # Pure date, streak, and heatmap logic
│   └── app.js             # UI controller, timer, and API client
└── tests/
    ├── test_server.py     # API integration tests (unittest)
    └── test_streak.mjs    # Streak & heatmap unit tests (node:test)
```
