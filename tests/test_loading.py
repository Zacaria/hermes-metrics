import sqlite3
import threading
import time
from pathlib import Path
import pytest
from dashboard import hm_summary as summary, hm_activity as activity, hm_insights as insights, hm_routing as routing


@pytest.mark.parametrize('path', ['plugin.yaml','dashboard/manifest.json','README.md','dashboard/dist/index.js','desktop/plugin.js'])
def test_release_version(path):
    assert '0.8.1' in (Path(__file__).resolve().parents[1]/path).read_text()


@pytest.mark.parametrize('module,kind', [(summary,'summary'),(activity,'activity'),(insights,'insights'),(routing,'routing')])
def test_failure_retry_and_success(tmp_path, monkeypatch, module, kind):
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    threads=[]; start=threading.Thread.start
    def capture(t):
        threads.append(t); start(t)
    monkeypatch.setattr(threading.Thread, 'start', capture)
    name='calculate_base' if kind=='routing' else 'calculate'
    original=getattr(module, name)
    calls=[]
    def fail(*args):
        calls.append(1)
        raise RuntimeError('test failure')
    monkeypatch.setattr(module, name, fail)
    try:
        module.get_cached(1)
        for t in threads: t.join(5); assert not t.is_alive()
        failed=module.get_cached(1)
        assert failed['warming'] and 'RuntimeError' in failed['failure']
        assert failed['failure'] in failed['errors']
        assert len(calls)==1
        summary.FAILURES[(kind, (str(tmp_path), 1) if kind in ('insights','routing') else (str(tmp_path),str(tmp_path/'cache'/'cache.db'),1))] = (time.time()-summary.RETRY_S-1, failed['failure'])
        if kind=='routing':
            value=original(1,tmp_path)
        else:
            value = module.empty(1, tmp_path) if kind in ('summary','activity') else module.empty(1)
            value['warming']=False
        monkeypatch.setattr(module, name, lambda *args: value)
        module.get_cached(1)
        for t in threads: t.join(5); assert not t.is_alive()
        result=module.get_cached(1)
        assert result['failure'] is None
        assert failed['failure'] not in result['errors']
    finally:
        for t in threads: t.join(5)


def test_summary_periods_start_independently(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path/'cache'))
    entered={n:threading.Event() for n in (1,90)}; release=threading.Event(); threads=[]
    start=threading.Thread.start
    def capture(t): threads.append(t); start(t)
    monkeypatch.setattr(threading.Thread,'start',capture)
    def calc(days,root):
        entered[days].set(); release.wait(5)
        return summary.empty(days,root)
    monkeypatch.setattr(summary,'calculate',calc)
    try:
        summary.get_cached(90); assert entered[90].wait(2)
        summary.get_cached(1); assert entered[1].wait(2)
    finally:
        release.set()
        for t in threads: t.join(5)


def test_running_calculation_never_locks_the_cache(tmp_path, monkeypatch):
    # 22 Dec 2026: one open transaction per calculation hid ready results and failed the other periods.
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    monkeypatch.setattr(summary, 'extract_turns', lambda *args: [])
    running = summary.cache(tmp_path)
    try:
        summary.cached_turns(running, tmp_path / 'state.db', {'id': 's', 'last_activity_at': 1, 'started_at': 1}, {})
        with sqlite3.connect(summary.cache_path(tmp_path), timeout=0) as other:
            other.execute('INSERT INTO summaries VALUES (1, 1, ?)', ('{}',))
    finally:
        running.close()


def test_two_calculations_extract_a_session_once(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    calls = []
    def extract(*args):
        calls.append(args); time.sleep(.2); return []
    monkeypatch.setattr(summary, 'extract_turns', extract)
    session = {'id': 's', 'last_activity_at': 1, 'started_at': 1}
    def run():
        c = summary.cache(tmp_path); summary.cached_turns(c, tmp_path / 'state.db', session, {}); c.close()
    threads = [threading.Thread(target=run) for _ in range(2)]
    [t.start() for t in threads]; [t.join() for t in threads]
    assert len(calls) == 1
