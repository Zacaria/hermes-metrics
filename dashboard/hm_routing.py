"""Read-only Kanban router measurements; project filters never reread databases."""
import collections
import datetime as dt
import json
import re
import sqlite3
import statistics
import threading
import time
from pathlib import Path

try:
    from . import hm_summary as summary, hm_core as core
except ImportError:
    import hm_summary as summary
    import hm_core as core

LOCK = threading.Lock()
WORKING = set()
CACHE = {}
ISSUES = ('reussi', 'echec', 'environnement', 'attente', 'autre', 'en_cours')
LEVELS = ('simple', 'moyenne', 'complexe')
RANK = {'haiku': 0, 'sonnet': 1, 'omr': 1, 'opus': 2, 'fable': 3}


def family(model):
    if not model:
        return None
    name = summary.model_name(model)
    lower = name.lower()
    if lower.startswith('omr'):
        return 'omr'
    return next((x for x in ('haiku', 'sonnet', 'opus', 'fable') if x in lower), name)


def empty(days):
    now = time.time()
    return {'generated_at': now, 'warming': True, 'errors': [], 'period': {'days': days, 'start': now-days*86400, 'end': now}, 'since': None, 'runs': 0, 'issues': dict.fromkeys(ISSUES, 0), 'flows': [], 'saving': {'saving_usd': None, 'actual_usd': None, 'profile_usd': None, 'net_usd': None, 'runs_priced': 0, 'runs_unpriced': 0}, 'points': [], 'min_judged': 20, 'matrix': [], 'verdicts': [{'level': level, 'model': None, 'ok': 0, 'judged': 0, 'cost_usd': None, 'compared': None, 'reason': 'donnees_minces'} for level in LEVELS], 'first_pass': {'ok': 0, 'judged': 0}, 'models': [], 'health': {'deciders': [], 'undecided': {'runs': 0, 'kept': 0, 'fallback': 0}, 'errors': []}, 'comparison': {'before': {'start': None, 'end': None}, 'profiles': [], 'levels': [{'level': level, 'before': {'runs': 0, 'first_pass': {'ok': 0, 'judged': 0}, 'cost_usd': None}, 'after': {'runs': 0, 'first_pass': {'ok': 0, 'judged': 0}, 'cost_usd': None}} for level in LEVELS], 'without_level': {'before': 0, 'after': 0}}}


def payload(value):
    try:
        obj = json.loads(value or '{}')
        return obj if isinstance(obj, dict) else {}
    except (ValueError, TypeError):
        return {}


def profile_model(root, profile):
    try:
        import yaml
        cfg = yaml.safe_load((root / ('config.yaml' if profile in (None, 'default') else 'profiles/' + profile + '/config.yaml')).read_text()) or {}
        model = cfg.get('model')
        return (model.get('default') or model.get('model')) if isinstance(model, dict) else model if isinstance(model, str) else None
    except Exception:
        return None


def read_state(path, start, end):
    for attempt in range(3):
        try:
            with summary.ro(path) as db:
                rows = db.execute("SELECT * FROM sessions WHERE source='kanban' AND started_at>=? AND started_at<?", (start, end)).fetchall()
                usage = db.execute("SELECT u.* FROM session_model_usage u JOIN sessions s ON s.id=u.session_id WHERE s.source='kanban' AND s.started_at>=? AND s.started_at<?", (start, end)).fetchall()
                return rows, usage
        except sqlite3.OperationalError:
            if attempt == 2:
                raise
            time.sleep(1.5)


def error_causes(event):
    errors = event.get('errors')
    text = '\n'.join(str(e) for e in errors) if isinstance(errors, list) else str(event.get('reason') or '')
    # Prefixes in legacy reasons can precede the first decider. Only named deciders are retained.
    found = re.findall(r'(?i)(?:^|[;\n])\s*(?:fallback[^;\n]*?:\s*|profile model kept[^;\n]*?:\s*)?(imajev|jev):\s*(.*?)(?=;\s*(?:imajev|jev):|\n|$)', text)
    result = []
    for decider, detail in found:
        d = detail.lower()
        cause = 'confiance' if 'below' in d else 'transport' if 'transport_failed' in d or 'oserror' in d else 'delai' if 'timeout' in d else 'reponse' if 'invalid_answer' in d else 'autre'
        result.append((decider.lower(), cause))
    return set(result)


def calculate_base(days, root=None):
    root = Path(root or summary.root_path()); result = empty(days); result['warming'] = False
    start, now = result['period']['start'], result['period']['end']; errors = result['errors']
    boards = []
    since = None
    for path in sorted((root/'kanban/boards').glob('*/kanban.db')):
        if path.parent.name.startswith('_'): continue
        try:
            for attempt in range(3):
                try:
                    with summary.ro(path) as db:
                        runs = [dict(x) for x in db.execute('SELECT r.*, t.title, t.workspace_path, t.workspace_kind FROM task_runs r JOIN tasks t ON t.id=r.task_id ORDER BY r.id')]
                        events = [dict(x) for x in db.execute("SELECT id,run_id,kind,payload,created_at FROM task_events WHERE kind IN ('model_routed','blocked','block_loop_detected') ORDER BY id")]
                    break
                except sqlite3.OperationalError:
                    if attempt == 2: raise
                    time.sleep(1.5)
            routed = {}; blocks = {}
            for e in events:
                data = payload(e['payload'])
                if e['kind'] == 'model_routed':
                    if data.get('decider') != 'release':
                        since = min(since, e['created_at']) if since is not None else e['created_at']
                    routed[e['run_id']] = data
                else:
                    blocks[e['run_id']] = data
            boards.append((path.parent.name, runs, routed, blocks))
        except Exception:
            errors.append('Base Kanban illisible : ' + str(path))
    result['since'] = since
    before_start = since-days*86400 if since is not None else start-days*86400
    lower = min(start, before_start) - 3600
    paths = [root/'state.db'] + sorted((root/'profiles').glob('*/state.db'))
    sessions = {}; by_identity = collections.defaultdict(dict); usage = collections.defaultdict(list)
    core.PRICING_ERRORS.clear()
    for path in (p for p in paths if p.exists()):
        try:
            rows, uses = read_state(path, lower, now)
            profile = path.parent.name if path.parent != root else 'default'
            for row in rows:
                s = dict(row); s['_path'] = path; s['profile'] = profile
                if s.get('model'): s['model'] = summary.model_name(s['model'])
                key = (str(path), s['id']); sessions[key] = s
                for field in ('cwd', 'title'):
                    if s.get(field): by_identity[(profile, field, s[field])][key] = s
            for row in uses:
                u = dict(row); usage[(str(path), u['session_id'])].append(u)
        except Exception:
            errors.append('Base de sessions illisible : ' + str(path))
    projects = core.hermes_projects(root); resolve = core.session_project_resolver(sessions, projects)
    th = summary.thresholds(root); settings = {f'{k}_{suffix}': th[k][i] for k in th for i, suffix in enumerate(('low', 'high'))}
    profile_models = {}; all_rows = []
    for board, runs, routed, blocks in boards:
        cards = collections.defaultdict(list)
        for r in runs:
            if r.get('started_at') is None or r['started_at'] >= now: continue
            ev = routed.get(r['id']); ev = ev if ev and ev.get('decider') != 'release' else None
            b = blocks.get(r['id'], {})
            candidates = {}
            for field, value in (('cwd', r.get('workspace_path')), ('title', r.get('title'))):
                if value: candidates.update(by_identity.get((r.get('profile'), field, value), {}))
            match = core.link_kanban_session(dict(r, cwd=r.get('workspace_path')), list(candidates.values())) if r['started_at'] >= lower else None
            status = core.issue(r, b, match)
            model = ev.get('model') if ev else match.get('model') if match else None
            profile = r.get('profile')
            if profile not in profile_models:
                profile_models[profile] = profile_model(root, profile)
            pm = model if ev and ev.get('decider') == 'none' and not str(ev.get('reason') or '').startswith('fallback') else profile_models[profile]
            rows = usage.get((str(match['_path']), match['id']), []) if match else []
            actuals = [summary.price_usage(summary.model_name(u.get('model')), u.get('billing_provider'), u)['api_equivalent_usd'] for u in rows]
            actual = sum(x for x in actuals if x is not None) if any(x is not None for x in actuals) else None
            profile_costs = [summary.price_usage(pm, u.get('billing_provider'), u)['api_equivalent_usd'] for u in rows] if pm else []
            pcost = actual if actual is not None and family(pm) == family(model) and pm else sum(profile_costs) if profile_costs and all(x is not None for x in profile_costs) else None
            priced = actual is not None and pcost is not None and all(x is not None for x in actuals)
            level = None
            if match:
                minutes = max(0, ((match.get('ended_at') or now)-match['started_at'])/60)
                level = core.complexity(match.get('tool_call_count') or 0, minutes, match.get('api_call_count') or 0, settings)
            project = resolve((str(match['_path']), match['id'])) if match else core.project_name(r.get('workspace_path'), projects)
            reason = str(ev.get('reason') or '') if ev else ''
            conf = re.search(r'\bp=([0-9]+(?:\.[0-9]+)?)', reason)
            item = dict(run=r, board=board, event=ev, model=family(model), version=summary.model_name(model) if model else None, profile_model=family(pm), issue=status, project=project, level=level, actual=actual, priced=priced, profile_cost=pcost if priced else None, saving=pcost-actual if priced else None, confidence=float(conf.group(1)) if conf else None, causes=error_causes(ev) if ev else set(), detail=(str(b.get('reason') or r.get('error') or '').strip() or None), first=None, rescued_by=None, rescued_ok=None)
            item['usage'] = rows
            cards[r['task_id']].append(item)
            all_rows.append(item)
        for card in cards.values():
            judged = [x for x in card if x['issue'] in ('reussi', 'echec')]
            if judged:
                first = judged[0]; first['first'] = first['issue'] == 'reussi' and not ((first['run'].get('outcome') or first['run'].get('status')) == 'review_requested' and len(judged)>1 and (judged[1]['run'].get('outcome') or judged[1]['run'].get('status')) == 'changes_requested')
            for i, row in enumerate(card):
                if row['issue'] != 'echec' or row['model'] not in RANK: continue
                for later in card[i+1:]:
                    if later['model'] in RANK and RANK[later['model']] > RANK[row['model']]:
                        row['rescued_by'] = later['model']; row['rescued_ok'] = later['issue'] == 'reussi'; break
                    if later['issue'] == 'reussi': break
    if core.PRICING_ERRORS: errors.append(summary.PRICING_ERROR)
    return {'meta': result, 'rows': all_rows}


def failure_summary(row):
    out = row['run'].get('outcome') or row['run'].get('status')
    detail = row['detail'] or ''
    if out == 'blocked': return detail[:200] or 'Blocage sans motif'
    text = detail.lower()
    if out == 'timed_out': return 'Délai dépassé'
    if 'budget exhausted' in text: return 'Budget d’itérations épuisé'
    if 'protocol violation' in text or 'without calling kanban_complete' in text: return 'Terminé sans rendre la carte'
    if 'gateway' in text: return 'Passerelle Hermes indisponible'
    if out in ('gave_up', 'spawn_failed'): return 'Lancement impossible'
    return 'Processus interrompu par l’hôte'


def matrix_verdicts(rows):
    cells = {}
    for r in rows:
        if not r['level'] or not r['model']: continue
        cell = cells.setdefault((r['level'], r['model']), {'level': r['level'], 'model': r['model'], 'versions': [], 'runs': 0, 'ok': 0, 'judged': 0, 'environment': 0, 'cost_usd': None, 'cost_total_usd': None, 'runs_priced': 0})
        cell['runs'] += 1
        if r['version'] and r['version'] not in cell['versions']: cell['versions'].append(r['version'])
        if r['first'] is not None:
            cell['judged'] += 1; cell['ok'] += int(r['first'])
        cell['environment'] += r['issue'] == 'environnement'
        if r['actual'] is not None:
            cell['runs_priced'] += 1; cell['cost_total_usd'] = (cell['cost_total_usd'] or 0) + r['actual']
    for cell in cells.values():
        cell['versions'].sort()
        if cell['runs_priced']: cell['cost_usd'] = cell['cost_total_usd'] / cell['runs_priced']
    matrix = sorted(cells.values(), key=lambda c: (LEVELS.index(c['level']), c['model']))
    verdicts = []
    for level in LEVELS:
        candidates = [c for c in matrix if c['level'] == level and c['judged'] >= 20 and c['cost_usd'] is not None]
        if not candidates:
            verdicts.append({'level': level, 'model': None, 'ok': 0, 'judged': 0, 'cost_usd': None, 'compared': None, 'reason': 'donnees_minces'}); continue
        best = max(c['ok']/c['judged'] for c in candidates)
        winner = min((c for c in candidates if c['ok']/c['judged'] >= best - .05), key=lambda c: (c['cost_usd'], c['model']))
        other = max(candidates, key=lambda c: c['cost_total_usd'])
        compared = {k: other[k] for k in ('model', 'ok', 'judged', 'cost_usd')} if other is not winner else None
        verdicts.append({'level': level, **{k: winner[k] for k in ('model', 'ok', 'judged', 'cost_usd')}, 'compared': compared, 'reason': 'seul_mesure' if len(candidates) == 1 else 'moins_cher'})
    return matrix, verdicts


def summarise(base, project=None):
    result = json.loads(json.dumps(base['meta'])); rows = [r for r in base['rows'] if project is None or r['project'] == project]
    start = result['period']['start']; now = result['period']['end']; since = result['since']; days = result['period']['days']
    current = [r for r in rows if r['event'] and start <= r['run']['started_at'] < now]
    result['matrix'], result['verdicts'] = matrix_verdicts([r for r in rows if start <= r['run']['started_at'] < now])
    result['runs'] = len(current); flows = {}; models = {}; deciders = {}; health_errors = collections.Counter(); points = {}
    saving = result['saving']; fp = result['first_pass']
    for r in current:
        result['issues'][r['issue']] += 1
        f = flows.setdefault((r['profile_model'], r['model']), {'profile_model': r['profile_model'], 'model': r['model'], 'runs': 0, 'issues': dict.fromkeys(ISSUES, 0)})
        f['runs'] += 1; f['issues'][r['issue']] += 1
        m = models.setdefault(r['model'], {'model': r['model'], 'versions': [], 'runs': 0, 'issues': dict.fromkeys(ISSUES, 0), 'first_pass': {'ok': 0, 'judged': 0}, 'rescued': 0, 'rescued_ok': 0, 'cost_usd': None, 'saving_usd': None, 'runs_unpriced': 0, 'failed': []})
        m['runs'] += 1; m['issues'][r['issue']] += 1
        if r['version'] and r['version'] not in m['versions']: m['versions'].append(r['version'])
        if r['actual'] is not None: m['cost_usd'] = (m['cost_usd'] or 0) + r['actual']
        if r['first'] is not None:
            for x in (fp, m['first_pass']): x['judged'] += 1; x['ok'] += int(r['first'])
        rescued = r['rescued_by'] is not None
        if rescued: m['rescued'] += 1; m['rescued_ok'] += int(bool(r['rescued_ok']))
        if r['issue'] in ('echec', 'environnement'):
            run = r['run']; m['failed'].append({'board': r['board'], 'task_id': run['task_id'], 'title': run.get('title'), 'project': r['project'], 'profile': run.get('profile'), 'started_at': run['started_at'], 'outcome': run.get('outcome') or run.get('status'), 'detail': r['detail'], 'cause': 'modele' if r['issue'] == 'echec' else 'environnement', 'summary': failure_summary(r), 'decider': r['event'].get('decider'), 'reason': r['event'].get('reason'), 'confidence': r['confidence'], 'rescued_by': r['rescued_by'], 'rescued_ok': r['rescued_ok']})
        if r['priced']:
            saving['runs_priced'] += 1
            for key, value in (('saving_usd', r['saving']), ('actual_usd', r['actual']), ('profile_usd', r['profile_cost']), ('net_usd', -r['actual'] if rescued else r['saving'])): saving[key] = (saving[key] or 0) + value
            m['saving_usd'] = (m['saving_usd'] or 0) + r['saving']
        else: saving['runs_unpriced'] += 1; m['runs_unpriced'] += 1
        decider = r['event'].get('decider')
        if decider == 'none':
            u = result['health']['undecided']; u['runs'] += 1; u['fallback' if str(r['event'].get('reason') or '').startswith('fallback') else 'kept'] += 1
        elif decider:
            d = deciders.setdefault(decider, {'decider': decider, 'runs': 0, '_conf': []}); d['runs'] += 1
            if r['confidence'] is not None: d['_conf'].append(r['confidence'])
        health_errors.update(r['causes'])
        when = dt.datetime.fromtimestamp(r['run']['started_at'], summary.PARIS)
        bucket = when.replace(minute=0, second=0, microsecond=0) if days == 1 else when.replace(hour=0, minute=0, second=0, microsecond=0)
        p = points.setdefault(bucket.timestamp(), [None, 0, 0, 0])
        if r['saving'] is not None: p[0] = (p[0] or 0) + r['saving']
        p[1] += r['issue'] == 'echec'; p[2] += rescued; p[3] += r['issue'] == 'environnement'
    result['flows'] = sorted(flows.values(), key=lambda f: -f['runs']); result['models'] = sorted(models.values(), key=lambda m: -m['runs'])
    for m in result['models']: m['versions'].sort(); m['failed'].sort(key=lambda f: -f['started_at'])
    for d in deciders.values():
        conf = d.pop('_conf'); d.update(confidence_median=statistics.median(conf) if conf else None, confidence_min=min(conf) if conf else None)
    result['health']['deciders'] = list(deciders.values()); result['health']['errors'] = [{'decider': d, 'cause': c, 'runs': n} for (d,c),n in sorted(health_errors.items())]
    total = [None, 0, 0, 0]
    for stamp, v in sorted(points.items()):
        if v[0] is not None: total[0] = (total[0] or 0) + v[0]
        total[1] += v[1]; total[2] += v[2]; total[3] += v[3]
        result['points'].append([stamp, *total])
    profiles = sorted({r['run'].get('profile') for r in current if r['run'].get('profile') is not None})
    comp = result['comparison']; comp['profiles'] = profiles
    if since is not None:
        comp['before'] = {'start': since-days*86400, 'end': since}
        before = [r for r in rows if r['run'].get('profile') in profiles and since-days*86400 <= r['run']['started_at'] < since]
        # The comparison measures first judged runs inside each window, including unrouted runs.
        firsts = {'before': {}, 'after': {}}
        for label, group in (('before', before), ('after', [r for r in rows if start <= r['run']['started_at'] < now])):
            for r in group:
                if r['issue'] in ('reussi', 'echec'): firsts[label].setdefault((r['board'], r['run']['task_id']), []).append(r)
        for levelrow in comp['levels']:
            for label, group in (('before', before), ('after', current)):
                group = [r for r in group if r['level'] == levelrow['level']]; cell = levelrow[label]; cell['runs'] = len(group)
                amounts = [r['actual'] for r in group if r['actual'] is not None]; cell['cost_usd'] = sum(amounts)/len(amounts) if amounts else None
                for r in group:
                    seq = firsts[label].get((r['board'], r['run']['task_id']), []); judged = None
                    if seq and seq[0] is r:
                        judged = r['issue'] == 'reussi' and not ((r['run'].get('outcome') or r['run'].get('status')) == 'review_requested' and len(seq)>1 and (seq[1]['run'].get('outcome') or seq[1]['run'].get('status')) == 'changes_requested')
                    if judged is not None: cell['first_pass']['judged'] += 1; cell['first_pass']['ok'] += int(judged)
        comp['without_level'] = {'before': sum(r['level'] is None for r in before), 'after': sum(r['level'] is None for r in current)}
    return result


def calculate(days, root=None):
    return summarise(calculate_base(days, root))


def get_cached(days, project=None):
    root = summary.root_path(); key = (str(root), days); now = time.time()
    with LOCK:
        record = CACHE.get(key); stale = not record or now-record[0] > 180
        if stale and key not in WORKING:
            WORKING.add(key)
            def work():
                try:
                    value = calculate_base(days, root)
                    with LOCK:
                        old = CACHE.get(key)
                        if not old or not value['meta']['errors'] or old[1]['meta']['errors']:
                            CACHE[key] = (time.time(), value)
                finally:
                    with LOCK: WORKING.discard(key)
            threading.Thread(target=work, daemon=True, name='metrics-routing').start()
    try:
        settings = json.loads((summary.cache_path(root).parent / 'router-settings.json').read_text())
    except (OSError, ValueError):
        settings = None
    if record:
        result = summarise(record[1], project); result['warming'] = stale
    else:
        result = empty(days)
    result['settings'] = settings
    return result