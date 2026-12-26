import json
import sqlite3
import time
import types
from contextlib import closing

import pytest

from dashboard import hm_core, hm_summary as summary
from dashboard.hm_events import EventRecorder

SUB = 'claude-subscription-directsdk-experimental'


def run_sql(path, *statements):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db, db:
        for sql in statements:
            db.execute(sql)


def insert(database, table, /, **row):
    with closing(sqlite3.connect(database)) as db, db:
        db.execute(f"INSERT INTO {table}({','.join(row)}) VALUES ({','.join('?' * len(row))})", list(row.values()))


def make_state(path):
    run_sql(path,
            'CREATE TABLE sessions (id TEXT PRIMARY KEY, source TEXT, parent_session_id TEXT, started_at REAL, ended_at REAL, last_activity_at REAL,'
            ' title TEXT, model TEXT, cwd TEXT, git_repo_root TEXT, project_id TEXT, profile_name TEXT, tool_call_count INTEGER, api_call_count INTEGER, system_prompt TEXT)',
            'CREATE TABLE messages (id INTEGER PRIMARY KEY, session_id TEXT, role TEXT, content TEXT, timestamp REAL)',
            'CREATE TABLE session_model_usage (session_id TEXT, model TEXT, billing_provider TEXT, billing_base_url TEXT, cost_status TEXT, api_call_count INTEGER,'
            ' input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER)')
    return path


def make_board(path):
    run_sql(path,
            'CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT, workspace_path TEXT, workspace_kind TEXT, project_id TEXT)',
            'CREATE TABLE task_runs (id INTEGER PRIMARY KEY, task_id TEXT, profile TEXT, status TEXT, outcome TEXT, started_at REAL, ended_at REAL)')
    return path


def add_session(state, sid, started, messages=(), usage=None, **fields):
    insert(state, 'sessions', **{'id': sid, 'source': 'cli', 'started_at': started, **fields})
    for role, at, *content in messages:
        insert(state, 'messages', session_id=sid, role=role, timestamp=at, content=content[0] if content else 'x')
    if usage is not None:
        insert(state, 'session_model_usage', **{'session_id': sid, 'model': 'claude-test', 'billing_provider': SUB, **usage})


def tasks(result):
    return [dict(zip(result['task_columns'], row)) for row in result['tasks']]


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    """A private root and cache, and a price table of 1 $ per million tokens ('unpriced*' models have none)."""
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    monkeypatch.delenv('HERMES_TIMEZONE', raising=False)
    rates = types.SimpleNamespace(**{k + '_cost_per_million': 1 for k in summary.BUCKETS})
    monkeypatch.setattr(hm_core, '_PRICES', {})
    monkeypatch.setattr(hm_core, '_pricing_table', lambda: lambda model, provider=None, base_url=None: None if model.startswith('unpriced') else rates)
    monkeypatch.setattr(summary, 'READ_RETRY_S', 0)


@pytest.mark.parametrize('days', [1, 7, 30, 90])
def test_blank_root_gives_an_empty_payload(tmp_path, days):
    result = summary.calculate(days, tmp_path / 'nothing')
    assert result['errors'] == [] and result['failure'] is None and result['warming'] is False
    assert result['models'] == result['projects'] == result['tasks'] == []
    assert result['calls'] == {'since': None, 'bucket_s': 300, 'models': [], 'points': []}
    assert result['overview'] == {'tokens': dict.fromkeys(['total', 'input', 'output', 'cache_read', 'cache_write']), 'cost_usd': None, 'tasks': 0}
    assert result['levels_total'] == {'simple': 0, 'medium': 0, 'hard': 0}
    assert not (tmp_path / 'nothing').exists()


def test_contract_keys_of_computed_and_cold_payloads(tmp_path):
    expected = {'contract', 'generated_at', 'warming', 'failure', 'errors', 'timezone', 'period', 'thresholds', 'overview', 'models',
                'levels_total', 'projects', 'task_columns', 'tasks', 'calls'}
    cold = summary.empty(7, tmp_path)
    assert set(cold) == set(summary.calculate(7, tmp_path)) == expected
    assert cold['contract'] == '1' and cold['warming'] is True and cold['overview']['tasks'] is None
    assert cold['thresholds'] == {'tools': [15, 60], 'minutes': [5, 20], 'calls': [20, 80]}
    assert cold['task_columns'] == ['kind', 'profile', 'title', 'model', 'level', 'started_at', 'ended_at', 'running', 'active_s', 'tokens',
                                    'cost_usd', 'project', 'board', 'card_id', 'session_id', 'tool_calls', 'api_calls']


def test_state_only_root_chat_turns_subagents_and_cron(tmp_path):
    now = time.time()
    state = make_state(tmp_path / 'state.db')
    add_session(state, 'chat', now - 3000, title='Talk', model='claude-test[1m]', ended_at=now - 100, last_activity_at=now - 100,
                usage={'model': 'claude-test[1m]', 'input_tokens': 3_000_000, 'api_call_count': 3},
                messages=[('user', now - 2900), ('assistant', now - 2890), ('tool', now - 2880),
                          ('user', now - 2000), ('assistant', now - 1990), ('assistant', now - 1000)])
    add_session(state, 'sub', now - 900, source='subagent', title='Subagent: CONTEXT: x', model='claude-test', parent_session_id='chat',
                usage={'input_tokens': 10}, tool_call_count=70, api_call_count=90,
                messages=[('user', now - 900, 'CONTEXT: y\nTASK: Paint the shed. Now.'), ('assistant', now - 840)], last_activity_at=now - 840)
    add_session(state, 'job', now - 400, source='cron', usage={'input_tokens': 5}, messages=[('user', now - 399), ('assistant', now - 398)])
    result = summary.calculate(1, tmp_path)
    assert result['errors'] == []
    assert result['overview'] == {'tokens': {'total': 3_000_015, 'input': 3_000_015, 'output': 0, 'cache_read': 0, 'cache_write': 0},
                                  'cost_usd': pytest.approx(3.000015), 'tasks': 3}
    assert result['models'] == [{'model': 'claude-test', 'provider': SUB, 'billing': 'included', 'sessions': 3, 'calls': 3,
                                 'tokens': {'input': 3_000_015, 'output': 0, 'cache_read': 0, 'cache_write': 0, 'total': 3_000_015},
                                 'cost_usd': pytest.approx(3.000015), 'pricing_known': True}]
    first, second, sub = tasks(result)
    assert (first['kind'], first['title'], first['profile'], first['running']) == ('chat', 'Talk', 'default', False)
    assert (first['tokens'], first['cost_usd'], first['api_calls'], first['tool_calls']) == (1_000_000, 1.0, 1, 1)
    assert first['ended_at'] == round(now - 2880) and first['active_s'] == 20
    assert second['tokens'] == 2_000_000 and second['active_s'] == 10, 'a gap over 10 minutes is not active time'
    assert (sub['kind'], sub['title'], sub['level']) == ('subagent', 'Paint the shed.', 'medium')
    assert sub['ended_at'] == round(now - 840) and sub['active_s'] == 60 and sub['running'] is False
    assert result['levels_total'] == {'simple': 2, 'medium': 1, 'hard': 0}


def test_only_the_last_turn_of_a_recent_open_session_is_running(tmp_path):
    now = time.time()
    state = make_state(tmp_path / 'state.db')
    add_session(state, 'open', now - 2000, last_activity_at=now - 20,
                messages=[('user', now - 1900), ('assistant', now - 1890), ('user', now - 30), ('assistant', now - 20)])
    add_session(state, 'idle', now - 5000, last_activity_at=now - 4000, messages=[('user', now - 4900), ('assistant', now - 4890)])
    idle, done, live = tasks(summary.calculate(1, tmp_path))
    assert idle['running'] is False and done['running'] is False
    assert live['running'] is True and live['ended_at'] is None
    assert live['tokens'] is None and live['cost_usd'] is None, 'no usage row is unmeasured, not zero'


def test_default_board_and_other_boards_give_card_tasks(tmp_path):
    now = time.time()
    state = make_state(tmp_path / 'profiles/builder/state.db')
    add_session(state, 's', now - 90, source='kanban', title='Fix', cwd='/work/site', model='claude-test', ended_at=now - 30,
                usage={'input_tokens': 1_000_000}, tool_call_count=4, api_call_count=3)
    default = make_board(tmp_path / 'kanban.db')
    insert(default, 'tasks', id='t', title='Fix', workspace_path='/work/site')
    for status, start, end in [('completed', now - 100, now - 20), ('rate_limited', now - 300, now - 290),
                               ('reclaimed', now - 280, now - 270), ('crashed', now - 250, now - 200)]:
        insert(default, 'task_runs', task_id='t', profile='builder', status=status, outcome=status, started_at=start, ended_at=end)
    # Closed by hand: a run of no duration that no agent worked on.
    insert(default, 'task_runs', task_id='t', profile='builder', status='completed', outcome='completed', started_at=now - 150, ended_at=now - 150)
    other = make_board(tmp_path / 'kanban/boards/side/kanban.db')
    insert(other, 'tasks', id='u', title='Still going', workspace_path='/work/other')
    insert(other, 'task_runs', task_id='u', profile='builder', status='running', started_at=now - 50)
    hidden = make_board(tmp_path / 'kanban/boards/_old/kanban.db')
    insert(hidden, 'tasks', id='z', title='Archived board')
    insert(hidden, 'task_runs', task_id='z', profile='builder', status='done', started_at=now - 40, ended_at=now - 39)
    result = summary.calculate(7, tmp_path)
    crashed, linked, running = tasks(result)
    assert result['errors'] == [] and {t['kind'] for t in (crashed, linked, running)} == {'card'}
    assert (linked['board'], linked['card_id'], linked['session_id'], linked['profile']) == ('default', 't', 's', 'builder')
    assert (linked['tokens'], linked['cost_usd'], linked['active_s'], linked['model']) == (1_000_000, 1.0, 80, 'claude-test')
    assert linked['level'] == 'simple' and linked['project'] == 'site' and linked['running'] is False
    assert crashed['session_id'] is None and crashed['tokens'] is None and crashed['level'] is None
    assert (running['board'], running['running'], running['ended_at'], running['project']) == ('side', True, None, 'other')


def test_link_candidates_are_indexed_without_losing_matches(tmp_path, monkeypatch):
    now = time.time()
    state = make_state(tmp_path / 'profiles/builder/state.db')
    other = make_state(tmp_path / 'profiles/other/state.db')
    for sid, cwd, title in [('cwd', '/a', 'other'), ('title', '/b', 'Title'), ('both', '/c', 'Both'),
                            ('amb1', '/d', 'x'), ('amb2', '/e', 'Ambiguous'), ('irrelevant', '/z', 'z')]:
        add_session(state, sid, now - 50, source='kanban', cwd=cwd, title=title)
    add_session(other, 'foreign', now - 50, source='kanban', cwd='/a', title='Cwd')
    board = make_board(tmp_path / 'kanban.db')
    for ident, cwd, title in [('a', '/a', 'Cwd'), ('b', '/none', 'Title'), ('c', '/c', 'Both'), ('d', '/d', 'Ambiguous')]:
        insert(board, 'tasks', id=ident, title=title, workspace_path=cwd)
        insert(board, 'task_runs', task_id=ident, profile='builder', status='done', started_at=now - 100, ended_at=now - 10)
    seen = []
    original = hm_core.link_kanban_session
    def link(run, candidates):
        seen.append((run['title'], [s['id'] for s in candidates]))
        return original(run, candidates)
    monkeypatch.setattr(hm_core, 'link_kanban_session', link)
    rows = {r['card_id']: r['session_id'] for r in tasks(summary.calculate(7, tmp_path))}
    assert rows == {'a': 'cwd', 'b': 'title', 'c': 'both', 'd': None}
    assert dict(seen) == {'Cwd': ['cwd'], 'Title': ['title'], 'Both': ['both'], 'Ambiguous': ['amb1', 'amb2']}


def test_timezone_precedence_and_invalid_fallback(tmp_path, monkeypatch):
    monkeypatch.setenv('TZ', 'America/New_York')
    (tmp_path / 'config.yaml').write_text('timezone: Europe/London\n')
    assert summary.zone(tmp_path).key == 'Europe/London'
    assert summary.calculate(1, tmp_path)['timezone'] == 'Europe/London'
    monkeypatch.setenv('HERMES_TIMEZONE', 'Asia/Tokyo')
    assert summary.zone(tmp_path).key == 'Asia/Tokyo'
    monkeypatch.setenv('HERMES_TIMEZONE', 'Invalid/Timezone')
    assert summary.zone(tmp_path).key == 'Europe/London'
    (tmp_path / 'config.yaml').write_text('timezone: Invalid/Timezone\n')
    assert summary.zone(tmp_path).key == 'America/New_York'


def test_threshold_settings(tmp_path):
    (tmp_path / 'config.yaml').write_text('plugins:\n  entries:\n    hermes-metrics:\n      settings:\n        tools_medium: 1\n        calls_high: nope\n')
    assert summary.thresholds(tmp_path) == {'tools': [1, 60], 'minutes': [5, 20], 'calls': [20, 80]}


def test_calls_curve_and_user_tables_of_events_db_left_untouched(tmp_path):
    events = tmp_path / 'plugin-data/hermes-metrics/events.db'
    run_sql(events, 'CREATE TABLE approvals (payload BLOB)', 'CREATE TABLE waits (payload BLOB)',
            "INSERT INTO approvals VALUES (x'0001')", "INSERT INTO waits VALUES (x'0002')")

    def user_data():
        with closing(sqlite3.connect(events)) as db:
            return (db.execute('SELECT * FROM approvals').fetchall(), db.execute('SELECT * FROM waits').fetchall(),
                    db.execute("SELECT name,sql FROM sqlite_master WHERE name IN ('approvals','waits') ORDER BY name").fetchall())

    before = user_data()
    assert summary.calculate(1, tmp_path)['calls']['since'] is None, 'no calls table yet is not an error'
    slot = (int(time.time()) // 300 - 3) * 300
    recorder = EventRecorder(tmp_path)
    for model, at, count in [('big[1m]', slot + 1, 100), ('small', slot + 2, 5), ('big', slot + 301, 7), ('old', slot - 90 * 86400, 1)]:
        recorder.api_call(model=model, profile='default', ended_at=at, usage={'input_tokens': count, 'output_tokens': 1})
    recorder.flush()
    recorder.close()
    result = summary.calculate(1, tmp_path)
    assert result['errors'] == []
    assert result['calls'] == {'since': slot - 90 * 86400, 'bucket_s': 300, 'models': ['big', 'small'],
                               'points': [[slot, [101, 6]], [slot + 300, [8, None]]]}
    assert user_data() == before


def test_unpriced_models_do_not_blank_totals(tmp_path):
    now = time.time()
    state = make_state(tmp_path / 'state.db')
    add_session(state, 'a', now - 60, usage={'input_tokens': 2_000_000})
    add_session(state, 'b', now - 50, usage={'model': 'unpriced-model', 'billing_provider': 'custom', 'input_tokens': 9})
    result = summary.calculate(7, tmp_path)
    assert result['overview']['cost_usd'] == 2.0 and result['overview']['tokens']['total'] == 2_000_009
    unpriced = next(m for m in result['models'] if m['model'] == 'unpriced-model')
    assert unpriced['cost_usd'] is None and unpriced['pricing_known'] is False and unpriced['billing'] == 'billed'
    assert result['errors'] == []


def test_unreadable_session_is_one_task_and_keeps_its_tokens(tmp_path, caplog):
    now = time.time()
    state = make_state(tmp_path / 'state.db')
    add_session(state, 'good', now - 500, usage={'input_tokens': 100}, messages=[('user', now - 499), ('assistant', now - 498)])
    add_session(state, 'bad', now - 400, title='Broken', usage={'input_tokens': 1_000_000}, tool_call_count=70, api_call_count=90,
                messages=[('user', now - 399), ('assistant', now - 398)])
    run_sql(state, "UPDATE messages SET role=CAST(x'ff' AS TEXT) WHERE session_id='bad'")
    result = summary.calculate(7, tmp_path)
    assert result['errors'] == ['Messages of 1 session(s) could not be read: each is shown as one task. Their tokens and costs are counted.']
    assert result['overview']['tokens']['total'] == 1_000_100
    broken = [t for t in tasks(result) if t['session_id'] == 'bad']
    assert len(broken) == 1
    assert (broken[0]['kind'], broken[0]['tokens'], broken[0]['cost_usd'], broken[0]['active_s'], broken[0]['level']) == ('chat', 1_000_000, 1.0, None, 'medium')
    assert any('bad' in r.getMessage() and r.exc_info for r in caplog.records)


def test_unreadable_databases_are_reported(tmp_path):
    (tmp_path / 'state.db').write_text('not a database' * 100)
    (tmp_path / 'kanban.db').write_text('not a database' * 100)
    events = tmp_path / 'plugin-data/hermes-metrics/events.db'
    events.parent.mkdir(parents=True)
    events.write_text('not a database' * 100)
    result = summary.calculate(7, tmp_path)
    assert result['errors'] == ['Unreadable session database: ' + str(tmp_path / 'state.db'),
                                'Unreadable Kanban database: ' + str(tmp_path / 'kanban.db'), 'Recorded calls unavailable']
    assert result['overview']['tokens']['total'] is None


def test_old_session_schema_without_optional_columns(tmp_path):
    now = time.time()
    state = tmp_path / 'state.db'
    run_sql(state, 'CREATE TABLE sessions (id TEXT, started_at REAL, source TEXT)',
            'CREATE TABLE messages (id INTEGER PRIMARY KEY, session_id TEXT, role TEXT, content TEXT, timestamp REAL)',
            'CREATE TABLE session_model_usage (session_id TEXT, model TEXT, input_tokens INTEGER)')
    insert(state, 'sessions', id='a', started_at=now - 60, source='cli')
    insert(state, 'messages', session_id='a', role='user', timestamp=now - 50)
    insert(state, 'session_model_usage', session_id='a', model='claude-test', input_tokens=4)
    result = summary.calculate(7, tmp_path)
    assert result['errors'] == [] and tasks(result)[0]['tokens'] is None and tasks(result)[0]['project'] == 'No folder'
    assert result['overview']['tokens']['total'] == 4 and result['models'][0]['billing'] == 'unknown'


def test_turns_are_cached_until_the_session_moves(tmp_path, monkeypatch):
    now = time.time()
    state = make_state(tmp_path / 'state.db')
    add_session(state, 'a', now - 60, last_activity_at=now - 40, messages=[('user', now - 59), ('assistant', now - 58)])
    add_session(state, 'sub', now - 55, source='subagent', last_activity_at=now - 40, ended_at=now - 40, messages=[('user', now - 54, 'Count the chairs.')])
    run_sql(tmp_path / 'cache/cache.db', 'CREATE TABLE turns (x)', 'CREATE TABLE turns_v2 (x)', 'CREATE TABLE kpis (x)', 'CREATE TABLE activities (x)')
    first = summary.calculate(7, tmp_path)
    with summary.ro(summary.cache_path(tmp_path)) as db:
        assert {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")} == {'turns_v3', 'summaries', 'insights'}
    real = summary.read_session
    monkeypatch.setattr(summary, 'read_session', lambda *a: pytest.fail('cache miss'))
    assert summary.calculate(7, tmp_path)['tasks'] == first['tasks']
    seen = []
    monkeypatch.setattr(summary, 'read_session', lambda db, s: seen.append(s['id']) or real(db, s))
    run_sql(state, f"UPDATE sessions SET last_activity_at={now - 10} WHERE id='a'")
    summary.calculate(7, tmp_path)
    assert seen == ['a']


def test_one_partial_result_never_replaces_a_complete_one_but_a_lasting_error_is_shown(tmp_path, monkeypatch):
    now = time.time()
    add_session(make_state(tmp_path / 'state.db'), 'a', now - 60, usage={'input_tokens': 4_000_000})
    complete = summary.calculate(7, tmp_path)
    summary.store_summary(7, tmp_path, complete)
    monkeypatch.setattr(hm_core, '_PRICES', {})
    monkeypatch.setattr(hm_core, '_pricing_table', lambda: (_ for _ in ()).throw(ImportError('hermes_yaml')))
    broken = summary.calculate(7, tmp_path)
    assert broken['errors'] == [summary.PRICING_ERROR] and broken['overview']['cost_usd'] is None
    assert broken['projects'][0]['cost_usd'] is None and broken['projects'][0]['name'] == 'No folder'
    summary.store_summary(7, tmp_path, broken)
    kept, fresh = summary.stored_summary(7, tmp_path)
    assert kept['overview']['cost_usd'] == 4.0 and 'held' not in kept
    assert fresh, 'otherwise every request starts the calculation again'
    summary.store_summary(7, tmp_path, broken)
    assert summary.stored_summary(7, tmp_path)[0]['errors'] == [summary.PRICING_ERROR]
    summary.store_summary(7, tmp_path, complete)
    summary.store_summary(7, tmp_path, broken)
    assert summary.stored_summary(7, tmp_path)[0]['overview']['cost_usd'] == 4.0, 'the next passing error is dropped again'
    summary.store_summary(30, tmp_path, broken)
    assert summary.stored_summary(30, tmp_path)[0]['errors'] == [summary.PRICING_ERROR], 'better than nothing'


def test_stored_summary_freshness_and_contract(tmp_path):
    assert summary.stored_summary(7, tmp_path) == (None, False)
    with closing(summary.cache(tmp_path)) as db:
        db.execute('INSERT INTO summaries VALUES (7, ?, ?)', (time.time(), json.dumps({'contract': '0.7.0'})))
        assert summary.stored_summary(7, tmp_path) == (None, False)
        db.execute('UPDATE summaries SET data=?', (json.dumps({'contract': '1'}),))
        assert summary.stored_summary(7, tmp_path) == ({'contract': '1'}, True)
        db.execute('UPDATE summaries SET ts=?', (time.time() - 200,))
    assert summary.stored_summary(7, tmp_path) == ({'contract': '1'}, False)


def test_readonly_connection_rejects_writes(tmp_path):
    path = tmp_path / 'state.db'
    run_sql(path, 'create table t(x)')
    with summary.ro(path) as db:
        with pytest.raises(sqlite3.OperationalError, match='readonly'):
            db.execute('insert into t values(1)')
    with pytest.raises(sqlite3.ProgrammingError):
        db.execute('select 1')


def test_the_period_starts_on_a_local_hour_so_that_both_payloads_add_up():
    import datetime as dt
    from zoneinfo import ZoneInfo
    for name in ('UTC', 'Europe/Paris', 'Asia/Kolkata'):
        now = 1797910484.46
        start = summary.period_start(30, now, ZoneInfo(name))
        assert 0 <= now - 30 * 86400 - start < 3600
        local = dt.datetime.fromtimestamp(start, ZoneInfo(name))
        assert (local.minute, local.second) == (0, 0), name
