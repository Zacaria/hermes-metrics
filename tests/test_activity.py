import sqlite3
import threading
import time

from fastapi import FastAPI
from fastapi.testclient import TestClient
from dashboard import hm_summary


def test_activity_contract(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    now = time.time()
    state = tmp_path / 'state.db'
    with sqlite3.connect('file:/home/hermes/.hermes/profiles/builder/state.db?mode=ro', uri=True) as real:
        schemas = [real.execute('select sql from sqlite_master where name=?', (n,)).fetchone()[0] for n in ('sessions', 'messages', 'session_model_usage')]
    with sqlite3.connect(state) as db:
        for sql in schemas: db.execute(sql)
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at,model) VALUES ('s','cli',?,?,?,'model')", (now-1000, now-1, now-1))
        db.executemany('INSERT INTO messages(session_id,role,content,timestamp,tool_name) VALUES (?,?,?,?,?)', [
            ('s','user','build',now-900,None), ('s','assistant','done',now-890,None),
            ('s','user','non, wrong',now-800,None), ('s','tool','question',now-790,'clarify'), ('s','assistant','done',now-780,None),
            ('s','user','a completely new task',now-700,None), ('s','assistant','done',now-690,None)])
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at) VALUES ('long','cli',?,?,?)", (now-20000,now-1,now-1))
        db.executemany('INSERT INTO messages(session_id,role,content,timestamp) VALUES (?,?,?,?)', [('long','user','build',now-19000),('long','assistant','done',now-18990),('long','user','continue',now-4000),('long','assistant','done',now-3990)])
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at) VALUES ('old','subagent',?,?,?)", (now-9*86400,now-9*86400+30,now-9*86400+30))
    events = tmp_path/'plugin-data/hermes-metrics/events.db'; events.parent.mkdir(parents=True)
    with sqlite3.connect(events) as db:
        db.execute('CREATE TABLE calls(ts REAL, model TEXT, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER)')
        db.execute('CREATE TABLE waits(request_id TEXT,kind TEXT,session_id TEXT,requested_at REAL,resolved_at REAL,platform TEXT)')
        db.execute("INSERT INTO calls VALUES (?, 'model', 2, 3, 4, 5)", (now-50,))
        db.execute("INSERT INTO waits VALUES ('w','approval','long',?,?,NULL)", (now-3980, now-3970))
    board = tmp_path/'kanban/boards/test/kanban.db'; board.parent.mkdir(parents=True)
    with sqlite3.connect('file:/home/hermes/.hermes/kanban/boards/self-improvement/kanban.db?mode=ro', uri=True) as real:
        schemas = [real.execute('select sql from sqlite_master where name=?', (n,)).fetchone()[0] for n in ('tasks', 'task_runs')]
    with sqlite3.connect(board) as db:
        for sql in schemas: db.execute(sql)
        db.execute("INSERT INTO tasks(id,title,status,created_at) VALUES ('t','Test','done',?)", (int(now-200),))
        db.execute("INSERT INTO task_runs(task_id,profile,status,started_at,ended_at,outcome) VALUES ('t','builder','completed',?,?,'completed')", (int(now-100),int(now-10)))
        db.execute("INSERT INTO task_runs(task_id,profile,status,started_at,ended_at,outcome) VALUES ('t','builder','reclaimed',?,?,'reclaimed')", (int(now-190),int(now-180)))
    from dashboard import hm_activity
    before = hm_summary.calculate(7, tmp_path)
    a = hm_activity.calculate(7, tmp_path)
    after = hm_summary.calculate(7, tmp_path)
    for key in ('overview','models','levels','units','series'):
        assert before[key] == after[key]
    units = [dict(zip(a['columns'], row)) for row in a['units']]
    main = [u for u in units if u['kind'] == 'main']
    turns = sorted((u for u in main if u['started_at'] >= round(now-900)), key=lambda u: u['started_at'])
    long = [u for u in main if u['started_at'] < round(now-900)]
    assert len(long) == 2 and all(u['relaunch_s'] is None for u in long)
    assert any(u['waited'] for u in long)
    runs = [u for u in units if u['kind'] == 'kanban']
    assert len(runs) == 1 and runs[0]['ended_at'] == int(now-10) and runs[0]['waited'] is None
    assert len(turns) == 3 and all(len(row)==len(a['columns']) for row in a['units'])
    previous = [dict(zip(a['previous_columns'], row)) for row in a['previous_units']]
    assert [u['kind'] for u in previous] == ['subagent'] and not any(u['kind'] == 'subagent' for u in units)
    assert turns[0]['ended_at'] == round(now-890) and turns[0]['follow_up'] is None
    assert turns[1]['relaunch_s'] == 90 and turns[1]['waited'] is True and turns[1]['follow_up'] == 'correction'
    assert turns[2]['relaunch_s'] is None and turns[2]['follow_up'] == 'new'
    assert a['fine']['models'] == ['model'] and sum(sum(p[1]) for p in a['fine']['points']) == 14
    assert a['goals'] == {'parallelism':1.5,'autonomy':97,'relaunch_minutes':2,'correction':10}
    (tmp_path/'config.yaml').write_text('plugins:\n  entries:\n    hermes-metrics:\n      settings:\n        goal_parallelism: 30\n        goal_autonomy: -2\n        goal_relaunch_minutes: 5\n        goal_correction: bad\n')
    assert hm_activity.calculate(7,tmp_path)['goals'] == {'parallelism':20,'autonomy':0,'relaunch_minutes':5,'correction':10}


def test_previous_waits_available_for_blocked_comparison(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    from dashboard import hm_activity
    now = time.time()
    events = tmp_path / 'plugin-data/hermes-metrics/events.db'; events.parent.mkdir(parents=True)
    with sqlite3.connect(events) as db:
        db.execute('CREATE TABLE calls(ts REAL, model TEXT, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER)')
        db.execute('CREATE TABLE waits(session_id TEXT,kind TEXT,requested_at REAL,resolved_at REAL,outcome TEXT)')
        db.execute("INSERT INTO waits VALUES ('previous','approval',?,?, 'resolved')", (now-9*86400, now-9*86400+60))
    assert any(w[0]=='previous' for w in hm_activity.calculate(7, tmp_path)['waits'])


def test_activity_http_validation(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path/'cache'))
    from dashboard.plugin_api import router
    app = FastAPI(); app.include_router(router)
    with TestClient(app) as client:
        response = client.get('/activity?days=2')
        assert response.status_code == 422
        assert response.json()['detail'] == 'days must be 1, 7, 30 or 90'
        response = client.get('/activity?days=invalid')
        assert response.status_code == 422 and response.json()['detail'] == 'days must be 1, 7, 30 or 90'
        response = client.get('/activity?days=7')
        assert response.status_code == 200 and response.json()['warming'] is True
        # Hermes' plugin host decodes bodies but keeps Content-Encoding: the plugin must never set it.
        assert 'content-encoding' not in response.headers and response.json()['goals']['parallelism'] == 1.5
    # The refresh thread resolves its cache path late: let it finish, or it writes into the next test's cache.
    for t in threading.enumerate():
        if t.name == 'metrics-activity': t.join(5)


def test_cache_does_not_replace_complete_with_partial(tmp_path, monkeypatch):
    import json
    import threading
    from dashboard import hm_activity
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path/'cache'))
    complete = hm_activity.empty(7, tmp_path)
    complete.update(warming=False, errors=[])
    with hm_summary.cache(tmp_path) as db:
        db.execute('CREATE TABLE activities (days INTEGER PRIMARY KEY, ts REAL, data TEXT)')
        db.execute('INSERT INTO activities VALUES (?,?,?)', (7, time.time()-200, json.dumps(complete)))
    started = threading.Event(); release = threading.Event()
    def partial(days, root):
        started.set(); release.wait(5)
        return dict(complete, errors=['source unavailable'])
    monkeypatch.setattr(hm_activity, 'calculate', partial)
    assert hm_activity.get_cached(7)['warming'] is True
    assert started.wait(5)
    release.set()
    deadline = time.monotonic()+5
    while hm_activity.WORKING and time.monotonic()<deadline:
        time.sleep(.01)
    assert not hm_activity.WORKING
    with hm_summary.ro(hm_summary.cache_path(tmp_path)) as db:
        assert json.loads(db.execute('SELECT data FROM activities WHERE days=7').fetchone()[0])['errors'] == []
