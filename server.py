#!/usr/bin/env python3
"""Local HTTP server and JSON persistence API for the StreakFlow daily habit & work tracker."""

from __future__ import annotations

import json
import mimetypes
import os
import sys
import tempfile
import threading
import uuid
from datetime import date, datetime
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
DEFAULT_DATA_FILE = BASE_DIR / "streak_data.json"

WRITE_LOCK = threading.Lock()


def default_state() -> dict[str, Any]:
    """Return initial default state with helpful starter work/study tracks."""
    today = date.today().isoformat()
    return {
        "version": 1,
        "settings": {
            "userName": "My Workspace",
            "dailyGoal": 1,
            "theme": "dark",
        },
        "tracks": [
            {
                "id": "track-study",
                "name": "Study",
                "category": "Learning",
                "icon": "📚",
                "color": "#6366f1",
                "targetLabel": "60 min",
                "targetMinutes": 60,
                "archived": False,
                "createdAt": today,
            },
            {
                "id": "track-deep-work",
                "name": "Deep Work",
                "category": "Work",
                "icon": "💻",
                "color": "#10b981",
                "targetLabel": "90 min",
                "targetMinutes": 90,
                "archived": False,
                "createdAt": today,
            },
            {
                "id": "track-practice",
                "name": "Practice & Projects",
                "category": "Skills",
                "icon": "⚡",
                "color": "#f59e0b",
                "targetLabel": "45 min",
                "targetMinutes": 45,
                "archived": False,
                "createdAt": today,
            },
            {
                "id": "track-reading",
                "name": "Reading",
                "category": "Growth",
                "icon": "📖",
                "color": "#ec4899",
                "targetLabel": "20 min",
                "targetMinutes": 20,
                "archived": False,
                "createdAt": today,
            },
        ],
        # logs maps YYYY-MM-DD -> { trackId: { completed: bool, minutes: int, note: str, updatedAt: str } }
        "logs": {},
    }


def load_state(data_file: Path) -> dict[str, Any]:
    """Load persisted state from disk, initializing defaults if missing or empty."""
    if not data_file.exists():
        state = default_state()
        save_state(data_file, state)
        return state
    try:
        raw = data_file.read_text(encoding="utf-8")
        if not raw.strip():
            state = default_state()
            save_state(data_file, state)
            return state
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise ValueError("Root JSON must be an object")
        data.setdefault("version", 1)
        data.setdefault("settings", {"userName": "My Workspace", "dailyGoal": 1, "theme": "dark"})
        data.setdefault("tracks", [])
        data.setdefault("logs", {})
        return data
    except (json.JSONDecodeError, ValueError):
        # Preserve corrupted file and start cleanly
        backup = data_file.with_suffix(".corrupt.bak")
        data_file.replace(backup)
        state = default_state()
        save_state(data_file, state)
        return state


def save_state(data_file: Path, state: dict[str, Any]) -> None:
    """Atomically write state JSON to disk."""
    data_file.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(prefix=".streak_tmp_", suffix=".json", dir=str(data_file.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(state, handle, indent=2, ensure_ascii=False)
            handle.write("\n")
        os.replace(tmp_path, data_file)
    except Exception:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
        raise


def validate_date_str(value: Any) -> str:
    """Validate YYYY-MM-DD date string."""
    if not isinstance(value, str):
        raise ValueError("date must be a YYYY-MM-DD string")
    datetime.strptime(value, "%Y-%m-%d")
    return value


class StreakAppHandler(BaseHTTPRequestHandler):
    """HTTP request handler serving static assets and JSON state APIs."""

    server_version = "StreakFlow/1.0"

    @property
    def data_file(self) -> Path:
        return getattr(self.server, "data_file", DEFAULT_DATA_FILE)

    @property
    def static_dir(self) -> Path:
        return getattr(self.server, "static_dir", STATIC_DIR)

    def log_message(self, format: str, *args: Any) -> None:
        if getattr(self.server, "quiet", False):
            return
        super().log_message(format, *args)

    def _send_json(self, status: int, payload: Any) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            raise ValueError("JSON body must be an object")
        return data

    def _serve_static(self, rel_path: str) -> None:
        clean = rel_path.lstrip("/") or "index.html"
        target = (self.static_dir / clean).resolve()
        static_root = self.static_dir.resolve()
        if not str(target).startswith(str(static_root)) or not target.is_file():
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return
        mime, _ = mimetypes.guess_type(str(target))
        content = target.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", f"{mime or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            self._send_json(HTTPStatus.OK, {"status": "ok"})
            return

        if path == "/api/state":
            with WRITE_LOCK:
                state = load_state(self.data_file)
            self._send_json(HTTPStatus.OK, state)
            return

        if path == "/api/export":
            with WRITE_LOCK:
                state = load_state(self.data_file)
            body = json.dumps(state, indent=2, ensure_ascii=False).encode("utf-8")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="streakflow-backup.json"')
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        self._serve_static(path)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        try:
            body = self._read_json_body()
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Invalid JSON: {exc}"})
            return

        if path == "/api/tracks":
            name = str(body.get("name", "")).strip()
            if not name:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Track name is required"})
                return
            track = {
                "id": f"track-{uuid.uuid4().hex[:8]}",
                "name": name[:60],
                "category": str(body.get("category", "General")).strip()[:30] or "General",
                "icon": str(body.get("icon", "🔥")).strip()[:8] or "🔥",
                "color": str(body.get("color", "#6366f1")).strip()[:20] or "#6366f1",
                "targetLabel": str(body.get("targetLabel", "30 min")).strip()[:30] or "1 session",
                "targetMinutes": max(0, int(body.get("targetMinutes", 30) or 0)),
                "archived": False,
                "createdAt": date.today().isoformat(),
            }
            with WRITE_LOCK:
                state = load_state(self.data_file)
                state["tracks"].append(track)
                save_state(self.data_file, state)
            self._send_json(HTTPStatus.CREATED, {"track": track, "state": state})
            return

        if path == "/api/checkin":
            try:
                day = validate_date_str(body.get("date", date.today().isoformat()))
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
                return
            track_id = str(body.get("trackId", "")).strip()
            if not track_id:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "trackId is required"})
                return

            completed = bool(body.get("completed", True))
            minutes = max(0, int(body.get("minutes", 0) or 0))
            note = str(body.get("note", "")).strip()[:500]

            with WRITE_LOCK:
                state = load_state(self.data_file)
                track_exists = any(t["id"] == track_id for t in state["tracks"])
                if not track_exists:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Track not found"})
                    return
                day_logs = state["logs"].setdefault(day, {})
                if not completed and minutes == 0 and not note:
                    day_logs.pop(track_id, None)
                    if not day_logs:
                        state["logs"].pop(day, None)
                else:
                    day_logs[track_id] = {
                        "completed": completed,
                        "minutes": minutes,
                        "note": note,
                        "updatedAt": datetime.now().isoformat(timespec="seconds"),
                    }
                save_state(self.data_file, state)
            self._send_json(HTTPStatus.OK, {"state": state})
            return

        if path == "/api/import":
            incoming = body.get("state", body)
            if not isinstance(incoming, dict) or not isinstance(incoming.get("tracks"), list) or not isinstance(incoming.get("logs"), dict):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid backup format"})
                return
            normalized = {
                "version": 1,
                "settings": incoming.get("settings", {"userName": "My Workspace", "dailyGoal": 1, "theme": "dark"}),
                "tracks": incoming["tracks"],
                "logs": incoming["logs"],
            }
            with WRITE_LOCK:
                save_state(self.data_file, normalized)
            self._send_json(HTTPStatus.OK, {"state": normalized})
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def do_PATCH(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        try:
            body = self._read_json_body()
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Invalid JSON: {exc}"})
            return

        if path == "/api/settings":
            with WRITE_LOCK:
                state = load_state(self.data_file)
                settings = state.setdefault("settings", {})
                if "userName" in body:
                    settings["userName"] = str(body["userName"]).strip()[:40] or "My Workspace"
                if "dailyGoal" in body:
                    settings["dailyGoal"] = max(1, int(body["dailyGoal"]))
                if "theme" in body and body["theme"] in ("dark", "light"):
                    settings["theme"] = body["theme"]
                save_state(self.data_file, state)
            self._send_json(HTTPStatus.OK, {"state": state})
            return

        if path.startswith("/api/tracks/"):
            track_id = path.removeprefix("/api/tracks/").strip("/")
            with WRITE_LOCK:
                state = load_state(self.data_file)
                track = next((t for t in state["tracks"] if t["id"] == track_id), None)
                if track is None:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Track not found"})
                    return
                for field in ("name", "category", "icon", "color", "targetLabel"):
                    if field in body and str(body[field]).strip():
                        track[field] = str(body[field]).strip()[:60]
                if "targetMinutes" in body:
                    track["targetMinutes"] = max(0, int(body["targetMinutes"] or 0))
                if "archived" in body:
                    track["archived"] = bool(body["archived"])
                save_state(self.data_file, state)
            self._send_json(HTTPStatus.OK, {"track": track, "state": state})
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/tracks/"):
            track_id = path.removeprefix("/api/tracks/").strip("/")
            with WRITE_LOCK:
                state = load_state(self.data_file)
                before = len(state["tracks"])
                state["tracks"] = [t for t in state["tracks"] if t["id"] != track_id]
                if len(state["tracks"]) == before:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Track not found"})
                    return
                for day in list(state["logs"].keys()):
                    state["logs"][day].pop(track_id, None)
                    if not state["logs"][day]:
                        state["logs"].pop(day, None)
                save_state(self.data_file, state)
            self._send_json(HTTPStatus.OK, {"state": state})
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})


def create_server(
    host: str = "127.0.0.1",
    port: int = 8765,
    data_file: Path = DEFAULT_DATA_FILE,
    static_dir: Path = STATIC_DIR,
    quiet: bool = False,
) -> ThreadingHTTPServer:
    """Create a configured ThreadingHTTPServer instance."""
    server = ThreadingHTTPServer((host, port), StreakAppHandler)
    server.data_file = data_file  # type: ignore[attr-defined]
    server.static_dir = static_dir  # type: ignore[attr-defined]
    server.quiet = quiet  # type: ignore[attr-defined]
    return server


def main() -> None:
    host = os.environ.get("STREAKFLOW_HOST", "127.0.0.1")
    port = int(os.environ.get("STREAKFLOW_PORT", "8765"))
    server = create_server(host=host, port=port)
    print(f"StreakFlow running at http://{host}:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down StreakFlow...", flush=True)
        server.server_close()


if __name__ == "__main__":
    sys.exit(main())
