import sqlite3
import threading
import time
from contextlib import closing
from pathlib import Path

import pytest

from dashboard import hm_insights as insights
from dashboard import hm_summary as summary


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setenv("HERMES_METRICS_HOME", str(tmp_path))
    monkeypatch.setenv("HERMES_METRICS_CACHE_DIR", str(tmp_path / "cache"))


@pytest.fixture
def threads(monkeypatch):
    """Every metrics thread started by the test, joined at the end so none outlives it."""
    started = []
    start = threading.Thread.start

    def capture(t):
        if t.name.startswith("metrics-") and not t.name.startswith("metrics-reader"):
            started.append(t)
        start(t)

    monkeypatch.setattr(threading.Thread, "start", capture)
    yield started
    for t in started:
        t.join(5)
        assert not t.is_alive()


def join(threads):
    for t in threads:
        t.join(5)
        assert not t.is_alive()


@pytest.mark.parametrize(
    "path", ["plugin.yaml", "dashboard/manifest.json", "dashboard/dist/index.js", "desktop/plugin.js"]
)
def test_release_version(path):
    assert "0.16.1" in (Path(__file__).resolve().parents[1] / path).read_text()


@pytest.mark.parametrize("module,kind", [(summary, "summary"), (insights, "insights")])
def test_failure_retry_and_success(tmp_path, monkeypatch, threads, module, kind):
    calls = []

    def fail(*args):
        calls.append(1)
        raise RuntimeError("test failure")

    monkeypatch.setattr(module, "calculate", fail)
    module.get_cached(1)
    join(threads)
    failed = module.get_cached(1)
    assert (
        failed["warming"]
        and failed["failure"] == "The calculation failed (RuntimeError: test failure). Retrying automatically."
    )
    assert failed["failure"] in failed["errors"]
    assert len(calls) == 1
    key = (str(tmp_path), str(tmp_path / "cache" / "cache.db"), 1, ("default",))
    summary.FAILURES[(kind, key)] = (time.time() - summary.RETRY_S - 1, failed["failure"])
    value = module.empty(1, tmp_path, {"default": tmp_path})
    value["warming"] = False
    monkeypatch.setattr(module, "calculate", lambda *args: value)
    module.get_cached(1)
    join(threads)
    result = module.get_cached(1)
    assert result["failure"] is None and result["warming"] is False
    assert failed["failure"] not in result["errors"]


def test_blank_root_is_computed_in_the_background_without_failing(threads):
    assert summary.get_cached(30)["warming"] is True
    join(threads)
    result = summary.get_cached(30)
    assert result["warming"] is False and result["failure"] is None and result["errors"] == []


def test_summary_periods_start_independently(monkeypatch, threads):
    entered = {n: threading.Event() for n in (1, 90)}
    release = threading.Event()

    def calc(days, home, selected):
        entered[days].set()
        release.wait(5)
        return summary.empty(days, home, selected)

    monkeypatch.setattr(summary, "calculate", calc)
    try:
        summary.get_cached(90)
        assert entered[90].wait(2)
        summary.get_cached(1)
        assert entered[1].wait(2)
    finally:
        release.set()


def test_opening_an_empty_cache_from_many_threads(tmp_path, monkeypatch):
    errors = []
    for attempt in range(20):
        monkeypatch.setenv("HERMES_METRICS_CACHE_DIR", str(tmp_path / f"cache{attempt}"))
        barrier = threading.Barrier(12)

        def open_cache(barrier=barrier):
            barrier.wait(5)
            try:
                with closing(summary.cache(tmp_path)) as db:
                    db.execute("SELECT * FROM summaries").fetchall()
            except Exception as error:  # noqa: BLE001 - collect all worker exceptions for the test assertion
                errors.append(repr(error))

        workers = [threading.Thread(target=open_cache) for _ in range(12)]
        [t.start() for t in workers]
        join(workers)
    assert errors == []


SESSION = {"id": "s", "last_activity_at": 1, "started_at": 1}


def empty_state(path):
    with closing(sqlite3.connect(path)) as db:
        db.execute("CREATE TABLE messages (id INTEGER PRIMARY KEY, session_id TEXT, role TEXT, timestamp REAL)")
    return path


def test_running_calculation_never_locks_the_cache(tmp_path):
    state = empty_state(tmp_path / "state.db")
    with closing(summary.cache(tmp_path)) as running:
        assert summary.session_details(running, [(state, SESSION)]) == {(str(state), "s"): {"turns": []}}
        with closing(sqlite3.connect(summary.cache_path(tmp_path), timeout=0)) as other:
            other.execute("INSERT INTO summaries VALUES (1, 1, ?)", ("{}",))
            other.commit()


def test_two_calculations_read_a_session_once(tmp_path, monkeypatch):
    state = empty_state(tmp_path / "state.db")
    calls = []

    def read(*args):
        calls.append(args)
        time.sleep(0.2)
        return {"turns": []}

    monkeypatch.setattr(summary, "read_session", read)

    def run():
        with closing(summary.cache(tmp_path)) as c:
            summary.session_details(c, [(state, SESSION)])

    workers = [threading.Thread(target=run) for _ in range(2)]
    [t.start() for t in workers]
    join(workers)
    assert len(calls) == 1
