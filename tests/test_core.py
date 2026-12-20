import sqlite3

from dashboard.hm_core import complexity, classify_message, extract_turns, price_usage, link_kanban_session


def test_kanban_link_requires_profile_title_workspace_and_run_window():
    run = {'profile': 'builder', 'title': 'Fix', 'cwd': '/repo', 'started_at': 100, 'ended_at': 200}
    sessions = [
        {'id': 'other', 'profile': 'builder', 'source': 'kanban', 'title': 'Fix', 'cwd': '/repo', 'started_at': 90},
        {'id': 'match', 'profile': 'builder', 'source': 'kanban', 'title': 'Fix', 'cwd': '/repo', 'started_at': 110},
        {'id': 'wrong', 'profile': 'other', 'source': 'kanban', 'title': 'Fix', 'cwd': '/repo', 'started_at': 115},
    ]
    assert link_kanban_session(run, sessions)['id'] == 'match'
    sessions.append({**sessions[1], 'id': 'ambiguous'})
    assert link_kanban_session(run, sessions) is None



def test_turns_use_session_index_and_next_message_correction(tmp_path):
    real = sqlite3.connect('file:/home/hermes/.hermes/profiles/builder/state.db?mode=ro', uri=True)
    sql = real.execute("SELECT sql FROM sqlite_master WHERE name='messages'").fetchone()[0]
    path = tmp_path / 'state.db'
    with sqlite3.connect(path) as db:
        db.execute(sql)
        db.executemany('INSERT INTO messages(session_id,role,content,timestamp) VALUES(?,?,?,?)', [
            ('a','user','build it',100), ('a','assistant','working',110), ('a','tool','ok',120),
            ('a','user',"non, ce n'est pas ça",130), ('a','assistant','done',150),
            ('b','tool','unrelated',111),
        ])
    turns = extract_turns(path, 'a')
    assert len(turns) == 2
    assert turns[0]['failed'] is True
    assert turns[0]['tool_calls'] == 1 and turns[0]['model_calls'] == 1
    assert turns[0]['duration'] == 20
    assert classify_message('au lieu de ça') == 'correction'
    assert classify_message('OK merci') == 'continue'


def test_subscription_cost_is_recomputed_at_api_rate():
    result = price_usage('claude-opus-5-5[1m]', 'claude-subscription-directsdk-experimental', {'input_tokens': 1000000, 'output_tokens': 0, 'cache_read_tokens': 0, 'cache_write_tokens': 0})
    assert result['billing'] == 'inclus'
    assert result['api_equivalent_usd'] is not None and result['api_equivalent_usd'] > 0



def test_missing_price_table_leaves_cost_unmeasured(monkeypatch):
    import builtins
    from dashboard import hm_core
    real_import = builtins.__import__
    def no_pricing(name, *args, **kwargs):
        if name == 'agent.usage_pricing':
            raise ImportError(name)
        return real_import(name, *args, **kwargs)
    monkeypatch.setattr(hm_core, '_PRICES', {})
    monkeypatch.setattr(builtins, '__import__', no_pricing)
    result = price_usage('claude-opus-5-5', 'anthropic', {'input_tokens': 10, 'output_tokens': 0, 'cache_read_tokens': 0, 'cache_write_tokens': 0})
    assert result['api_equivalent_usd'] is None


def test_complexity_boundaries_and_threshold_overrides():
    assert complexity(14, 4.99, 19) == 'simple'
    assert complexity(15, 5, 20) == 'moyenne'
    assert complexity(60, 20, 80) == 'complexe'
    assert complexity(15, 5, 20, {'tools_low': 100, 'minutes_low': 100, 'calls_low': 100}) == 'simple'
