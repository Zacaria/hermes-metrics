import json
import subprocess
import sys
import time
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "dashboard/hm_quota.py"


def test_quota_cli_reserve_and_stale(tmp_path):
    now = time.time()
    reading = tmp_path / "reading.json"
    reading.write_text(
        json.dumps(
            {
                "collected_at": now,
                "providers": [
                    {
                        "id": "claude",
                        "name": "Claude",
                        "status": "ok",
                        "windows": [{"label": "Week", "used_percent": 20, "resets_at": now + 3.5 * 86400}],
                    },
                    {
                        "id": "grok",
                        "status": "ok",
                        "windows": [{"label": "Week", "used_percent": 0, "resets_at": now + 3.5 * 86400}],
                    },
                ],
            }
        )
    )
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {quota_file: " + json.dumps(str(reading)) + "}}}}"
    )

    def cli():
        return json.loads(subprocess.check_output([sys.executable, str(SCRIPT), "--home", str(tmp_path)], text=True))

    first = cli()
    claude, grok = first["subscriptions"]
    assert claude["state"] == "ok" and claude["mobilisable"]
    assert grok["state"] == "view_only" and not grok["mobilisable"]
    from dashboard import hm_quota

    hm_quota.set_reserve(tmp_path, "claude", 70)
    changed = cli()["subscriptions"][0]
    assert changed["state"] == "at_risk" and not changed["mobilisable"]
    assert changed["windows"][0]["margin_percent"] < claude["windows"][0]["margin_percent"]
    data = json.loads(reading.read_text())
    data["collected_at"] = now - 1000
    reading.write_text(json.dumps(data))
    stale = cli()["subscriptions"][0]
    assert stale["state"] == "unknown" and stale["windows"][0]["used_percent"] is None


@pytest.mark.parametrize(
    ("label", "scope"),
    [
        ("Week", None),
        ("Weekly", None),
        ("  CURRENT WEEK  ", None),
        ("Semaine", None),
        ("Week Opus", "opus"),
        ("Opus week", "opus"),
        ("Semaine Fable", "fable"),
    ],
)
@pytest.mark.parametrize("window_s", [None, 600000])
def test_weekly_window_scope(label, scope, window_s):
    from dashboard.hm_quota import window_info

    assert window_info({"label": label, "window_s": window_s}) == (label, scope, None, window_s or 604800)


@pytest.mark.parametrize("label", ["Week", "Current week"])
def test_all_model_weekly_window_keeps_subscription_available(tmp_path, label):
    now = time.time()
    reading = tmp_path / "reading.json"
    reading.write_text(
        json.dumps(
            {
                "collected_at": now,
                "providers": [
                    {
                        "id": "claude",
                        "status": "ok",
                        "windows": [{"label": label, "used_percent": 33, "resets_at": now + 3.5 * 86400}],
                    }
                ],
            }
        )
    )
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {quota_file: " + json.dumps(str(reading)) + "}}}}"
    )
    sub = json.loads(subprocess.check_output([sys.executable, str(SCRIPT), "--home", str(tmp_path)], text=True))[
        "subscriptions"
    ][0]
    assert sub["windows"][0]["scope"] is None
    assert sub["windows"][0]["state"] == "ok"
    assert sub["state"] == "ok" and sub["mobilisable"]


def test_credits_pass_through_only_from_a_fresh_reading(tmp_path):
    now = time.time()
    reading = tmp_path / "reading.json"
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {quota_file: " + json.dumps(str(reading)) + "}}}}"
    )
    window = [{"label": "5 h", "used_percent": 100, "resets_at": now + 3600}]
    reading.write_text(
        json.dumps(
            {
                "collected_at": now,
                "providers": [
                    {"id": "codex", "status": "ok", "credits": True, "windows": window},
                    {"id": "claude", "status": "ok", "windows": window},
                    {"id": "gemini", "status": "unavailable", "credits": True, "windows": []},
                ],
            }
        )
    )
    codex, claude, gemini = json.loads(
        subprocess.check_output([sys.executable, str(SCRIPT), "--home", str(tmp_path)], text=True)
    )["subscriptions"]
    assert codex["credits"] and codex["state"] == "exhausted" and not codex["mobilisable"]
    assert not claude["credits"] and not gemini["credits"]


def test_used_percent_above_100_is_exhausted_not_unmeasured(tmp_path):
    import sqlite3

    from dashboard import hm_quota

    now = time.time()
    for index, (used, state) in enumerate(
        [(101, "exhausted"), (104.5, "exhausted"), (-1, "unknown"), ("50", "unknown")]
    ):
        home = tmp_path / str(index)
        home.mkdir()
        reading = home / "reading.json"
        reading.write_text(
            json.dumps(
                {
                    "collected_at": now,
                    "providers": [
                        {
                            "id": "claude",
                            "status": "ok",
                            "windows": [{"label": "Week", "used_percent": used, "resets_at": now + 86400}],
                        }
                    ],
                }
            )
        )
        (home / "config.yaml").write_text(
            "plugins: {entries: {hermes-metrics: {settings: {quota_file: " + json.dumps(str(reading)) + "}}}}"
        )
        sub = hm_quota.calculate(home)["subscriptions"][0]
        assert sub["state"] == state and not sub["mobilisable"]
        assert sub["windows"][0]["state"] == state
        assert sub["windows"][0]["used_percent"] == (used if state == "exhausted" else None)
        if state == "exhausted":
            with sqlite3.connect(home / "plugin-data/hermes-metrics/events.db") as db:
                assert db.execute("SELECT used FROM quota_samples").fetchall() == [(used,)]


def test_missing_quota_file_is_reported(tmp_path):
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {quota_file: /missing/quota.json}}}}"
    )
    result = json.loads(subprocess.check_output([sys.executable, str(SCRIPT), "--home", str(tmp_path)], text=True))
    assert result["configured"] and not result["fresh"] and result["errors"]


def test_estimates_merge_profiles_and_exhausted_window(tmp_path, monkeypatch):
    import sqlite3

    from dashboard import hm_quota

    now = time.time()
    monkeypatch.setattr(hm_quota.time, "time", lambda: now)
    other = tmp_path / "profiles/other"
    other.mkdir(parents=True)
    reading = tmp_path / "reading.json"
    reading.write_text(
        json.dumps(
            {
                "collected_at": now,
                "providers": [
                    {
                        "id": "claude",
                        "status": "ok",
                        "windows": [
                            {"label": "Week", "used_percent": 20, "resets_at": now + 3.5 * 86400},
                            {"label": "5 h", "used_percent": 100, "resets_at": now + 3600},
                        ],
                    }
                ],
            }
        )
    )
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {profiles: [other], quota_file: "
        + json.dumps(str(reading))
        + "}}}}"
    )
    dbpath = other / "plugin-data/hermes-metrics/events.db"
    dbpath.parent.mkdir(parents=True)
    with sqlite3.connect(dbpath) as db:
        db.execute("CREATE TABLE quota_samples(ts REAL, subscription TEXT, window TEXT, used REAL, resets_at REAL)")
        db.execute(
            "INSERT INTO quota_samples VALUES (?,?,?,?,?)", (now - 36000, "claude", "Week", 10, now + 3.5 * 86400)
        )
        db.execute(
            "CREATE TABLE calls(ts REAL, profile TEXT, provider TEXT, model TEXT, input_tokens INTEGER, output_tokens INTEGER, cache_write_tokens INTEGER)"
        )
        for age in (8 * 86400, 4 * 86400, 86400):
            db.execute(
                "INSERT INTO calls VALUES (?,?,?,?,?,?,?)", (now - age, "other", "anthropic", "model", 100, 0, 0)
            )
    state = other / "state.db"
    with sqlite3.connect(state) as db:
        db.execute("CREATE TABLE sessions(id TEXT, source TEXT, started_at REAL)")
        db.execute(
            "CREATE TABLE session_model_usage(session_id TEXT, billing_provider TEXT, model TEXT, input_tokens INTEGER, output_tokens INTEGER, cache_write_tokens INTEGER)"
        )
        db.execute("INSERT INTO sessions VALUES ('s','kanban',?)", (now - 100,))
        db.execute("INSERT INTO session_model_usage VALUES ('s','anthropic','model',100,0,0)")
    with sqlite3.connect(tmp_path / "kanban.db") as db:
        db.execute("CREATE TABLE tasks(status TEXT, provider_override TEXT)")
        db.execute("INSERT INTO tasks VALUES ('ready',NULL)")
    sub = hm_quota.calculate(tmp_path)["subscriptions"][0]
    w = sub["windows"][0]
    assert all(value is not None for value in w["estimates"].values())
    assert w["forecast_percent"] == max(w["estimates"].values())
    assert sub["state"] == "exhausted" and sub["limiting_window"] == "5 h" and not sub["mobilisable"]


@pytest.fixture
def client(tmp_path):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from dashboard.plugin_api import router

    now = time.time()
    reading = tmp_path / "reading.json"
    reading.write_text(
        json.dumps(
            {
                "collected_at": now,
                "providers": [
                    {"id": "claude", "status": "ok", "windows": []},
                    {"id": "grok", "status": "ok", "windows": []},
                ],
            }
        )
    )
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {quota_file: " + json.dumps(str(reading)) + "}}}}"
    )
    app = FastAPI()
    app.include_router(router)
    return TestClient(app, raise_server_exceptions=False)


def test_quota_http_validation(client):
    assert client.get("/quota").status_code == 200
    for percent in (True, "10", -1, 101):
        assert client.post("/quota/reserve", json={"subscription": "claude", "percent": percent}).status_code == 422
    for ident in ("unknown", "grok"):
        assert client.post("/quota/reserve", json={"subscription": ident, "percent": 10}).status_code == 404
    assert (
        client.post("/quota/reserve", json={"subscription": "claude", "percent": 20}).json()["subscriptions"][0][
            "reserve_percent"
        ]
        == 20
    )


@pytest.mark.parametrize("damaged", [b"not json", b"[]"])
def test_cannot_save_over_damaged_reserves(tmp_path, client, damaged):
    path = tmp_path / "plugin-data/hermes-metrics/reserves.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(damaged)

    response = client.post("/quota/reserve", json={"subscription": "claude", "percent": 20})

    assert response.status_code == 503
    assert "reserves.json" in response.json()["detail"]
    assert path.read_bytes() == damaged


def test_garbled_window_timestamp_does_not_crash(tmp_path):
    from dashboard import hm_quota

    reading = tmp_path / "reading.json"
    reading.write_text(
        json.dumps(
            {
                "collected_at": time.time(),
                "providers": [
                    {
                        "id": "claude",
                        "status": "ok",
                        "windows": [{"label": "Month", "used_percent": 5, "resets_at": 1e100}],
                    }
                ],
            }
        )
    )
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {quota_file: " + json.dumps(str(reading)) + "}}}}"
    )
    result = hm_quota.calculate(tmp_path)
    assert result["errors"] and not any(s["mobilisable"] for s in result["subscriptions"])


def test_scope_expired_and_provider_staleness(tmp_path):
    from dashboard import hm_quota

    now = time.time()
    reading = tmp_path / "reading.json"
    data = {
        "collected_at": now,
        "_provider_collected_at": {"codex": now - 901},
        "providers": [
            {
                "id": "claude",
                "status": "ok",
                "windows": [
                    {"label": "Week Fable", "used_percent": 5, "resets_at": now + 86400},
                    {"label": "Session", "used_percent": 20, "resets_at": now - 1},
                ],
            },
            {
                "id": "codex",
                "status": "ok",
                "windows": [{"label": "Week", "used_percent": 5, "resets_at": now + 86400}],
            },
        ],
    }
    reading.write_text(json.dumps(data))
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {quota_file: " + json.dumps(str(reading)) + "}}}}"
    )
    first, second = hm_quota.calculate(tmp_path)["subscriptions"]
    assert first["state"] == "unknown" and not first["mobilisable"]
    assert first["windows"][0]["scope"] == "fable"
    assert first["windows"][1]["used_percent"] is None
    assert second["status"] == "stale" and second["windows"][0]["used_percent"] is None


def test_hook_sampling_does_not_drop_call(tmp_path):
    import sqlite3

    from dashboard.hm_events import EventRecorder

    now = time.time()
    reading = tmp_path / "reading.json"
    reading.write_text(
        json.dumps(
            {
                "collected_at": now,
                "providers": [
                    {
                        "id": "claude",
                        "status": "ok",
                        "windows": [{"label": "Week", "used_percent": 5, "resets_at": now + 86400}],
                    }
                ],
            }
        )
    )
    (tmp_path / "config.yaml").write_text(
        "plugins: {entries: {hermes-metrics: {settings: {quota_file: " + json.dumps(str(reading)) + "}}}}"
    )
    recorder = EventRecorder(tmp_path)
    recorder.api_call(model="test", provider="anthropic", profile="default", usage={"input_tokens": 2})
    recorder.api_call(model="test", provider="anthropic", profile="default", usage={"input_tokens": 3})
    recorder.close()
    with sqlite3.connect(tmp_path / "plugin-data/hermes-metrics/events.db") as db:
        assert db.execute("SELECT count(*) FROM calls").fetchone()[0] == 2
        assert db.execute("SELECT count(*) FROM quota_samples").fetchone()[0] == 1
