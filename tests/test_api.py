import importlib.util
import json
import sqlite3
import sys
import time
from contextlib import closing
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "/api/plugins/hermes-metrics"


@pytest.fixture
def root(tmp_path, monkeypatch):
    """A completely blank Hermes home."""
    blank = tmp_path / "blank"
    blank.mkdir()
    monkeypatch.setenv("HERMES_METRICS_HOME", str(blank))
    monkeypatch.delenv("HERMES_METRICS_CACHE_DIR", raising=False)
    return blank


@pytest.fixture
def client(root):
    from dashboard.plugin_api import router

    app = FastAPI()
    app.include_router(router, prefix=PREFIX)
    with TestClient(app) as http:
        yield http


def settled(client, path):
    """The answer once the background calculation is over."""
    deadline = time.time() + 10
    while True:
        response = client.get(PREFIX + path)
        assert response.status_code == 200
        body = response.json()
        assert body["failure"] is None and body["errors"] == []
        if not body["warming"]:
            return body
        assert time.time() < deadline, "still warming"
        time.sleep(0.02)


@pytest.mark.parametrize("days", [1, 7, 30, 90])
def test_blank_root_is_served_without_failure_or_error(client, days):
    for path in (f"/summary?days={days}", f"/insights?days={days}"):
        first = client.get(PREFIX + path)
        assert first.status_code == 200
        assert first.json()["failure"] is None and first.json()["errors"] == []
    summary, insights = settled(client, f"/summary?days={days}"), settled(client, f"/insights?days={days}")
    assert summary["contract"] == insights["contract"] == "1"
    assert summary["period"]["days"] == insights["period"]["days"] == days
    assert summary["models"] == summary["projects"] == summary["tasks"] == summary["calls"]["points"] == []
    assert insights["facts"]["rows"] == insights["facts"]["models"] == insights["sessions"] == insights["leads"] == []


def test_http_validation_health_and_removed_routes(client):
    for path in ("/summary", "/insights"):
        for days in ("2", "abc"):
            assert client.get(f"{PREFIX}{path}?days={days}").status_code == 422
        assert client.get(f"{PREFIX}{path}?days=5").json()["detail"] == "days must be 1, 7, 30 or 90"
    for path in ("/activity", "/routing"):
        assert client.get(PREFIX + path).status_code == 404
    version = json.loads((ROOT / "dashboard/manifest.json").read_text())["version"]
    assert client.get(PREFIX + "/health").json() == {"ok": True, "version": version}


def test_remount_reloads_local_aggregation(tmp_path, monkeypatch):
    (tmp_path / "plugin_api.py").write_text((ROOT / "dashboard/plugin_api.py").read_text())
    helpers = [tmp_path / "hm_summary.py", tmp_path / "hm_insights.py"]
    (tmp_path / "hm_fix.py").write_text("def state(root): return None\n")

    def write(revision):
        for helper in helpers:
            helper.write_text(
                f"def get_cached(days): return {{'revision': '{revision}'}}\ndef home_path(): return None\n"
            )

    def mount():
        spec = importlib.util.spec_from_file_location(
            "hermes_dashboard_plugin_hermes-metrics_test", tmp_path / "plugin_api.py"
        )
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    monkeypatch.syspath_prepend(str(tmp_path))
    previous = {name: sys.modules.pop(name, None) for name in ("hm_summary", "hm_insights", "hm_fix")}
    try:
        for revision in ("first", "second version"):
            write(revision)
            mounted = mount()
            assert (
                json.loads(mounted.get_summary(7).body)["revision"]
                == json.loads(mounted.get_insights(7).body)["revision"]
                == revision
            )
    finally:
        for name, module in previous.items():
            sys.modules.pop(name, None)
            if module is not None:
                sys.modules[name] = module


def test_registration_records_api_calls_only(root):
    spec = importlib.util.spec_from_file_location("metrics_plugin_test", ROOT / "__init__.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    from hermes_sdk import model
    from hermes_sdk.testing import FakeServices, TestHost

    with TestHost(module.plugin, services=FakeServices(profile_home=root)) as host:
        host.fire_hook(
            model.request.finished,
            {
                "usage": {"input_tokens": 2},
                "session_id": "s",
                "model": "acme-big",
                "provider": "acme",
                "api_call_count": 1,
                "started_at": 1,
                "ended_at": 2,
                "api_duration": 1,
                "message_count": 0,
                "assistant_message": {"role": "assistant"},
                "assistant_content_chars": 0,
                "assistant_tool_call_count": 0,
            },
        )
        assert host.run_command("usage-dashboard") == "http://127.0.0.1:9119/usage"
    with closing(sqlite3.connect(root / "plugin-data/hermes-metrics/events.db")) as db:
        assert db.execute("select input_tokens from calls").fetchone()[0] == 2
        assert {r[0] for r in db.execute("select name from sqlite_master where type='table'")} == {"calls"}
