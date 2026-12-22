"""Read-only aggregation. Usage is assigned to the period of session start, not last activity."""
import collections
import datetime as dt
import json
import logging
import os
import re
import sqlite3
import statistics
import subprocess
import threading
import time
from pathlib import Path
from zoneinfo import ZoneInfo

try:
    from . import hm_core
    from .hm_core import complexity, extract_turns, link_kanban_session, price_usage
except ImportError:
    import hm_core
    from hm_core import complexity, extract_turns, link_kanban_session, price_usage

PRICING_ERROR = 'Tarifs Hermes indisponibles : équivalent API non calculé'

LOCK = threading.Lock()
WORKING = set()
BUCKETS = ('input', 'output', 'cache_read', 'cache_write')
PARIS = ZoneInfo('Europe/Paris')
logger = logging.getLogger(__name__)
FAILURES = {}
RETRY_S = 30
TURN_LOCKS = [threading.Lock() for _ in range(64)]


def refresh(working, lock, kind, key, name, job):
    with lock:
        failed = FAILURES.get((kind, key))
        if key in working or (failed and time.time()-failed[0] < RETRY_S): return
        working.add(key)
    def work():
        try:
            job()
        except Exception as error:
            logger.exception('hermes-metrics: %s calculation failed', kind)
            with lock: FAILURES[(kind, key)] = (time.time(), f'Le calcul a échoué ({type(error).__name__} : {error}). Nouvel essai automatique.')
        else:
            with lock: FAILURES.pop((kind, key), None)
        finally:
            with lock: working.discard(key)
    threading.Thread(target=work, daemon=True, name=name).start()


def response(value, kind, key, lock):
    with lock: failure = FAILURES.get((kind, key))
    message = failure[1] if failure else None
    result = dict(value, failure=message, errors=list(value.get('errors', [])))
    if message: result['errors'].append(message)
    return result


def log_cache_error(error):
    if isinstance(error, FileNotFoundError) or isinstance(error, sqlite3.OperationalError) and 'no such table' in str(error):
        return
    logger.exception('hermes-metrics: cannot read cache')


def root_path():
    return Path(os.getenv('HERMES_METRICS_ROOT') or Path.home() / '.hermes')


def cache_path(root):
    return Path(os.getenv('HERMES_METRICS_CACHE_DIR') or root / 'plugin-data/hermes-metrics') / 'cache.db'


def ro(path):
    c = sqlite3.connect(Path(path).resolve().as_uri() + '?mode=ro', uri=True, timeout=5)
    c.row_factory = sqlite3.Row
    return c


def cache(root):
    p = cache_path(root)
    p.parent.mkdir(parents=True, exist_ok=True)
    # One write per statement: an open transaction would lock the cache for the whole calculation.
    c = sqlite3.connect(p, timeout=30, isolation_level=None)
    c.execute('PRAGMA journal_mode=WAL'); c.execute('PRAGMA synchronous=NORMAL')
    c.executescript('DROP TABLE IF EXISTS turns; CREATE TABLE IF NOT EXISTS turns_v2 (path TEXT, session_id TEXT, activity REAL, data TEXT, PRIMARY KEY(path,session_id)); CREATE TABLE IF NOT EXISTS summaries (days INTEGER PRIMARY KEY, ts REAL, data TEXT); CREATE TABLE IF NOT EXISTS kpis (days INTEGER PRIMARY KEY, ts REAL, data TEXT);')
    return c


def read_config(root):
    import yaml
    return yaml.safe_load((root / 'config.yaml').read_text()) or {}


def thresholds(root):
    defaults = {'tools_medium': 15, 'tools_high': 60, 'minutes_medium': 5, 'minutes_high': 20, 'calls_medium': 20, 'calls_high': 80}
    try:
        cfg = read_config(root)
        values = cfg.get('plugins', {}).get('entries', {}).get('hermes-metrics', {}).get('settings', {})
        for k in defaults:
            if isinstance(values.get(k), int) and not isinstance(values[k], bool) and values[k] >= 0:
                defaults[k] = values[k]
    except Exception:
        pass
    return {k: [defaults[k + '_medium'], defaults[k + '_high']] for k in ('tools', 'minutes', 'calls')}


def empty(days, root):
    now = time.time()
    return {'contract': '0.7.0', 'generated_at': now, 'warming': True, 'period': {'days': days, 'start': now-days*86400, 'end': now}, 'thresholds': thresholds(root),
            'overview': {'tokens': {'value': None, 'previous': None, **{k: None for k in BUCKETS}}, 'api_cost_usd': {'value': None, 'previous': None, 'included_share': None}, 'units': {'value': None, 'previous': None}, 'sans_toi': {'pct': None, 'numerateur': None, 'denominateur': None}, 'tokens_per_card': {'value': None, 'cards': None}},
            'series': {'bucket': 'day', 'models': [], 'points': [], 'note': 'Détail horaire disponible depuis l’installation du plugin.'}, 'models': [], 'levels': {'matrix': [], 'flags': []}, 'levels_total': dict.fromkeys(LEVEL_ORDER, 0), 'projects': [], 'units': [], 'waiting': {'open': [], 'blocked_cards': None, 'median_response_s': None, 'resolved_count': None, 'recorded_since': None}, 'errors': []}


def cached_turns(c, path, session, settings):
    key = str(path.resolve()); activity = session['last_activity_at'] or session['started_at']
    # Periods and views overlap: the second calculation waits for a session instead of reading it again.
    with TURN_LOCKS[hash((key, session['id'])) % len(TURN_LOCKS)]:
        row = c.execute('SELECT activity,data FROM turns_v2 WHERE path=? AND session_id=?', (key, session['id'])).fetchone()
        if row and row[0] == activity:
            return json.loads(row[1])
        turns = extract_turns(path, session['id'], settings)
        c.execute('INSERT OR REPLACE INTO turns_v2 VALUES (?,?,?,?)', (key, session['id'], activity, json.dumps(turns)))
        return turns


# Pilotage 3.17.1 dropped this script from its package; it lives here and reads Pilotage's rules.
KPI_SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/kpi_tokens_per_card.py'


def kpis(root, days, c):
    row = c.execute('SELECT ts,data FROM kpis WHERE days=?', (days,)).fetchone()
    if row and time.time() - row[0] < 600:
        return json.loads(row[1])
    env = dict(os.environ); env.pop('HERMES_KANBAN_DB', None); env.pop('HERMES_KANBAN_BOARD', None)
    p = subprocess.run([str(root/'hermes-agent/venv/bin/python'), '-I', str(KPI_SCRIPT), '--days', str(days)], capture_output=True, text=True, timeout=90, env=env, check=True)
    data = json.loads(p.stdout)
    c.execute('INSERT OR REPLACE INTO kpis VALUES(?,?,?)', (days, time.time(), json.dumps(data)))
    return data


def model_name(model):
    # « [1m] » marks the 1M-context variant of the same model: one model, one row.
    return re.sub(r'\[1m\]$', '', model or '', flags=re.I) or 'inconnu'


def fold_series(points, keep=4):
    """Merge context variants, keep the `keep` biggest models over the period and fold the rest into « Autres »."""
    merged = {t: collections.Counter() for t in points}
    for t, by_model in points.items():
        for m, v in by_model.items():
            merged[t][model_name(m)] += v
    totals = collections.Counter()
    for counter in merged.values():
        totals.update(counter)
    top = [m for m, _ in totals.most_common(keep)]
    rest = len(totals) > keep
    folded = []
    for t in sorted(merged):
        row = {m: merged[t][m] for m in top if merged[t][m]}
        other = sum(v for m, v in merged[t].items() if m not in top)
        if other:
            row['Autres'] = other
        folded.append({'t': t, 'by_model': row})
    return top + (['Autres'] if rest else []), folded


LEVEL_ORDER = {'simple': 0, 'moyenne': 1, 'complexe': 2}
HIGH_END = ('opus', 'fable', 'mythos', 'astra')


def build_levels(units, total_cost):
    """Level × model matrix, sorted by level then spend; sums skip unmeasured units instead of blanking the cell."""
    matrix = {}
    for u in units:
        if not u['level'] or not u['model']:
            continue
        x = matrix.setdefault((u['level'], u['model']), {'level': u['level'], 'model': u['model'], 'units': 0, 'tokens': None, 'api_cost_usd': None, 'failed': 0, 'judged': 0})
        x['units'] += 1
        x['failed'] += u['outcome'] == 'echec'
        x['judged'] += u['outcome'] in ('ok', 'echec')
        if u['tokens'] is not None:
            x['tokens'] = (x['tokens'] or 0) + u['tokens']
        if u['api_cost_usd'] is not None:
            x['api_cost_usd'] = (x['api_cost_usd'] or 0) + u['api_cost_usd']
    rows = sorted(matrix.values(), key=lambda x: (LEVEL_ORDER.get(x['level'], 3), -(x['api_cost_usd'] or 0)))
    flags = []
    for x in rows:
        failed = x.pop('failed'); judged = x.pop('judged')
        x['failure_rate'] = failed / judged if judged else None
        if x['level'] == 'simple' and any(v in x['model'].lower() for v in HIGH_END):
            share = x['api_cost_usd'] / total_cost if total_cost and x['api_cost_usd'] is not None else None
            flags.append({k: x[k] for k in ('model', 'level', 'units', 'api_cost_usd')} | {'share_of_spend': share})
    return {'matrix': rows, 'flags': flags}


def read_base(path, previous, now, attempts=3):
    # The gateway writes to these bases constantly; a long read can meet a busy WAL. Retry before giving up.
    for attempt in range(attempts):
        try:
            with ro(path) as db:
                rows = db.execute('SELECT * FROM sessions WHERE started_at >= ? AND started_at < ?', (previous, now)).fetchall()
                usage = db.execute('SELECT u.*, s.started_at FROM session_model_usage u JOIN sessions s ON s.id=u.session_id WHERE s.started_at >= ? AND s.started_at < ?', (previous, now)).fetchall()
                return rows, usage
        except sqlite3.OperationalError:
            if attempt == attempts - 1:
                raise
            time.sleep(1.5)


def calculate(days, root=None, _capture=None):
    root = Path(root or root_path()); result = empty(days, root); result['warming'] = False
    now = result['period']['end']; start = result['period']['start']; previous = start-days*86400
    th = result['thresholds']; settings = {f'{k}_{suffix}': th[k][i] for k in th for i, suffix in enumerate(('low', 'high'))}
    c = cache(root); errors = result['errors']; states = [root/'state.db'] + sorted((root/'profiles').glob('*/state.db'))
    states = [p for p in states if p.exists()]; sessions = []; totals = [collections.Counter(), collections.Counter()]; costs = [[], []]; models = {}; series = collections.defaultdict(collections.Counter)
    all_sessions = {}; project_usage = []
    session_usage = collections.defaultdict(lambda: {'tokens': 0, 'cost': 0, 'priced': False})
    hm_core.PRICING_ERRORS.clear()
    for path in states:
        profile = path.parent.name if path.parent.name != root.name else 'default'
        try:
            today = dt.datetime.fromtimestamp(now, PARIS).date()
            history = dt.datetime.combine(today-dt.timedelta(days=370), dt.time(), PARIS).timestamp()
            rows, usage = read_base(path, min(previous, history), now)
            try: sub_titles = hm_core.subagent_titles(path)
            except sqlite3.Error: sub_titles = {}
            for r in rows:
                s = dict(r)
                if s.get('source') == 'subagent':
                    message, end = sub_titles.get(s['id'], (None, None))
                    s['title'] = hm_core.subagent_title(s.get('title'), message); s['_subagent_end'] = end
                s['model'] = model_name(s.get('model')) if s.get('model') else None; s['_path'] = path; s['profile'] = profile; all_sessions[(str(path), s['id'])] = s
                if s['started_at'] >= previous: sessions.append(s)
            for r0 in usage:
                r = dict(r0)
                if r['started_at'] < previous: continue
                r['model'] = model_name(r['model']); idx = 0 if r['started_at'] >= start else 1
                counts = {k: int(r[k+'_tokens'] or 0) for k in BUCKETS}; total = sum(counts.values()); totals[idx].update(counts)
                pr = price_usage(r['model'], r['billing_provider'], r)
                cost = pr['api_equivalent_usd']; costs[idx].append(cost)
                project_usage.append(((str(path), r['session_id']), idx, total, cost))
                su = session_usage[(str(path), r['session_id'])]; su['tokens'] += total
                if cost is not None: su['cost'] += cost; su['priced'] = True
                if idx: continue
                provider = r['billing_provider']; included = pr['billing'] == 'inclus' or r['cost_status'] == 'included'
                billing = 'inclus' if included else 'facture' if provider else 'inconnu'
                key = (r['model'], provider, billing)
                m = models.setdefault(key, {'model': r['model'], 'provider': provider, 'billing': billing, 'sessions_set': set(), 'calls': 0, 'tokens': collections.Counter(), 'costs': []})
                m['sessions_set'].add((str(path), r['session_id'])); m['calls'] += r['api_call_count'] or 0; m['tokens'].update(counts); m['costs'].append(cost)
                day = dt.datetime.fromtimestamp(r['started_at'], PARIS).replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
                series[day][r['model']] += total
        except Exception:
            logger.exception('hermes-metrics: cannot read %s', path)
            errors.append('Base de sessions illisible : ' + str(path))
    if hm_core.PRICING_ERRORS:
        errors.append(PRICING_ERROR)
    projects_found = hm_core.hermes_projects(root)
    project = hm_core.session_project_resolver(all_sessions, projects_found)
    units = []
    def make_unit(kind, ident, s, started, outcome, board=None, task_id=None, title=None):
        usage = session_usage.get((str(s['_path']), s['id'])) if s else None
        tools = s.get('tool_call_count') if s else None; calls = s.get('api_call_count') if s else None
        minutes = max(0, ((s.get('ended_at') or now)-s['started_at'])/60) if s else None
        points = sum(int(v >= th[k][0])+int(v >= th[k][1]) for k,v in [('tools',tools),('calls',calls),('minutes',minutes)] if v is not None) if s else None
        u = {'kind': kind, 'id': ident, 'session_id': s['id'] if s else None, 'profile': s['profile'] if s else None, 'title': title or (s.get('title') if s else None), 'model': s.get('model') if s else None, 'level': complexity(tools or 0, minutes or 0, calls or 0, settings) if s else None, 'points': points, 'tool_calls': tools, 'api_calls': calls, 'active_minutes': minutes, 'tokens': usage['tokens'] if usage else None, 'api_cost_usd': usage['cost'] if usage and usage['priced'] else None, 'outcome': outcome, 'started_at': started, 'board': board, 'task_id': task_id, 'project': project((str(s['_path']), s['id'])) if s else 'Sans dossier'}
        return u
    for s in sessions:
        source = s.get('source')
        if source == 'subagent':
            outcome = 'en_cours' if not s.get('ended_at') else ('ok' if s.get('end_reason') in ('agent_close','completed','success') else 'echec')
            units.append(make_unit('subagent', 'session:'+s['id'], s, s['started_at'], outcome))
        elif source not in ('kanban','subagent','cron'):
            try:
                turns = cached_turns(c, s['_path'], s, settings); count = sum(t['model_calls'] for t in turns)
                base = make_unit('main', '', s, s['started_at'], 'ok')
                for i,t in enumerate(turns):
                    # No per-message token counters: distribute by the share of assistant messages.
                    share = t['model_calls']/count if count else None
                    u = dict(base, id='turn:'+s['id']+':'+str(i), started_at=t['started_at'], tool_calls=t['tool_calls'], api_calls=t['model_calls'], active_minutes=t['duration']/60, level=complexity(t['tool_calls'], t['duration']/60, t['model_calls'], settings), outcome='echec' if t['failed'] else ('en_cours' if t['failed'] is None and not s.get('ended_at') else 'ok'))
                    u['points'] = sum(int(v>=th[k][0])+int(v>=th[k][1]) for k,v in [('tools',u['tool_calls']),('calls',u['api_calls']),('minutes',u['active_minutes'])])
                    u['tokens'] = round(base['tokens']*share) if share is not None and base['tokens'] is not None else None
                    u['api_cost_usd'] = base['api_cost_usd']*share if share is not None and base['api_cost_usd'] is not None else None
                    units.append(u)
            except Exception:
                errors.append('Messages de session illisibles : '+s['id'])
    blocked = 0; boards = [p for p in (root/'kanban/boards').glob('*/kanban.db') if not p.parent.name.startswith('_')]
    by_profile = collections.defaultdict(list)
    for s in sessions:
        if s.get('source') == 'kanban': by_profile[s['profile']].append(s)
    for path in boards:
        try:
            with ro(path) as db:
                blocked += db.execute("SELECT count(*) FROM tasks WHERE status='blocked'").fetchone()[0]
                runs = db.execute('SELECT r.*, t.title, t.workspace_path FROM task_runs r JOIN tasks t ON t.id=r.task_id WHERE r.started_at>=? AND r.started_at<?', (previous, now)).fetchall()
                blocks = {}
                try:
                    for event in db.execute("SELECT run_id,payload FROM task_events WHERE kind IN ('blocked','block_loop_detected') ORDER BY id"):
                        try: blocks[event['run_id']] = json.loads(event['payload'] or '{}')
                        except (ValueError, TypeError): pass
                except sqlite3.OperationalError: pass
                for r0 in runs:
                    r = dict(r0); run = {**r, 'cwd': r['workspace_path']}
                    # A quota wall or an operator reclaim is not work by the model: the card is requeued and runs again.
                    if (r['outcome'] or r['status']) in ('rate_limited', 'reclaimed'): continue
                    candidates = by_profile.get(r['profile'], [])
                    match = link_kanban_session(run, candidates)
                    outcome = hm_core.issue(r, blocks.get(r['id'], {}), match)
                    if outcome == 'reussi': outcome = 'ok'
                    u = make_unit('kanban', f"run:{path.parent.name}:{r['id']}", match, r['started_at'], outcome, path.parent.name, r['task_id'], r['title']); u['profile'] = r['profile']; u['project'] = u['project'] if match else hm_core.project_name(r['workspace_path'], projects_found); units.append(u)
        except Exception:
            errors.append('Base Kanban illisible : '+str(path))
    current = [u for u in units if start <= u['started_at'] < now]; prior = [u for u in units if previous <= u['started_at'] < start]
    overview = result['overview']; overview['units'] = {'value': len(current), 'previous': len(prior)}
    overview['tokens'] = {'value': sum(totals[0].values()) if states else None, 'previous': sum(totals[1].values()) if states else None, **{k: totals[0][k] if states else None for k in BUCKETS}}
    # Unpriced models are left out of the sum (and marked pricing_known=false), not allowed to blank the total.
    cost_total = lambda v: sum(x for x in v if x is not None) if any(x is not None for x in v) else None
    cost = cost_total(costs[0]); prevcost = cost_total(costs[1]); included_cost = 0
    for m in models.values():
        if m['billing'] == 'inclus': included_cost += sum(x for x in m['costs'] if x is not None)
        t = dict(m['tokens']); t.update({k: t.get(k, 0) for k in BUCKETS}); t['total'] = sum(t[k] for k in BUCKETS)
        result['models'].append({'model':m['model'],'provider':m['provider'],'billing':m['billing'],'sessions':len(m['sessions_set']),'calls':m['calls'],'tokens':t,'api_cost_usd':cost_total(m['costs']),'pricing_known':all(x is not None for x in m['costs'])})
    result['models'].sort(key=lambda m:m['tokens']['total'], reverse=True)
    overview['api_cost_usd'] = {'value': cost, 'previous': prevcost, 'included_share': included_cost/cost if cost else None}
    result['series']['models'], result['series']['points'] = fold_series({t: dict(v) for t, v in series.items()})
    project_rows = {}
    native_names = set(hm_core.hermes_project_names(root))
    def project_row(name):
        return project_rows.setdefault(name, {'name': name, 'hermes_project': name in native_names, 'api_cost_usd': 0, 'previous_api_cost_usd': 0,
            'tokens': 0, 'previous_tokens': 0, 'units': 0, 'previous_units': 0,
            'levels': dict.fromkeys(LEVEL_ORDER, 0), '_costs': [[], []]})
    for name in hm_core.hermes_project_names(root): project_row(name)
    for key, idx, tokens, amount in project_usage:
        row = project_row(project(key)); row['previous_tokens' if idx else 'tokens'] += tokens
        row['_costs'][idx].append(amount)
    for idx, group in enumerate((current, prior)):
        for unit in group:
            row = project_row(unit['project']); row['previous_units' if idx else 'units'] += 1
            if not idx and unit['level'] in LEVEL_ORDER: row['levels'][unit['level']] += 1
    for row in project_rows.values():
        for idx, amounts in enumerate(row.pop('_costs')):
            row['previous_api_cost_usd' if idx else 'api_cost_usd'] = cost_total(amounts) if amounts else 0
    result['projects'] = sorted(project_rows.values(), key=lambda row: (-(row['api_cost_usd'] or 0), row['name']))
    result['levels_total'] = {level: sum(row['levels'][level] for row in project_rows.values()) for level in LEVEL_ORDER}
    result['levels'] = build_levels(current, cost)
    result['units'] = sorted(current, key=lambda x: ({'complexe':0,'moyenne':1,'simple':2}.get(x['level'],3), -(x['active_minutes'] or 0)))[:200]
    result['waiting']['blocked_cards'] = blocked if boards else None
    events = root/'plugin-data/hermes-metrics/events.db'
    if events.exists():
        try:
            with ro(events) as db:
                rows = [dict(x) for x in db.execute('SELECT * FROM waits').fetchall()]
                resolved = [x['resolved_at']-x['requested_at'] for x in rows if x['resolved_at'] is not None and start <= x['resolved_at'] < now]
                recorded = db.execute('SELECT min(ts) FROM calls').fetchone()[0]
                timestamps = [x['requested_at'] for x in rows] + ([recorded] if recorded else [])
                result['waiting'].update(open=[{'kind':x['kind'],'session_id':x['session_id'],'platform':x.get('platform'),'requested_at':x['requested_at'],'label':'Question de l’agent' if x['kind']=='clarify' else 'Approbation'} for x in rows if x['resolved_at'] is None and x['requested_at']>=now-86400], median_response_s=statistics.median(resolved) if resolved else None, resolved_count=len(resolved), recorded_since=min(timestamps) if timestamps else None)
                if days == 1:
                    calls = db.execute('SELECT ts,model,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens FROM calls WHERE ts>=? AND ts<?', (start,now)).fetchall()
                    if calls:
                        hourly=collections.defaultdict(collections.Counter)
                        for row in calls:
                            timestamp=dt.datetime.fromtimestamp(row['ts'],PARIS).replace(minute=0,second=0,microsecond=0).timestamp()
                            hourly[timestamp][row['model'] or 'inconnu'] += sum(row[k+'_tokens'] or 0 for k in BUCKETS)
                        models_h, points_h = fold_series({t: dict(v) for t, v in hourly.items()})
                        result['series']={'bucket':'hour','models':models_h,'points':points_h,'note':'Détail enregistré depuis l’installation du plugin.'}
        except Exception:
            errors.append('Événements indisponibles')
    try:
        data=kpis(root, days, c); overview['sans_toi']={k:data['kpi1_sans_toi'].get(k) for k in ('pct','numerateur','denominateur')}; p=data['kpi2_tokens']['per_delivered_card']; overview['tokens_per_card']={'value':p.get('all_in_tokens'),'cards':p.get('cards_with_sessions')}
    except Exception:
        errors.append('KPIs Pilotage indisponibles')
    if _capture is not None:
        _capture.update(units=units, sessions=sessions, settings=settings)
    c.close(); return result


def get_cached(days):
    root=root_path(); key=(str(root),str(cache_path(root)),days); cached=None; stale=True
    try:
        path = cache_path(root)
        if path.exists():
            with ro(path) as c:
                row=c.execute('SELECT ts,data FROM summaries WHERE days=?',(days,)).fetchone()
                if row:
                    cached=json.loads(row[1]); stale=time.time()-row[0]>180
                    if cached.get('contract') != '0.7.0' or 'projects' not in cached or 'levels_total' not in cached or any('hermes_project' not in p for p in cached['projects']):
                        cached = None; stale = True
    except Exception as error:
        log_cache_error(error)
    if stale:
        def work():
            value=calculate(days,root)
            # A partial result never replaces a complete one.
            if cached and not cached.get('errors') and any(e.startswith('Base de sessions') or e == PRICING_ERROR for e in value['errors']):
                return
            with cache(root) as c: c.execute('INSERT OR REPLACE INTO summaries VALUES(?,?,?)',(days,time.time(),json.dumps(value)))
        refresh(WORKING, LOCK, 'summary', key, 'metrics-summary', work)
    value = dict(cached, warming=stale) if cached else empty(days,root)
    return response(value, 'summary', key, LOCK)