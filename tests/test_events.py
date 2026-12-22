import importlib.util
import sqlite3
import sys
from pathlib import Path

from dashboard import hm_events
from dashboard.hm_events import EventRecorder, current_profile


def test_observer_records_calls_without_message_text(tmp_path):
    recorder = EventRecorder(tmp_path)
    recorder.api_call(session_id='s', model='m', provider='p', ended_at=102, api_duration=2,
                      usage={'input_tokens': 10, 'cache_read_tokens': 20}, prompt='private')
    recorder.flush()
    recorder.close()
    with sqlite3.connect(tmp_path / 'plugin-data/hermes-metrics/events.db') as db:
        row = db.execute('select * from calls').fetchone()
        assert db.execute('select session_id,input_tokens,cache_read_tokens from calls').fetchone() == ('s', 10, 20)
        assert 'private' not in str(row)
        assert {x[0] for x in db.execute("select name from sqlite_master where type='table'")} == {'calls'}


def test_profile_comes_from_hermes_home(tmp_path, monkeypatch):
    monkeypatch.delenv('HERMES_PROFILE', raising=False)
    monkeypatch.setenv('HERMES_HOME', str(tmp_path / 'profiles' / 'reviewer'))
    assert current_profile(tmp_path) == 'reviewer'
    monkeypatch.setenv('HERMES_HOME', str(tmp_path))
    assert current_profile(tmp_path) == 'default'


def test_bad_payloads_do_not_raise(tmp_path):
    recorder = EventRecorder(tmp_path)
    recorder.api_call(usage=object())
    recorder.api_call(model='m', usage=object())
    recorder.api_call(model=None, usage=None)
    recorder.flush()
    recorder.close()
    with sqlite3.connect(tmp_path / 'plugin-data/hermes-metrics/events.db') as db:
        assert db.execute('select count(*) from calls').fetchone() == (0,)


def test_root_path_prefers_explicit_root_then_profile_home(tmp_path, monkeypatch):
    monkeypatch.delenv('HERMES_METRICS_ROOT', raising=False)
    monkeypatch.setenv('HERMES_HOME', str(tmp_path / 'profiles' / 'builder'))
    assert hm_events.root_path() == tmp_path
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path / 'other'))
    assert hm_events.root_path() == tmp_path / 'other'


def test_recorder_preserves_existing_approvals_and_waits(tmp_path):
    path = tmp_path / 'plugin-data/hermes-metrics/events.db'
    path.parent.mkdir(parents=True)
    with sqlite3.connect(path) as db:
        db.execute('CREATE TABLE approvals (payload BLOB)')
        db.execute('CREATE TABLE waits (payload BLOB)')
        db.execute('INSERT INTO approvals VALUES (?)', (b'private\x00approval',))
        db.execute('INSERT INTO waits VALUES (?)', (b'private\x00wait',))
        before = [db.execute(f'SELECT * FROM {table}').fetchall() for table in ('approvals', 'waits')]
        schemas = db.execute("SELECT name,sql FROM sqlite_master WHERE name IN ('approvals','waits') ORDER BY name").fetchall()
    recorder = hm_events.EventRecorder(tmp_path)
    recorder.api_call(model='model', usage={'input_tokens': 3})
    recorder.flush()
    recorder.close()
    with sqlite3.connect(path) as db:
        assert [db.execute(f'SELECT * FROM {table}').fetchall() for table in ('approvals', 'waits')] == before
        assert db.execute("SELECT name,sql FROM sqlite_master WHERE name IN ('approvals','waits') ORDER BY name").fetchall() == schemas
        assert db.execute('SELECT input_tokens FROM calls').fetchone() == (3,)


def test_registration_exposes_only_api_hook_and_english_usage_url(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    (tmp_path / 'config.yaml').write_text('webapp:\n  public_url: https://example.test/\n')
    path = Path(__file__).resolve().parents[1] / '__init__.py'
    spec = importlib.util.spec_from_file_location('metrics_plugin', path, submodule_search_locations=[str(path.parent)])
    module = importlib.util.module_from_spec(spec)
    monkeypatch.setitem(sys.modules, spec.name, module)
    spec.loader.exec_module(module)

    class Context:
        def __init__(self): self.hooks = {}; self.commands = {}
        def register_hook(self, name, fn): self.hooks[name] = fn
        def register_command(self, name, fn, description): self.commands[name] = (fn, description)
        def on_unload(self, fn): self.close = fn
    ctx = Context()
    module.register(ctx)
    try:
        assert list(ctx.hooks) == ['post_api_request']
        command, description = ctx.commands['usage-dashboard']
        assert command() == 'https://example.test/usage'
        assert description == 'Open the Usage dashboard'
    finally:
        ctx.close()
