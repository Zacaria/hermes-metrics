import sqlite3
import time
from pathlib import Path

from dashboard import hm_summary as summary


def schema(path, names):
    with sqlite3.connect(Path(path).resolve().as_uri() + '?mode=ro', uri=True) as db:
        return [db.execute('select sql from sqlite_master where name=?', (name,)).fetchone()[0] for name in names]


def test_aggregation_real_schema_and_turn_cache(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    state = tmp_path / 'profiles/builder/state.db'; state.parent.mkdir(parents=True)
    board = tmp_path / 'kanban/boards/test/kanban.db'; board.parent.mkdir(parents=True)
    state_schema = schema('/home/hermes/.hermes/profiles/builder/state.db', ['sessions', 'messages', 'session_model_usage'])
    board_schema = schema('/home/hermes/.hermes/kanban/boards/self-improvement/kanban.db', ['tasks', 'task_runs'])
    now = time.time()
    with sqlite3.connect(state) as db:
        for sql in state_schema: db.execute(sql)
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at,model,title,cwd,tool_call_count,api_call_count) VALUES ('s','kanban',?,?,?,'claude-opus-5-5[1m]','Fix','/work',4,3)", (now-90,now-30,now-30))
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at,model) VALUES ('m','cli',?,?,?,'claude-opus-5-5[1m]')", (now-80,now-10,now-10))
        db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,cost_status,input_tokens,estimated_cost_usd) VALUES ('s','claude-opus-5-5[1m]','claude-subscription-directsdk-experimental','included',1000000,999999)")
        db.executemany('INSERT INTO messages(session_id,role,content,timestamp) VALUES (?,?,?,?)', [('m','user','build',now-75),('m','assistant','done',now-70),('m','user','non, wrong',now-60),('m','assistant','fixed',now-50)])
    with sqlite3.connect(board) as db:
        for sql in board_schema: db.execute(sql)
        db.execute("INSERT INTO tasks(id,title,status,created_at,workspace_path) VALUES ('t','Fix','blocked',?,'/work')", (int(now-120),))
        db.execute("INSERT INTO task_runs(task_id,profile,status,started_at,ended_at,outcome) VALUES ('t','builder','blocked',?,?,'blocked')", (int(now-100),int(now-20)))
        db.execute("INSERT INTO task_runs(task_id,profile,status,started_at,ended_at,outcome) VALUES ('t','builder','rate_limited',?,?,'rate_limited')", (int(now-110),int(now-105)))
        db.execute("INSERT INTO task_runs(task_id,profile,status,started_at,ended_at,outcome) VALUES ('t','builder','crashed',?,?,'crashed')", (int(now-118),int(now-112)))
    a = summary.calculate(7, tmp_path)
    kanban = [u for u in a['units'] if u['kind']=='kanban']
    assert len(kanban) == 2, 'a quota-wall run is not a unit of work'
    assert sorted(u['outcome'] for u in kanban) == ['autre', 'autre']
    assert a['models'][0]['billing'] == 'inclus'
    assert 0 < a['models'][0]['api_cost_usd'] < 999999
    run = next(u for u in kanban if u['session_id']=='s')
    assert run['session_id']=='s' and run['outcome']=='autre'
    assert any(u['kind']=='main' and u['outcome']=='echec' for u in a['units'])
    assert a['waiting']['blocked_cards']==1
    assert a['waiting']['median_response_s'] is None
    monkeypatch.setattr(summary, 'extract_turns', lambda *args: (_ for _ in ()).throw(AssertionError('cache miss')))
    b = summary.calculate(7, tmp_path)
    assert not any('Messages' in err for err in b['errors'])
    assert any(u['kind']=='main' for u in b['units'])


def test_unavailable_price_table_is_reported_and_never_replaces_a_priced_summary(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    state = tmp_path / 'state.db'
    with sqlite3.connect(state) as db:
        for sql in schema('/home/hermes/.hermes/profiles/builder/state.db', ['sessions', 'session_model_usage']): db.execute(sql)
        db.execute("INSERT INTO sessions(id,source,started_at,last_activity_at,model) VALUES ('s','cli',?,?,'claude-opus-5-5')", (time.time()-60, time.time()-30))
        db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens) VALUES ('s','claude-opus-5-5','claude-subscription-directsdk-experimental',1000000)")
    monkeypatch.setattr(summary.hm_core, '_PRICES', {})
    monkeypatch.setattr(summary.hm_core, '_pricing_table', lambda: (_ for _ in ()).throw(ImportError('hermes_yaml')))
    broken = summary.calculate(7, tmp_path)
    assert summary.PRICING_ERROR in broken['errors'] and broken['overview']['api_cost_usd']['value'] is None
    assert broken['projects'][0]['api_cost_usd'] is None
    assert broken['projects'][0]['name'] == 'Sans dossier'
    assert broken['projects'][0]['hermes_project'] is False
    assert broken['projects'][0]['previous_api_cost_usd'] == 0
    priced = {**broken, 'errors': [], 'overview': {**broken['overview'], 'api_cost_usd': {'value': 4.0, 'previous': None, 'included_share': 1.0}}}
    with summary.cache(tmp_path) as c: c.execute('INSERT OR REPLACE INTO summaries VALUES(?,?,?)', (7, 0, summary.json.dumps(priced)))
    summary.get_cached(7)
    for _ in range(100):
        if not summary.WORKING: break
        time.sleep(0.05)
    assert summary.get_cached(7)['overview']['api_cost_usd']['value'] == 4.0


def test_chart_series_fold_small_models_and_context_variants():
    points = {0: {'claude-opus-5-5[1m]': 50, 'claude-opus-5-5': 10, 'a': 9, 'b': 8, 'c': 7, 'd': 1}}
    models, folded = summary.fold_series(points, keep=4)
    assert models == ['claude-opus-5-5', 'a', 'b', 'c', 'Autres']
    assert folded == [{'t': 0, 'by_model': {'claude-opus-5-5': 60, 'a': 9, 'b': 8, 'c': 7, 'Autres': 1}}]


def test_levels_sorted_and_partial_sums_stay_measured():
    unit = lambda level, model, tokens, cost, outcome='ok': {'level': level, 'model': model, 'tokens': tokens, 'api_cost_usd': cost, 'outcome': outcome}
    levels = summary.build_levels([
        unit('complexe', 'claude-opus-5-5', 900, 9.0),
        unit('simple', 'claude-opus-5-5', None, 1.0),
        unit('simple', 'claude-opus-5-5', 50, 2.0, 'echec'),
        unit('simple', 'claude-haiku-5-5', 10, 5.0),
    ], 17.0)
    assert [(r['level'], r['model']) for r in levels['matrix']] == [('simple', 'claude-haiku-5-5'), ('simple', 'claude-opus-5-5'), ('complexe', 'claude-opus-5-5')]
    opus_simple = levels['matrix'][1]
    assert opus_simple['tokens'] == 50 and opus_simple['api_cost_usd'] == 3.0 and opus_simple['failure_rate'] == 0.5
    assert levels['flags'] == [{'model': 'claude-opus-5-5', 'level': 'simple', 'units': 2, 'api_cost_usd': 3.0, 'share_of_spend': 3.0 / 17.0}]


def test_readonly_connection_rejects_writes(tmp_path):
    path = tmp_path/'state.db'
    with sqlite3.connect(path) as db: db.execute('create table t(x)')
    with summary.ro(path) as db:
        try:
            db.execute('insert into t values(1)')
            assert False, 'write unexpectedly succeeded'
        except sqlite3.OperationalError as exc:
            assert 'readonly' in str(exc).lower()