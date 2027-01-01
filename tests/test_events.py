import importlib.util
import sqlite3
import sys
from pathlib import Path

from dashboard import hm_events
from dashboard.hm_events import EventRecorder


def test_observer_records_calls_without_message_text(tmp_path):
    recorder = EventRecorder(tmp_path)
    from collections import UserDict

    recorder.api_call(
        session_id="s",
        model="m",
        provider="p",
        profile="default",
        ended_at=102,
        api_duration=2,
        usage=UserDict(input_tokens=10, cache_read_tokens=20),
        prompt="private",
    )
    recorder.flush()
    recorder.close()
    with sqlite3.connect(tmp_path / "plugin-data/hermes-metrics/events.db") as db:
        row = db.execute("select * from calls").fetchone()
        assert db.execute("select session_id,input_tokens,cache_read_tokens from calls").fetchone() == ("s", 10, 20)
        assert "private" not in str(row)
        assert {x[0] for x in db.execute("select name from sqlite_master where type='table'")} == {"calls"}


def test_sdk_profiles_record_separately(tmp_path, monkeypatch):
    from hermes_sdk import model
    from hermes_sdk.testing import FakeServices, TestHost

    monkeypatch.delenv("HERMES_METRICS_HOME", raising=False)
    path = Path(__file__).resolve().parents[1] / "__init__.py"
    spec = importlib.util.spec_from_file_location("metrics_plugin", path, submodule_search_locations=[str(path.parent)])
    module = importlib.util.module_from_spec(spec)
    monkeypatch.setitem(sys.modules, spec.name, module)
    spec.loader.exec_module(module)
    homes = [("default", tmp_path), ("builder", tmp_path / "profiles/builder")]
    with (
        TestHost(module.plugin, services=FakeServices(profile_home=homes[0][1], profile=homes[0][0])) as first,
        TestHost(module.plugin, services=FakeServices(profile_home=homes[1][1], profile=homes[1][0])) as second,
    ):
        for host, (profile, home) in zip((first, second), homes):
            host.fire_hook(
                model.request.finished,
                {
                    "session_id": profile,
                    "model": "m",
                    "provider": "p",
                    "api_call_count": 1,
                    "started_at": 1,
                    "ended_at": 2,
                    "api_duration": 1,
                    "message_count": 0,
                    "assistant_message": {"role": "assistant"},
                    "assistant_content_chars": 0,
                    "assistant_tool_call_count": 0,
                    "usage": {"input_tokens": 2},
                },
            )
    for profile, home in homes:
        with sqlite3.connect(home / "plugin-data/hermes-metrics/events.db") as db:
            assert db.execute("select session_id,profile,input_tokens from calls").fetchall() == [(profile, profile, 2)]


def test_bad_payloads_do_not_raise(tmp_path):
    recorder = EventRecorder(tmp_path)
    recorder.api_call(usage=object())
    recorder.api_call(model="m", usage=object())
    recorder.api_call(model=None, usage=None)
    recorder.flush()
    recorder.close()
    with sqlite3.connect(tmp_path / "plugin-data/hermes-metrics/events.db") as db:
        assert db.execute("select count(*) from calls").fetchone() == (0,)


def test_home_path_and_shared_root(tmp_path, monkeypatch):
    monkeypatch.delenv("HERMES_METRICS_HOME", raising=False)
    monkeypatch.setattr(hm_events, "host_home", lambda: tmp_path / "profiles/builder")
    assert hm_events.home_path() == tmp_path / "profiles/builder"
    assert hm_events.root_of(hm_events.home_path()) == tmp_path
    monkeypatch.setenv("HERMES_METRICS_HOME", str(tmp_path / "other"))
    assert hm_events.home_path() == tmp_path / "other"


def test_recorder_preserves_existing_approvals_and_waits(tmp_path):
    path = tmp_path / "plugin-data/hermes-metrics/events.db"
    path.parent.mkdir(parents=True)
    with sqlite3.connect(path) as db:
        db.execute("CREATE TABLE approvals (payload BLOB)")
        db.execute("CREATE TABLE waits (payload BLOB)")
        db.execute("INSERT INTO approvals VALUES (?)", (b"private\x00approval",))
        db.execute("INSERT INTO waits VALUES (?)", (b"private\x00wait",))
        before = [db.execute(f"SELECT * FROM {table}").fetchall() for table in ("approvals", "waits")]
        schemas = db.execute(
            "SELECT name,sql FROM sqlite_master WHERE name IN ('approvals','waits') ORDER BY name"
        ).fetchall()
    recorder = hm_events.EventRecorder(tmp_path)
    recorder.api_call(model="model", profile="default", usage={"input_tokens": 3})
    recorder.flush()
    recorder.close()
    with sqlite3.connect(path) as db:
        assert [db.execute(f"SELECT * FROM {table}").fetchall() for table in ("approvals", "waits")] == before
        assert (
            db.execute(
                "SELECT name,sql FROM sqlite_master WHERE name IN ('approvals','waits') ORDER BY name"
            ).fetchall()
            == schemas
        )
        assert db.execute("SELECT input_tokens FROM calls").fetchone() == (3,)


def test_registration_exposes_only_api_hook_and_english_usage_url(tmp_path, monkeypatch):
    monkeypatch.setenv("HERMES_METRICS_HOME", str(tmp_path))
    (tmp_path / "config.yaml").write_text("webapp:\n  public_url: https://example.test/\n")
    path = Path(__file__).resolve().parents[1] / "__init__.py"
    spec = importlib.util.spec_from_file_location("metrics_plugin", path, submodule_search_locations=[str(path.parent)])
    module = importlib.util.module_from_spec(spec)
    monkeypatch.setitem(sys.modules, spec.name, module)
    spec.loader.exec_module(module)

    from hermes_sdk.testing import FakeServices, TestHost

    with TestHost(module.plugin, services=FakeServices(profile_home=tmp_path)) as host:
        assert host.run_command("usage-dashboard") == "https://example.test/usage"
        assert module.plugin.extensions[0].description == "Open the Usage dashboard"
