"""Best-effort, non-blocking hook recorder. Never stores prompts or message text."""

import os
import queue
import sqlite3
import threading
import time
from collections.abc import Mapping
from pathlib import Path

host_home = None


def home_path(home=None):
    return Path(os.getenv("HERMES_METRICS_HOME") or home or host_home()).expanduser()


def profile_name(home):
    home = Path(home)
    return home.name if home.parent.name == "profiles" else "default"


def root_of(home):
    home = Path(home)
    return home.parent.parent if home.parent.name == "profiles" else home


class EventRecorder:
    def __init__(self, home):
        self.home = Path(home)
        self.last_quota_sample = 0
        self.path = self.home / "plugin-data" / "hermes-metrics" / "events.db"
        self.queue = queue.Queue(maxsize=4096)
        self.thread = threading.Thread(target=self._worker, daemon=True, name="hermes-metrics-writer")
        self.thread.start()

    def _enqueue(self, kind, payload):
        try:
            self.queue.put_nowait((kind, payload))
        except Exception:  # noqa: BLE001, S110 - best-effort recording must not interrupt the host or worker
            pass

    def api_call(self, **payload):
        # A call without a model says nothing about consumption; an empty row would only skew counts.
        if not payload.get("model"):
            return
        self._enqueue("call", payload)

    def flush(self):
        self.queue.join()

    def close(self):
        self._enqueue("stop", {})
        self.thread.join(timeout=5)

    def _worker(self):
        db = None
        while True:
            kind, payload = self.queue.get()
            try:
                if kind == "stop":
                    break
                if db is None:
                    self.path.parent.mkdir(parents=True, exist_ok=True)
                    db = sqlite3.connect(self.path, timeout=0.1)
                    db.execute("PRAGMA journal_mode=WAL")
                    db.execute("PRAGMA busy_timeout=100")
                    db.execute(
                        "CREATE TABLE IF NOT EXISTS calls (ts REAL, session_id TEXT, profile TEXT, model TEXT, provider TEXT, duration REAL, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER, reasoning_tokens INTEGER, finish_reason TEXT)"
                    )
                now = time.time()
                if kind == "call":
                    usage = payload.get("usage") or {}
                    if not isinstance(usage, Mapping):
                        continue
                    buckets = [
                        int(usage.get(k + "_tokens") or 0)
                        for k in ("input", "output", "cache_read", "cache_write", "reasoning")
                    ]
                    db.execute(
                        "INSERT INTO calls VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                        (
                            payload.get("ended_at") or now,
                            payload.get("session_id"),
                            payload["profile"],
                            payload.get("model"),
                            payload.get("provider"),
                            payload.get("api_duration"),
                            *buckets,
                            payload.get("finish_reason"),
                        ),
                    )
                db.commit()
                if kind == "call" and now - self.last_quota_sample >= 300:
                    self.last_quota_sample = now
                    try:
                        try:
                            from . import hm_quota
                        except ImportError:
                            import hm_quota
                        hm_quota.sample_readings(self.home)
                    except Exception:  # noqa: BLE001, S110 - best-effort recording must not interrupt the host or worker
                        pass
            except Exception:  # noqa: BLE001 - best-effort recording must not interrupt the host or worker
                if db:
                    try:
                        db.rollback()
                    except Exception:  # noqa: BLE001, S110 - best-effort recording must not interrupt the host or worker
                        pass
            finally:
                self.queue.task_done()
        if db:
            db.close()
