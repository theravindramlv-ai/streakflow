import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.request import Request, urlopen

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from server import create_server


class StreakServerApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.data_file = Path(self.tmp_dir.name) / "test_data.json"
        self.server = create_server(
            host="127.0.0.1",
            port=0,
            data_file=self.data_file,
            quiet=True,
        )
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.tmp_dir.cleanup()

    def _request(self, method: str, path: str, payload: dict | None = None) -> tuple[int, dict]:
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        req = Request(
            f"http://127.0.0.1:{self.port}{path}",
            data=data,
            method=method,
            headers={"Content-Type": "application/json"},
        )
        with urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))

    def test_initial_state_and_static_index(self) -> None:
        status, state = self._request("GET", "/api/state")
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(state["tracks"]), 4)
        self.assertTrue(self.data_file.exists())

        with urlopen(f"http://127.0.0.1:{self.port}/") as resp:
            html = resp.read().decode("utf-8")
            self.assertEqual(resp.status, 200)
            self.assertIn("StreakFlow", html)

    def test_track_crud_and_daily_checkin_persistence(self) -> None:
        status, created = self._request(
            "POST",
            "/api/tracks",
            {
                "name": "System Design",
                "category": "Learning",
                "icon": "🧠",
                "targetMinutes": 50,
                "targetLabel": "50 min",
            },
        )
        self.assertEqual(status, 201)
        track_id = created["track"]["id"]

        status, checked = self._request(
            "POST",
            "/api/checkin",
            {
                "date": "2026-12-11",
                "trackId": track_id,
                "completed": True,
                "minutes": 55,
                "note": "Read consistent hashing chapter",
            },
        )
        self.assertEqual(status, 200)
        entry = checked["state"]["logs"]["2026-12-11"][track_id]
        self.assertTrue(entry["completed"])
        self.assertEqual(entry["minutes"], 55)
        self.assertEqual(entry["note"], "Read consistent hashing chapter")

        status, updated = self._request(
            "PATCH",
            f"/api/tracks/{track_id}",
            {"name": "System Design & Architecture"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(updated["track"]["name"], "System Design & Architecture")

        status, deleted = self._request("DELETE", f"/api/tracks/{track_id}")
        self.assertEqual(status, 200)
        self.assertNotIn("2026-12-11", deleted["state"]["logs"])

    def test_settings_update(self) -> None:
        status, res = self._request(
            "PATCH",
            "/api/settings",
            {"userName": "Ravindra", "dailyGoal": 2, "theme": "light"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(res["state"]["settings"]["userName"], "Ravindra")
        self.assertEqual(res["state"]["settings"]["dailyGoal"], 2)
        self.assertEqual(res["state"]["settings"]["theme"], "light")


if __name__ == "__main__":
    unittest.main()
