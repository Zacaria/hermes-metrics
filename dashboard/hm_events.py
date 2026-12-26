"""Best-effort, non-blocking hook recorder. Never stores prompts or message text."""
import os
import queue
import sqlite3
import threading
import time
from pathlib import Path
from collections.abc import Mapping

host_home = None


def root_path(home=None):
    """The Hermes root: it holds the default profile's databases and every named profile's."""
    explicit = os.getenv('HERMES_METRICS_ROOT')
    if explicit:
        return Path(explicit).expanduser()
    home = Path(home or host_home())
    return home.parent.parent if home.parent.name == 'profiles' else home


class EventRecorder:
    def __init__(self, root):
        self.path = Path(root) / 'plugin-data' / 'hermes-metrics' / 'events.db'
        self.queue = queue.Queue(maxsize=4096)
        self.thread = threading.Thread(target=self._worker, daemon=True, name='hermes-metrics-writer')
        self.thread.start()

    def _enqueue(self, kind, payload):
        try:
            self.queue.put_nowait((kind, payload))
        except Exception:
            pass

    def api_call(self, **payload):
        # A call without a model says nothing about consumption; an empty row would only skew counts.
        if not payload.get('model'):
            return
        self._enqueue('call', payload)

    def flush(self):
        self.queue.join()

    def close(self):
        self._enqueue('stop', {})
        self.thread.join(timeout=5)

    def _worker(self):
        db = None
        while True:
            kind, payload = self.queue.get()
            try:
                if kind == 'stop':
                    break
                if db is None:
                    self.path.parent.mkdir(parents=True, exist_ok=True)
                    db = sqlite3.connect(self.path, timeout=0.1)
                    db.execute('PRAGMA journal_mode=WAL')
                    db.execute('PRAGMA busy_timeout=100')
                    db.execute('CREATE TABLE IF NOT EXISTS calls (ts REAL, session_id TEXT, profile TEXT, model TEXT, provider TEXT, duration REAL, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER, reasoning_tokens INTEGER, finish_reason TEXT)')
                now = time.time()
                if kind == 'call':
                    usage = payload.get('usage') or {}
                    if not isinstance(usage, Mapping):
                        continue
                    buckets = [int(usage.get(k + '_tokens') or 0) for k in ('input', 'output', 'cache_read', 'cache_write', 'reasoning')]
                    db.execute('INSERT INTO calls VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', (payload.get('ended_at') or now, payload.get('session_id'), payload['profile'], payload.get('model'), payload.get('provider'), payload.get('api_duration'), *buckets, payload.get('finish_reason')))
                db.commit()
            except Exception:
                if db:
                    try:
                        db.rollback()
                    except Exception:
                        pass
            finally:
                self.queue.task_done()
        if db:
            db.close()
