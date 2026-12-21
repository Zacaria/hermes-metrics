import sqlite3
import time
from pathlib import Path

import pytest
from dashboard import hm_summary, hm_activity, hm_insights
from test_summary import schema


def test_project_attribution_across_summary_insights_and_activity(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    monkeypatch.setattr(Path, 'home', lambda: tmp_path)
    repo = tmp_path / 'repos' / 'fiction'; repo.mkdir(parents=True)
    with sqlite3.connect(tmp_path / 'projects.db') as db:
        db.execute('CREATE TABLE projects(id TEXT, name TEXT, primary_path TEXT, archived INTEGER)')
        db.execute('CREATE TABLE project_folders(project_id TEXT, path TEXT)')
        db.execute('INSERT INTO projects VALUES (?, ?, ?, 0)', ('a', 'Atelier', str(repo)))
        db.execute('INSERT INTO projects VALUES (?, ?, ?, 0)', ('b', 'Jardin', str(tmp_path / 'garden')))
        db.execute('INSERT INTO projects VALUES (?, ?, ?, 1)', ('c', 'Ancien', str(tmp_path / 'old')))
    now = time.time()
    with sqlite3.connect(tmp_path / 'state.db') as db:
        for sql in schema('/home/hermes/.hermes/profiles/builder/state.db', ['sessions', 'messages', 'session_model_usage']): db.execute(sql)
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at,model,cwd) VALUES ('parent','cron',?,?,?,'fiction',?)", (now-100, now-90, now-90, str(repo)))
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at,model,parent_session_id) VALUES ('child','subagent',?,?,?,'fiction','parent')", (now-80, now-70, now-70))
        db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens) VALUES ('child','fiction','fiction',100)")
        db.execute("INSERT INTO sessions(id,source,started_at,ended_at,last_activity_at,model,cwd) VALUES ('previous','subagent',?,?,?,'fiction',?)", (now-8*86400, now-8*86400+10, now-8*86400+10, str(repo)))
        db.execute("INSERT INTO session_model_usage(session_id,model,billing_provider,input_tokens) VALUES ('previous','fiction','fiction',50)")
    board = tmp_path / 'kanban/boards/test/kanban.db'; board.parent.mkdir(parents=True)
    with sqlite3.connect(board) as db:
        for sql in schema('/home/hermes/.hermes/kanban/boards/self-improvement/kanban.db', ['tasks', 'task_runs']): db.execute(sql)
        db.execute("INSERT INTO tasks(id,title,status,created_at,completed_at,workspace_path) VALUES ('t','Carte','done',?,?,?)", (now-100, now-1, '/srv/hermes-ssd/workspaces/fiction/x'))
        db.execute("INSERT INTO task_runs(task_id,profile,status,started_at,ended_at,outcome) VALUES ('t','builder','completed',?,?,'completed')", (now-50, now-10))
    monkeypatch.setattr(hm_summary, 'price_usage', lambda m, p, r: {'api_equivalent_usd': 2.0, 'billing': 'facture'})
    monkeypatch.setattr(hm_insights.core, 'price_usage', lambda m, p, r: {'api_equivalent_usd': 2.0, 'billing': 'facture'})
    result = hm_summary.calculate(7, tmp_path)
    projects = {p['name']: p for p in result['projects']}
    assert set(projects) == {'Atelier', 'Jardin'}
    assert projects['Atelier']['hermes_project'] is True
    assert projects['Jardin']['hermes_project'] is True
    assert projects['Atelier']['api_cost_usd'] == result['overview']['api_cost_usd']['value'] == 2
    assert projects['Atelier']['tokens'] == 100
    assert projects['Atelier']['previous_tokens'] == 50
    assert projects['Atelier']['previous_api_cost_usd'] == 2
    assert projects['Atelier']['previous_units'] == 1
    assert projects['Atelier']['units'] == 2
    assert projects['Jardin']['api_cost_usd'] == 0 and projects['Jardin']['units'] == 0
    assert all(sum(p['levels'][k] for p in projects.values()) == result['levels_total'][k] for k in ('simple','moyenne','complexe'))
    assert all(u['project'] == 'Atelier' for u in result['units'])
    facts = hm_insights.calculate(7, tmp_path)['facts']
    assert sum(r[8] for r in facts['rows'] if r[8] is not None and r[0] >= result['period']['start']) == pytest.approx(projects['Atelier']['api_cost_usd'])
    activity = hm_activity.calculate(7, tmp_path)
    assert all(dict(zip(activity['columns'], row))['project'] == 'Atelier' for row in activity['units'])
    assert activity['previous_columns'][-1] == 'project'
    assert dict(zip(activity['previous_columns'], activity['previous_units'][0]))['project'] == 'Atelier'
    assert dict(zip(activity['cards']['columns'], activity['cards']['rows'][0]))['project'] == 'Atelier'
