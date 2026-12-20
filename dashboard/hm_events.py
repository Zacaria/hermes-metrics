"""Best-effort, non-blocking hook recorder. Never stores prompts or message text."""
import os
import queue
import sqlite3
import threading
import time
from pathlib import Path


def current_profile(root):
    """Hermes names the profile after HERMES_HOME (~/.hermes = default, ~/.hermes/profiles/<name>).

    Informational only: a subscription call can fire this hook outside the profile's own process,
    so the reliable link to a profile is calls.session_id (found in that profile's state.db)."""
    if os.getenv('HERMES_PROFILE'):
        return os.getenv('HERMES_PROFILE')
    home = os.getenv('HERMES_HOME')
    if not home:
        return 'default'
    try:
        home, root = Path(home).resolve(), Path(root).resolve()
        if home == root:
            return 'default'
        parts = home.relative_to(root / 'profiles').parts
        return parts[0] if len(parts) == 1 else 'custom'
    except Exception:
        return 'custom'


class EventRecorder:
    def __init__(self, root):
        self.path = Path(root) / 'plugin-data' / 'hermes-metrics' / 'events.db'
        self.profile = current_profile(root)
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

    def request(self, **payload):
        self._enqueue('request', payload)

    def resolve(self, **payload):
        self._enqueue('resolve', payload)

    def approval(self, **payload):
        self._enqueue('approval', payload)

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
                    db.executescript('''CREATE TABLE IF NOT EXISTS calls (ts REAL, session_id TEXT, profile TEXT, model TEXT, provider TEXT, duration REAL, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER, reasoning_tokens INTEGER, finish_reason TEXT);
CREATE TABLE IF NOT EXISTS approvals (ts REAL, session_id TEXT, pattern_key TEXT, description TEXT, choice TEXT);
CREATE TABLE IF NOT EXISTS waits (request_id TEXT PRIMARY KEY, kind TEXT, session_id TEXT, requested_at REAL, resolved_at REAL, outcome TEXT, platform TEXT);''')
                    if 'platform' not in {row[1] for row in db.execute('PRAGMA table_info(waits)')}:
                        db.execute('ALTER TABLE waits ADD COLUMN platform TEXT')
                now = time.time()
                if kind == 'call':
                    usage = payload.get('usage') or {}
                    if not isinstance(usage, dict):
                        continue
                    buckets = [int(usage.get(k + '_tokens') or 0) for k in ('input', 'output', 'cache_read', 'cache_write', 'reasoning')]
                    db.execute('INSERT INTO calls VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', (payload.get('ended_at') or now, payload.get('session_id'), self.profile, payload.get('model'), payload.get('provider'), payload.get('api_duration'), *buckets, payload.get('finish_reason')))
                elif kind == 'request' and payload.get('request_id'):
                    db.execute('INSERT OR IGNORE INTO waits(request_id,kind,session_id,requested_at,platform) VALUES (?,?,?,?,?)', (payload['request_id'], payload.get('kind'), payload.get('session_id'), now, payload.get('platform')))
                elif kind == 'approval' and payload.get('choice'):
                    # Only the rule label and the choice: the command itself may hold secrets.
                    db.execute('INSERT INTO approvals VALUES (?,?,?,?,?)', (now, payload.get('session_id'), payload.get('pattern_key'), (payload.get('description') or '')[:120], payload.get('choice')))
                elif kind == 'resolve' and payload.get('request_id'):
                    db.execute('UPDATE waits SET resolved_at=?,outcome=? WHERE request_id=? AND resolved_at IS NULL', (now, payload.get('outcome'), payload['request_id']))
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
