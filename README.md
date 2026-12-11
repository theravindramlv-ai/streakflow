# StreakFlow

A lightweight daily study & work streak tracker. It runs as a single Python
HTTP server with a static frontend and stores data as JSON — no database or
external dependencies required.

## Features

- Track daily study/work sessions against per-track goals
- Streaks, history, and progress analytics
- Import/export your data as JSON
- Simple static frontend served by the Python backend

## Requirements

- Python 3.9+
- A modern web browser

## Run

```bash
./start.sh
```

or:

```bash
python3 server.py
```

Then open <http://127.0.0.1:8765>.

### Configuration

| Variable          | Default     | Description             |
| ----------------- | ----------- | ----------------------- |
| `STREAKFLOW_HOST` | `127.0.0.1` | Host interface to bind  |
| `STREAKFLOW_PORT` | `8765`      | Port to listen on       |

## Tests

```bash
python3 -m unittest discover -s tests
```

The JavaScript tests (if `node` is installed) can be run with:

```bash
node tests/test_streak.mjs
```

## Project structure

```
server.py          # HTTP server + JSON persistence API
start.sh           # Convenience launcher
static/            # HTML, CSS, and JS frontend
tests/             # Python and JavaScript tests
streak_data.json   # Runtime data (generated, not committed)
```
