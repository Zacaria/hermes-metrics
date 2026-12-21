import sqlite3
import time
from fastapi import FastAPI
from fastapi.testclient import TestClient
from dashboard import hm_summary, hm_core


def test_insights_contract(tmp_path, monkeypatch):
    from dashboard import hm_insights
    now = time.time()
    schemas = ["CREATE TABLE sessions (id TEXT PRIMARY KEY, source TEXT, started_at REAL, model TEXT, cwd TEXT, title TEXT, parent_session_id TEXT, git_repo_root TEXT, profile_name TEXT)", "CREATE TABLE session_model_usage (session_id TEXT, model TEXT, billing_provider TEXT, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER, cost_status TEXT)"]
    with sqlite3.connect(tmp_path/'state.db') as db:
        for sql in schemas: db.execute(sql)
        db.execute("INSERT INTO sessions(id,source,started_at,model,cwd,title) VALUES ('root','cli',?,'claude-opus-5-5','/srv/hermes-ssd/workspaces/drive/branch','Tâche')", (now-100,))
        db.execute("INSERT INTO sessions(id,source,started_at,model,parent_session_id) VALUES ('child','subagent',?,'claude-opus-5-5','root')", (now-90,))
        for sid in ('root','child'):
            db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens,cache_read_tokens,cache_write_tokens) VALUES (?, 'claude-opus-5-5','anthropic',1000000,2000000,1000000)", (sid,))
    result=hm_insights.calculate(7,tmp_path)
    facts=result['facts']
    assert facts['columns']==['day','hour','model','project','input','output','cache_read','cache_write','cost','cost_cache_write','sessions']
    rows=[dict(zip(facts['columns'], row)) for row in facts['rows']]
    assert sum(r['input'] for r in rows)==2000000
    assert sum(r['sessions'] for r in rows)==2
    assert all(facts['projects'][r['project']]=='drive' for r in rows)
    assert result['tasks'][0]['subagents']==1 and result['tasks'][0]['total_cost_usd']>result['tasks'][0]['own_cost_usd']
    assert not {'models','projects','calendar','hours','calendar_start'} & result.keys()
    assert any(p['id']=='ecritures-cache' and 'link' not in p and p['action'] and p['filter'].get('model')=='claude-opus-5-5' for p in result['pistes'])
    assert any(p['id']=='reutilisation-cache' and p['filter']=={'model':'claude-opus-5-5'} for p in result['pistes'])
    assert any(p['id']=='projet-dominant' and p['filter']=={'project':'drive'} for p in result['pistes'])
    assert hm_core.project_name('/home/hermes/repos/xyz/foo')=='xyz'
    assert hm_core.project_name('/home/hermes/.hermes/kanban/boards/x/workspaces/a')=='Brouillons Kanban'
    assert hm_core.project_name(None)=='Sans dossier'
    monkeypatch.setattr(hm_core, 'repo_symlinks', lambda: [('/elsewhere/real','alias')])
    assert hm_core.project_name('/elsewhere/real/child') == 'alias'
    with sqlite3.connect(tmp_path/'state.db') as db:
        db.execute("INSERT INTO sessions(id,source,started_at,model) VALUES ('unknown','cli',?,'unpriced-xyz')", (now-80,))
        db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens) VALUES ('unknown','unpriced-xyz','unknown',42)")
    facts=hm_insights.calculate(7,tmp_path)['facts']
    unknown=next(r for r in facts['rows'] if facts['models'][r[2]]=='unpriced-xyz')
    assert unknown[8] is None and unknown[9] is None
    # Pistes use the cached level matrix without reading the messages table.
    with hm_summary.cache(tmp_path) as db:
        db.execute('INSERT OR REPLACE INTO summaries VALUES (?,?,?)', (7, now, hm_summary.json.dumps({'levels': {'flags': [{'model':'claude-opus-5-5','units':2,'api_cost_usd':100}]}})))
    with_summary=hm_insights.calculate(7,tmp_path)
    assert any(p['id']=='simple-haut-de-gamme' and p['filter']=={'model':'claude-opus-5-5', 'level':'simple'} and 'link' not in p for p in with_summary['pistes'])
    with hm_summary.cache(tmp_path) as db:
        db.execute('UPDATE summaries SET data=? WHERE days=7', (hm_summary.json.dumps({'levels': {'flags': [{'model':'claude-opus-5-5','units':2,'api_cost_usd':0.01}]}}),))
    assert not any(p['id']=='simple-haut-de-gamme' for p in hm_insights.calculate(7,tmp_path)['pistes'])
    with sqlite3.connect(tmp_path/'state.db') as db:
        db.execute('UPDATE session_model_usage SET cache_write_tokens=0')
    assert not any(p['id']=='ecritures-cache' for p in hm_insights.calculate(7,tmp_path)['pistes'])


def test_all_tasks_are_available_before_filtering(tmp_path, monkeypatch):
    from dashboard import hm_insights
    now = time.time()
    with sqlite3.connect(tmp_path/'state.db') as db:
        db.execute('CREATE TABLE sessions (id TEXT, started_at REAL, cwd TEXT, model TEXT, source TEXT, parent_session_id TEXT, title TEXT)')
        db.execute('CREATE TABLE session_model_usage (session_id TEXT, model TEXT, billing_provider TEXT, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER)')
        for i in range(25):
            db.execute('INSERT INTO sessions VALUES (?,?,?,?,?,?,?)', (str(i), now-100, '/fiction/atelier', 'model-a' if i < 24 else 'model-b', 'cli', None, str(i)))
            db.execute('INSERT INTO session_model_usage VALUES (?,?,NULL,?,0,0,0)', (str(i), 'model-a' if i < 24 else 'model-b', 25-i))
    monkeypatch.setattr(hm_insights.core, 'price_usage', lambda model, provider, usage: {'api_equivalent_usd': usage.get('input_tokens', 0)})
    tasks = hm_insights.calculate(7,tmp_path)['tasks']
    assert len(tasks) == 25
    assert tasks[-1]['model'] == 'model-b'
    assert [t['total_cost_usd'] for t in tasks] == sorted((t['total_cost_usd'] for t in tasks), reverse=True)


def test_insights_http_validation():
    from dashboard.plugin_api import router
    app=FastAPI(); app.include_router(router)
    with TestClient(app) as client:
        response=client.get('/insights?days=5')
        assert response.status_code==422
        assert response.json()['detail']=='days must be 1, 7, 30 or 90'


def test_project_uses_hermes_project_name(tmp_path):
    from dashboard import hm_insights
    repo = tmp_path/'repos/drive'; repo.mkdir(parents=True)
    with sqlite3.connect(tmp_path/'projects.db') as db:
        db.execute('CREATE TABLE projects (id TEXT PRIMARY KEY, slug TEXT, name TEXT, primary_path TEXT, archived INTEGER DEFAULT 0)')
        db.execute('CREATE TABLE project_folders (project_id TEXT, path TEXT)')
        db.execute("INSERT INTO projects VALUES ('p1','driving-playground','Driving Playground',?,0)", (str(repo),))
        db.execute("INSERT INTO project_folders VALUES ('p1',?)", (str(repo),))
    projects = hm_core.hermes_projects(tmp_path)
    assert projects == [(str(repo), 'Driving Playground')]
    assert hm_core.project_name(str(repo/'src'), projects) == 'Driving Playground'
    assert hm_core.project_name('/elsewhere/xyz', projects) == 'xyz'
    real = [(__import__('os').path.realpath('/home/hermes/repos/drive'), 'Driving Playground')]
    assert hm_core.project_name('/srv/hermes-ssd/workspaces/drive/some-card', real) == 'Driving Playground'

def test_facts_window_and_session_count(tmp_path, monkeypatch):
    import datetime as dt
    from dashboard import hm_insights
    now = 1766190000
    monkeypatch.setattr(hm_insights.time, 'time', lambda: now)
    day = dt.datetime.fromtimestamp(now, hm_summary.PARIS).date()
    midnight = lambda d: dt.datetime.combine(d, dt.time(), hm_summary.PARIS).timestamp()
    old = midnight(day - dt.timedelta(days=370)) + 3600
    outside = midnight(day - dt.timedelta(days=371)) + 3600
    with sqlite3.connect(tmp_path/'state.db') as db:
        db.execute('CREATE TABLE sessions (id TEXT, started_at REAL, cwd TEXT, model TEXT, source TEXT, parent_session_id TEXT, title TEXT)')
        db.execute('CREATE TABLE session_model_usage (session_id TEXT, model TEXT, billing_provider TEXT, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER)')
        for sid, stamp in [('one', now-100), ('old', old), ('outside', outside)]:
            db.execute('INSERT INTO sessions VALUES (?,?,?,NULL,NULL,NULL,NULL)', (sid, stamp, '/fiction/atelier'))
        for sid, model, count in [('one','fiction-a',10), ('one','fiction-a',5), ('one','fiction-b',20), ('old','fiction-a',30), ('outside','fiction-a',40)]:
            db.execute('INSERT INTO session_model_usage VALUES (?,?,NULL,?,0,0,0)', (sid,model,count))
    monkeypatch.setattr(hm_insights.core, 'price_usage', lambda model, provider, usage: {'api_equivalent_usd': None})
    facts=hm_insights.calculate(7,tmp_path)['facts']; rows=facts['rows']
    assert sum(r[4] for r in rows)==65
    assert any(r[4] == 15 and r[10] == 1 for r in rows)
    assert sum(r[10] for r in rows)==2
    assert len([r for r in rows if r[0]==midnight(day-dt.timedelta(days=370))])==1
    assert all(r[8] is None and r[9] is None for r in rows)
    models, projects, _ = hm_insights.aggregate(facts, now-7*86400, now)
    assert sum(m['tokens']['input'] for m in models)==35
    assert projects[0]['sessions']==1

def test_synthetic_fixture_cross_filters():
    import json
    from pathlib import Path
    folder = Path(__file__).parent / 'fixtures'
    data = json.loads((folder/'insights.sample.json').read_text())
    activity = json.loads((folder/'activity.sample.json').read_text())
    summary = json.loads((folder/'summary.sample.json').read_text())
    assert data['period'] == activity['period'] == summary['period']
    facts = data['facts']; rows = facts['rows']
    assert len(facts['models']) == len(facts['projects']) == 3
    start, end = data['period']['start'], data['period']['end']
    assert all(2*start-end <= row[0] < end for row in rows)
    assert any(row[0] < start for row in rows)
    assert any(row[0] >= start for row in rows)
    assert all(len(row) == len(facts['columns']) for row in rows)
    def totals(rows, key):
        out = {}
        for row in rows: out[row[key]] = out.get(row[key], 0) + sum(row[4:8])
        return out
    assert totals(rows, 3) != totals([r for r in rows if r[2] == 0], 3)
    assert totals(rows, 2) != totals([r for r in rows if r[3] == 0], 2)
    assert totals(rows, 1) != totals([r for r in rows if r[2] == 0], 1)
    assert totals(rows, 1) != totals([r for r in rows if r[3] == 0], 1)