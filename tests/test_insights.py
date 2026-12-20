import sqlite3
import time
from fastapi import FastAPI
from fastapi.testclient import TestClient
from dashboard import hm_summary


def test_insights_contract(tmp_path, monkeypatch):
    from dashboard import hm_insights
    now = time.time()
    with sqlite3.connect('file:/home/hermes/.hermes/profiles/builder/state.db?mode=ro', uri=True) as real:
        schemas = [real.execute('select sql from sqlite_master where name=?', (n,)).fetchone()[0] for n in ('sessions', 'session_model_usage')]
    with sqlite3.connect(tmp_path/'state.db') as db:
        for sql in schemas: db.execute(sql)
        db.execute("INSERT INTO sessions(id,source,started_at,model,cwd,title) VALUES ('root','cli',?,'claude-opus-5-5','/srv/hermes-ssd/workspaces/drive/branch','Tâche')", (now-100,))
        db.execute("INSERT INTO sessions(id,source,started_at,model,parent_session_id) VALUES ('child','subagent',?,'claude-opus-5-5','root')", (now-90,))
        for sid in ('root','child'):
            db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens,cache_read_tokens,cache_write_tokens) VALUES (?, 'claude-opus-5-5','anthropic',1000000,2000000,1000000)", (sid,))
    result=hm_insights.calculate(7,tmp_path)
    m=result['models'][0]
    assert m['cache_reuse']==0.5 and m['cache_write_share']>0
    assert result['projects'][0]['project']=='drive' and result['projects'][0]['sessions']==2
    assert result['tasks'][0]['subagents']==1 and result['tasks'][0]['total_cost_usd']>result['tasks'][0]['own_cost_usd']
    assert len(result['calendar'])==371
    assert any(p['id']=='ecritures-cache' for p in result['pistes'])
    assert hm_insights.project_name('/home/hermes/repos/xyz/foo')=='xyz'
    assert hm_insights.project_name('/home/hermes/.hermes/kanban/boards/x/workspaces/a')=='Brouillons Kanban'
    assert hm_insights.project_name(None)=='Sans dossier'
    monkeypatch.setattr(hm_insights, 'repo_symlinks', lambda: [('/elsewhere/real','alias')])
    assert hm_insights.project_name('/elsewhere/real/child') == 'alias'
    with sqlite3.connect(tmp_path/'state.db') as db:
        db.execute("INSERT INTO sessions(id,source,started_at,model) VALUES ('unknown','cli',?,'unpriced-xyz')", (now-80,))
        db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens) VALUES ('unknown','unpriced-xyz','unknown',42)")
    unknown=next(m for m in hm_insights.calculate(7,tmp_path)['models'] if m['model']=='unpriced-xyz')
    assert unknown['api_cost_usd'] is None and unknown['cost_per_million'] is None
    # Pistes use the cached level matrix without reading the messages table.
    with hm_summary.cache(tmp_path) as db:
        db.execute('INSERT OR REPLACE INTO summaries VALUES (?,?,?)', (7, now, hm_summary.json.dumps({'levels': {'flags': [{'model':'claude-opus-5-5','units':2,'api_cost_usd':100}]}})))
    with_summary=hm_insights.calculate(7,tmp_path)
    assert any(p['id']=='simple-haut-de-gamme' for p in with_summary['pistes'])
    with hm_summary.cache(tmp_path) as db:
        db.execute('UPDATE summaries SET data=? WHERE days=7', (hm_summary.json.dumps({'levels': {'flags': [{'model':'claude-opus-5-5','units':2,'api_cost_usd':0.01}]}}),))
    assert not any(p['id']=='simple-haut-de-gamme' for p in hm_insights.calculate(7,tmp_path)['pistes'])
    with sqlite3.connect(tmp_path/'state.db') as db:
        db.execute('UPDATE session_model_usage SET cache_write_tokens=0')
    assert not any(p['id']=='ecritures-cache' for p in hm_insights.calculate(7,tmp_path)['pistes'])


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
    projects = hm_insights.hermes_projects(tmp_path)
    assert projects == [(str(repo), 'Driving Playground')]
    assert hm_insights.project_name(str(repo/'src'), projects) == 'Driving Playground'
    assert hm_insights.project_name('/elsewhere/xyz', projects) == 'xyz'
    real = [(__import__('os').path.realpath('/home/hermes/repos/drive'), 'Driving Playground')]
    assert hm_insights.project_name('/srv/hermes-ssd/workspaces/drive/some-card', real) == 'Driving Playground'
