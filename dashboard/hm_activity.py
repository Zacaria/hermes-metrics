"""Detailed activity projection over the same work units as the summary."""
import collections
import datetime as dt
import json
import math
import sqlite3
import threading
import time
from pathlib import Path

try:
    from . import hm_summary as summary
except ImportError:
    import hm_summary as summary

COLUMNS = ['kind', 'profile', 'title', 'model', 'level', 'started_at', 'ended_at', 'active_s', 'tokens', 'api_cost_usd', 'outcome', 'relaunch_s', 'waited', 'follow_up', 'project']
# The previous period only feeds the trend comparison, so it carries the timing fields alone.
PREVIOUS_COLUMNS = ['kind', 'started_at', 'ended_at', 'relaunch_s', 'waited', 'follow_up', 'project']
# One row per Kanban card closed in the period: delivered (completed) or abandoned (archived without completing).
CARD_COLUMNS = ['board', 'task_id', 'title', 'outcome', 'at', 'runs', 'active_s', 'tokens', 'api_cost_usd', 'project']
LOCK = threading.Lock()
WORKING = set()
GOALS = {'parallelism': (1.5, 1, 20), 'autonomy': (97, 0, 100), 'relaunch_minutes': (2, 0, 240), 'correction': (10, 0, 100)}


def goals(root):
    try:
        import yaml
        cfg = yaml.safe_load((root / 'config.yaml').read_text()) or {}
        values = cfg.get('plugins', {}).get('entries', {}).get('hermes-metrics', {}).get('settings', {})
    except Exception:
        values = {}
    result = {}
    for key, (default, low, high) in GOALS.items():
        value = values.get('goal_' + key)
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
            value = default
        result[key] = max(low, min(high, value))
    return result


def empty(days, root):
    now = time.time(); start = now - days * 86400
    return {'generated_at': now, 'warming': True, 'period': {'days': days, 'start': start, 'end': now}, 'previous': {'start': start-days*86400, 'end': start}, 'columns': COLUMNS, 'units': [], 'previous_columns': PREVIOUS_COLUMNS, 'previous_units': [], 'fine_since': None, 'fine': {'bucket_s': 300, 'models': [], 'points': []}, 'daily': {'bucket': 'hour' if days == 1 else 'day', 'models': [], 'points': []}, 'goals': goals(root), 'waits': [], 'approvals': {'since': None, 'rows': []}, 'cards': {'columns': CARD_COLUMNS, 'rows': []}, 'errors': []}


def series(points, keep=6):
    models, rows = summary.fold_series(points, keep=keep)
    return models, [[r['t'], [r['by_model'].get(m, 0) for m in models]] for r in rows]


def calculate(days, root=None):
    root = Path(root or summary.root_path()); capture = {}
    base = summary.calculate(days, root, _capture=capture)
    result = empty(days, root); result.update(generated_at=base['generated_at'], warming=False, period=base['period'])
    start = result['period']['start']; now = result['period']['end']; previous = start-days*86400
    result['previous'] = {'start': previous, 'end': start}
    result['errors'] = [e for e in base['errors'] if e != 'KPIs Pilotage indisponibles']
    waits = collections.defaultdict(list); calls = []; fine_since = None
    events = root/'plugin-data/hermes-metrics/events.db'
    if events.exists():
        try:
            with summary.ro(events) as db:
                fine_since = db.execute('SELECT min(ts) FROM calls').fetchone()[0]
                calls = db.execute('SELECT ts,model,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens FROM calls WHERE ts>=? AND ts<?', (start, now)).fetchall()
                for w in db.execute('SELECT session_id,requested_at,resolved_at FROM waits WHERE requested_at<? AND (resolved_at IS NULL OR resolved_at>=?)', (now, previous)):
                    waits[w['session_id']].append((w['requested_at'], w['resolved_at']))
        except Exception:
            result['errors'].append('Événements indisponibles')
    result['fine_since'] = fine_since
    if events.exists():
        try:
            with summary.ro(events) as db:
                result['waits'] = [[w['session_id'], w['kind'], round(w['requested_at']), round(w['resolved_at']) if w['resolved_at'] is not None else None, w['outcome']] for w in db.execute('SELECT session_id,kind,requested_at,resolved_at,outcome FROM waits WHERE requested_at<? AND (resolved_at IS NULL OR resolved_at>=?) ORDER BY requested_at', (now, previous))]
                try:
                    since = db.execute('SELECT min(ts) FROM approvals').fetchone()[0]
                    rows = db.execute('SELECT pattern_key,description,choice,count(*) AS n,max(ts) AS last FROM approvals WHERE ts>=? AND ts<? GROUP BY pattern_key,description,choice', (start, now)).fetchall()
                    result['approvals'] = {'since': since, 'rows': [[r['pattern_key'], r['description'], r['choice'], r['n'], round(r['last'])] for r in rows]}
                except sqlite3.OperationalError:
                    pass  # no approval recorded yet: the table appears with the first one
        except Exception:
            if 'Événements indisponibles' not in result['errors']:
                result['errors'].append('Événements indisponibles')
    fine = collections.defaultdict(collections.Counter)
    hourly = collections.defaultdict(collections.Counter)
    for call in calls:
        value = sum(call[k+'_tokens'] or 0 for k in summary.BUCKETS)
        model = call['model'] or 'inconnu'
        fine[math.floor(call['ts']/300)*300][model] += value
        hour = dt.datetime.fromtimestamp(call['ts'], summary.PARIS).replace(minute=0,second=0,microsecond=0).timestamp()
        hourly[hour][model] += value
    result['fine']['models'], result['fine']['points'] = series(fine, keep=len({m for row in fine.values() for m in row}))
    # Summary attributes historical consumption to the session start; one-day series
    # switches to recorded calls when there are any, just like summary.
    daily = collections.defaultdict(collections.Counter)
    if days == 1 and calls:
        daily = hourly
    else:
        states = [root/'state.db'] + sorted((root/'profiles').glob('*/state.db'))
        for path in (p for p in states if p.exists()):
            try:
                _, usage = summary.read_base(path, start, now)
                for row in usage:
                    d = dt.datetime.fromtimestamp(row['started_at'], summary.PARIS)
                    d = d.replace(minute=0, second=0, microsecond=0) if days == 1 else d.replace(hour=0, minute=0, second=0, microsecond=0)
                    daily[d.timestamp()][row['model']] += sum(row[k+'_tokens'] or 0 for k in summary.BUCKETS)
            except Exception:
                if 'Base de sessions illisible : '+str(path) not in result['errors']:
                    result['errors'].append('Base de sessions illisible : '+str(path))
    result['daily']['models'], result['daily']['points'] = series(daily)
    details = {}; c = summary.cache(root)
    try:
        for s in capture['sessions']:
            if s.get('source') not in ('kanban', 'subagent', 'cron'):
                try:
                    turns = summary.cached_turns(c, s['_path'], s, capture['settings'])
                    for i, t in enumerate(turns):
                        stop = turns[i-1]['ended_at'] if i else None
                        delay = t['started_at'] - stop if stop is not None and t['follow_up'] != 'new' else None
                        delay = round(delay) if delay is not None and 0 < delay <= 14400 else None
                        end = turns[i+1]['started_at'] if i+1 < len(turns) else (s.get('ended_at') or now)
                        waited = t['waited'] or any(a < end and (b is None or b >= t['started_at']) for a,b in waits.get(s['id'], []))
                        details['turn:'+s['id']+':'+str(i)] = (t['ended_at'], delay, waited, t['follow_up'] if i else None)
                except Exception:
                    result['errors'].append('Messages de session illisibles : '+s['id'])
            elif s.get('source') == 'subagent':
                end = s.get('ended_at')
                if end is None:
                    try:
                        with summary.ro(s['_path']) as db:
                            end = db.execute("SELECT max(timestamp) FROM messages WHERE session_id=? AND role IN ('assistant','tool')", (s['id'],)).fetchone()[0]
                    except Exception:
                        result['errors'].append('Messages de session illisibles : '+s['id'])
                details['session:'+s['id']] = (end, None, None, None)
    finally:
        c.close()
    for path in (root/'kanban/boards').glob('*/kanban.db'):
        if path.parent.name.startswith('_'): continue
        try:
            with summary.ro(path) as db:
                for r in db.execute('SELECT id,ended_at FROM task_runs WHERE started_at>=? AND started_at<?', (previous,now)):
                    details[f"run:{path.parent.name}:{r['id']}"] = (r['ended_at'], None, None, None)
        except Exception:
            err = 'Base Kanban illisible : '+str(path)
            if err not in result['errors']: result['errors'].append(err)
    projects_found = summary.hm_core.hermes_projects(root)
    closed = []
    for path in (root/'kanban/boards').glob('*/kanban.db'):
        if path.parent.name.startswith('_'): continue
        try:
            with summary.ro(path) as db:
                for r in db.execute('SELECT id,title,completed_at,workspace_path FROM tasks WHERE completed_at>=? AND completed_at<?', (start, now)):
                    closed.append((path.parent.name, r['id'], r['title'], 'livree', r['completed_at'], r['workspace_path']))
                for r in db.execute("SELECT t.id,t.title,t.workspace_path,max(e.created_at) AS at FROM tasks t JOIN task_events e ON e.task_id=t.id AND e.kind='archived' WHERE t.status='archived' AND t.completed_at IS NULL AND e.created_at>=? AND e.created_at<? GROUP BY t.id", (start, now)):
                    closed.append((path.parent.name, r['id'], r['title'], 'abandonnee', r['at'], r['workspace_path']))
        except Exception:
            pass  # the same unreadable board is already reported above
    work = collections.defaultdict(lambda: [0, 0, 0, None, 0])
    for u in capture['units']:
        if u.get('kind') == 'kanban' and u.get('task_id'):
            w = work[(u.get('board'), u['task_id'])]
            w[0] += 1; w[1] += round((u['active_minutes'] or 0)*60); w[2] += u['tokens'] or 0; w[4] += 1
            if u['api_cost_usd'] is not None: w[3] = (w[3] or 0) + u['api_cost_usd']
    for board, task, title, outcome, at, workspace in sorted(closed, key=lambda c: c[4]):
        runs, active, tokens, cost, _ = work.get((board, task), [0, 0, 0, None, 0])
        result['cards']['rows'].append([board, task, (title or '')[:60], outcome, at, runs, active if runs else None, tokens if runs else None, round(cost, 3) if cost is not None else None, summary.hm_core.project_name(workspace, projects_found)])
    def stamp(t):
        return round(t) if t is not None else None
    for u in capture['units']:
        if not previous <= u['started_at'] < now: continue
        end, delay, waited, follow = details.get(u['id'], (None, None, None, None))
        row = dict(u, started_at=stamp(u['started_at']), ended_at=stamp(end), relaunch_s=delay, waited=waited, follow_up=follow,
                   active_s=round(u['active_minutes']*60) if u['active_minutes'] is not None else None,
                   api_cost_usd=round(u['api_cost_usd'],3) if u['api_cost_usd'] is not None else None,
                   title=u['title'][:60] if u['title'] else u['title'])
        if u['started_at'] >= start:
            result['units'].append([row.get(k) for k in COLUMNS])
        else:
            result['previous_units'].append([row.get(k) for k in PREVIOUS_COLUMNS])
    return result


def get_cached(days):
    root = summary.root_path(); key = (str(root), str(summary.cache_path(root)), days)
    cached = None; stale = True
    try:
        with summary.ro(summary.cache_path(root)) as c:
            row = c.execute('SELECT ts,data FROM activities WHERE days=?', (days,)).fetchone()
            if row:
                cached = json.loads(row[1]); stale = time.time()-row[0] > 180
                if 'project' not in cached.get('columns', []) or 'project' not in cached.get('previous_columns', []) or 'project' not in cached.get('cards', {}).get('columns', []):
                    cached = None; stale = True
    except (sqlite3.Error, OSError, ValueError):
        pass
    if stale:
        with LOCK:
            if key not in WORKING:
                WORKING.add(key)
                def work():
                    try:
                        value = calculate(days, root)
                        with summary.cache(root) as c:
                            c.execute('CREATE TABLE IF NOT EXISTS activities (days INTEGER PRIMARY KEY, ts REAL, data TEXT)')
                            c.execute('BEGIN IMMEDIATE')
                            current = c.execute('SELECT data FROM activities WHERE days=?', (days,)).fetchone()
                            if current and value['errors']:
                                old = json.loads(current[0])
                                if not old.get('errors') and 'project' in old.get('columns', []) and 'project' in old.get('previous_columns', []) and 'project' in old.get('cards', {}).get('columns', []):
                                    return
                            c.execute('INSERT OR REPLACE INTO activities VALUES (?,?,?)', (days,time.time(),json.dumps(value)))
                    except Exception:
                        pass
                    finally:
                        with LOCK: WORKING.discard(key)
                threading.Thread(target=work, daemon=True, name='metrics-activity').start()
    if cached:
        cached['warming'] = stale
        return cached
    return empty(days, root)