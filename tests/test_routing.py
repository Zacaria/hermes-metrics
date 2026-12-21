import sqlite3
import time

from test_summary import schema


def test_empty_and_release_ignored(tmp_path):
    from dashboard import hm_routing
    board = tmp_path / 'kanban/boards/fiction/kanban.db'
    board.parent.mkdir(parents=True)
    now = time.time()
    with sqlite3.connect(board) as db:
        for sql in schema('/home/hermes/.hermes/kanban/boards/self-improvement/kanban.db', ['tasks', 'task_runs', 'task_events']):
            db.execute(sql)
        db.execute("INSERT INTO tasks(id,title,status,created_at) VALUES ('t','Fiction','done',?)", (now-5,))
        cur = db.execute("INSERT INTO task_runs(task_id,profile,status,started_at) VALUES ('t','default','completed',?)", (now-4,))
        db.execute("INSERT INTO task_events(task_id,run_id,kind,payload,created_at) VALUES ('t',?,'model_routed','{\"decider\":\"release\"}',?)", (cur.lastrowid,now-3))
    result = hm_routing.calculate(7, tmp_path)
    assert result['runs'] == 0
    assert result['since'] is None
    assert result['saving']['actual_usd'] is None
    assert result['warming'] is False


def test_routed_outcomes_savings_rescue_and_health(tmp_path, monkeypatch):
    import json
    import pytest
    from dashboard import hm_routing as routing, hm_summary
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    monkeypatch.setattr(hm_summary, 'price_usage', lambda m, p, u: {'api_equivalent_usd': {'opus': 5.0, 'haiku': 1.0, 'sonnet': 3.0}.get(routing.family(m)), 'billing': 'facture'})
    (tmp_path / 'config.yaml').write_text('model:\n  default: opus\n')
    now = time.time()
    state = tmp_path / 'state.db'
    with sqlite3.connect(state) as db:
        for sql in schema('/home/hermes/.hermes/profiles/builder/state.db', ['sessions', 'session_model_usage']): db.execute(sql)
        for i, model in enumerate(('haiku', 'opus', 'sonnet', 'omr/economy', 'opus')):
            ts = now - 1000 + i*100
            db.execute('INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at,model,cwd,tool_call_count,api_call_count) VALUES (?,\'kanban\',?,?,?,?,?,0,0)', (f's{i}',ts+1,ts+20,ts+20,model,f'/fiction/{i}'))
            db.execute('INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens) VALUES (?,?,\'fiction\',100)', (f's{i}',model))
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at,model,cwd,tool_call_count,api_call_count) VALUES ('before','kanban',?,?,?,'haiku','/fiction/before',0,0)", (now-2*86400+1,now-2*86400+20,now-2*86400+20))
        db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens) VALUES ('before','haiku','fiction',100)")
    board = tmp_path / 'kanban/boards/fiction/kanban.db'; board.parent.mkdir(parents=True)
    with sqlite3.connect(board) as db:
        for sql in schema('/home/hermes/.hermes/kanban/boards/self-improvement/kanban.db', ['tasks', 'task_runs', 'task_events']): db.execute(sql)
        db.execute("INSERT INTO tasks(id,title,status,created_at,workspace_path) VALUES ('prior','Prior','done',?,'/fiction/before')", (now-2*86400,))
        db.execute("INSERT INTO task_runs(task_id,profile,status,outcome,started_at,ended_at) VALUES ('prior','default','completed','completed',?,?)", (now-2*86400,now-2*86400+30))
        for i, (model, status, decider, reason) in enumerate((('haiku','timed_out','jev','haiku p=0.62'),('opus','completed','jev','opus p=0.7'),('sonnet','blocked','none','fallback sonnet: imajev: OSError transport_failed; jev: haiku p=0.49 below 0.5'),('omr/economy','completed','jev','sonnet p=0.8'),('opus','completed','none','profile model kept (sensitive card): jev: Timeout'))):
            task = 'a' if i < 2 else f't{i}'; ts = now - 1000 + i*100
            db.execute('INSERT OR IGNORE INTO tasks(id,title,status,created_at,workspace_path) VALUES (?, ?,\'done\',?,?)', (task,task,ts,f'/fiction/{i}'))
            cur = db.execute('INSERT INTO task_runs(task_id,profile,status,outcome,started_at,ended_at) VALUES (?,\'default\',?,?,?,?)', (task,status,status,ts,ts+30))
            ev = {'model':model,'decider':decider,'reason':reason}
            db.execute('INSERT INTO task_events(task_id,run_id,kind,payload,created_at) VALUES (?,?,\'model_routed\',?,?)', (task,cur.lastrowid,json.dumps(ev),ts))
            if i == 2: db.execute('INSERT INTO task_events(task_id,run_id,kind,payload,created_at) VALUES (?,?,\'blocked\',?,?)', (task,cur.lastrowid,json.dumps({'kind':'needs_input','reason':'attend'}),ts+2))
        expected = db.execute("SELECT count(DISTINCT run_id) FROM task_events WHERE kind='model_routed'").fetchone()[0]
    result = routing.calculate(7, tmp_path)
    assert result['runs'] == expected == 5
    assert result['issues'] == {'reussi': 3, 'echec': 1, 'environnement': 0, 'attente': 1, 'autre': 0, 'en_cours': 0}
    assert result['health']['undecided'] == {'runs': 2, 'kept': 1, 'fallback': 1}
    assert {(x['decider'],x['cause']) for x in result['health']['errors']} == {('imajev','transport'),('jev','confiance'),('jev','delai')}
    assert result['saving']['runs_unpriced'] >= 1
    haiku = next(m for m in result['models'] if m['model'] == 'haiku')
    assert haiku['first_pass'] == {'ok': 0, 'judged': 1}
    assert haiku['rescued'] == 1 and haiku['rescued_ok'] == 1
    assert result['saving']['net_usd'] == pytest.approx(result['saving']['saving_usd'] - 5.0)
    comparable = hm_summary.calculate(7, tmp_path)
    unit = next(u for u in comparable['units'] if u.get('session_id') == 's0')
    assert haiku['cost_usd'] == unit['api_cost_usd']
    base = routing.calculate_base(7, tmp_path)
    names = {row['project'] for row in base['rows'] if row['event']}
    pieces = [routing.summarise(base, name) for name in names]
    total = routing.summarise(base)
    assert sum(p['runs'] for p in pieces) == total['runs']
    assert sum(p['saving']['actual_usd'] or 0 for p in pieces) == pytest.approx(total['saving']['actual_usd'])
    assert [row['level'] for row in total['comparison']['levels']] == ['simple', 'moyenne', 'complexe']
    simple = total['comparison']['levels'][0]
    assert simple['before'] == {'runs': 1, 'first_pass': {'ok': 1, 'judged': 1}, 'cost_usd': 1.0}
    assert simple['after']['runs'] == 4
    assert next(m for m in total['models'] if m['model'] == 'opus')['saving_usd'] == 0
    (tmp_path / 'config.yaml').write_text('model: haiku\n')
    dearer = routing.calculate(7, tmp_path)
    assert next(m for m in dearer['models'] if m['model'] == 'sonnet')['saving_usd'] == -2.0


def test_issue_mappings_and_error_cause_privacy():
    from dashboard import hm_routing as r, hm_core as core
    for status in ('completed', 'done', 'review_requested', 'changes_requested'):
        assert core.issue({'outcome': status}, {}, None) == 'reussi'
    from dashboard import hm_core as core
    assert core.issue({'outcome': 'crashed'}, {}, None) == 'autre'
    assert core.issue({'outcome': 'timed_out'}, {}, None) == 'echec'
    for kind, expected in [('needs_input','attente'), ('transient','autre'), ('capability','autre'), ('unknown','autre')]:
        assert core.issue({'outcome':'blocked'}, {'kind':kind}, None) == expected
    assert core.issue({'outcome':'blocked'}, {'kind':'transient', 'reason':'GPU du Mac occupé'}, None) == 'environnement'
    assert core.issue({'status':'running'}, {}, None) == 'en_cours'
    assert core.issue({'status':'rate_limited'}, {}, None) == 'autre'
    assert r.error_causes({'errors':['jev: invalid_answer', 'imajev: command: x; y', 'other: ignored']}) == {('jev','reponse'), ('imajev','autre')}


def test_first_pass_review_followed_by_changes(tmp_path):
    import json
    from dashboard import hm_routing as routing
    now = time.time()
    board = tmp_path / 'kanban/boards/fiction/kanban.db'; board.parent.mkdir(parents=True)
    with sqlite3.connect(board) as db:
        for sql in schema('/home/hermes/.hermes/kanban/boards/self-improvement/kanban.db', ['tasks', 'task_runs', 'task_events']): db.execute(sql)
        db.execute("INSERT INTO tasks(id,title,status,created_at) VALUES ('t','Carte','done',?)", (now-1000,))
        for i, status in enumerate(('review_requested', 'changes_requested')):
            ts = now-900+i*100
            run = db.execute("INSERT INTO task_runs(task_id,profile,status,outcome,started_at) VALUES ('t','default',?,?,?)", (status,status,ts)).lastrowid
            db.execute("INSERT INTO task_events(task_id,run_id,kind,payload,created_at) VALUES ('t',?,'model_routed',?,?)", (run,json.dumps({'model':'haiku','decider':'jev'}),ts))
    result = routing.calculate(7, tmp_path)
    assert result['runs'] == 2
    assert result['issues']['reussi'] == 2
    assert result['first_pass'] == {'ok': 0, 'judged': 1}
    assert result['points'][0][1] is None

def test_long_titles_are_cut_at_a_word():
    from dashboard import hm_core as core
    assert core.clip_title(None) is None
    assert core.clip_title('Court') == 'Court'
    cut = core.clip_title('mot ' * 40)
    assert cut.endswith('mot…') and len(cut) <= 91
