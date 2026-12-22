"""Read-only aggregation (API contract "1"). Usage is assigned to the period of session start, not last activity."""
import collections
import contextlib
import datetime as dt
import json
import logging
import math
import os
import re
import sqlite3
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zoneinfo import ZoneInfo

try:
    from . import hm_core
    from .hm_events import root_path
except ImportError:
    import hm_core
    from hm_events import root_path

CONTRACT = '1'
BUCKETS = hm_core.BUCKETS
TASK_COLUMNS = ['kind', 'profile', 'title', 'model', 'level', 'started_at', 'ended_at', 'running', 'active_s', 'tokens', 'cost_usd', 'project', 'board', 'card_id', 'session_id', 'tool_calls', 'api_calls']
# Only what the calculations read: a session row also holds the whole system prompt.
SESSION_COLUMNS = ('id', 'source', 'parent_session_id', 'started_at', 'ended_at', 'last_activity_at', 'title', 'model', 'cwd', 'git_repo_root', 'project_id', 'profile_name', 'tool_call_count', 'api_call_count')
PRICING_ERROR = 'Hermes price table unavailable: costs are not calculated'
HISTORY_S = 370 * 86400  # parents of the period's sessions can be much older than the period
RECENT_S = 600
STALE_S = 180
RETRY_S = 30
READ_RETRY_S = 1.5
READERS = 8
CALL_BUCKET_S = 300

LOCK = threading.Lock()
WORKING = set()
FAILURES = {}
CACHE_INIT = threading.Lock()
TURN_LOCK = threading.Lock()
logger = logging.getLogger(__name__)


def refresh(working, lock, kind, key, name, job):
    with lock:
        failed = FAILURES.get((kind, key))
        if key in working or (failed and time.time() - failed[0] < RETRY_S):
            return
        working.add(key)

    def work():
        try:
            job()
        except Exception as error:
            logger.exception('hermes-metrics: %s calculation failed', kind)
            with lock:
                FAILURES[(kind, key)] = (time.time(), f'The calculation failed ({type(error).__name__}: {error}). Retrying automatically.')
        else:
            with lock:
                FAILURES.pop((kind, key), None)
        finally:
            with lock:
                working.discard(key)

    threading.Thread(target=work, daemon=True, name=name).start()


def response(value, kind, key, lock):
    with lock:
        failure = FAILURES.get((kind, key))
    message = failure[1] if failure else None
    result = dict(value, failure=message, errors=list(value.get('errors', [])))
    if message:
        result['errors'].append(message)
    return result


def log_cache_error(error):
    if isinstance(error, FileNotFoundError) or isinstance(error, sqlite3.OperationalError) and 'no such table' in str(error):
        return
    logger.exception('hermes-metrics: cannot read cache')


def cache_path(root):
    return Path(os.getenv('HERMES_METRICS_CACHE_DIR') or Path(root) / 'plugin-data/hermes-metrics') / 'cache.db'


def ro(path):
    """`with ro(path) as db:` closes the connection on exit."""
    return contextlib.closing(hm_core.open_ro(path))


def cache(root):
    """A cache connection; the caller closes it. Autocommit: an open transaction would lock out the other periods."""
    path = cache_path(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=30, isolation_level=None)
    try:
        db.execute('PRAGMA busy_timeout=30000')
        # Switching a new file to WAL reports "locked" without waiting for the busy timeout: serialise and retry.
        with CACHE_INIT:
            for attempt in range(100):
                try:
                    db.execute('PRAGMA journal_mode=WAL')
                    db.execute('PRAGMA synchronous=NORMAL')
                    db.executescript(
                        'DROP TABLE IF EXISTS turns; DROP TABLE IF EXISTS turns_v2; DROP TABLE IF EXISTS kpis; DROP TABLE IF EXISTS activities;'
                        'CREATE TABLE IF NOT EXISTS turns_v3 (path TEXT, session_id TEXT, activity REAL, data TEXT, PRIMARY KEY(path,session_id));'
                        'CREATE TABLE IF NOT EXISTS summaries (days INTEGER PRIMARY KEY, ts REAL, data TEXT);'
                        'CREATE TABLE IF NOT EXISTS insights (days INTEGER PRIMARY KEY, ts REAL, data TEXT);')
                    break
                except sqlite3.OperationalError as error:
                    if 'locked' not in str(error) or attempt == 99:
                        raise
                    time.sleep(.05)
    except BaseException:
        db.close()
        raise
    return db


def read_config(root):
    import yaml
    return yaml.safe_load((Path(root) / 'config.yaml').read_text()) or {}


def zone(root):
    try:
        configured = read_config(root).get('timezone')
    except Exception:
        configured = None
    try:
        target = os.readlink('/etc/localtime')
        local = target.split('zoneinfo/', 1)[1] if 'zoneinfo/' in target else None
    except OSError:
        local = None
    for name in (os.getenv('HERMES_TIMEZONE'), configured, os.getenv('TZ'), local, 'UTC'):
        if isinstance(name, str) and name:
            try:
                return ZoneInfo(name)
            except (ValueError, KeyError):
                pass
    return ZoneInfo('UTC')


def thresholds(root):
    try:
        values = read_config(root)['plugins']['entries']['hermes-metrics']['settings']
    except Exception:
        values = {}
    result = {}
    for key, defaults in hm_core.DEFAULT_THRESHOLDS.items():
        pair = []
        for suffix, default in zip(('medium', 'high'), defaults):
            value = values.get(f'{key}_{suffix}') if isinstance(values, dict) else None
            pair.append(value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else default)
        result[key] = pair
    return result


def model_name(model):
    # "[1m]" marks the 1M-context variant of the same model: one model, one row.
    return re.sub(r'\[1m\]$', '', model or '', flags=re.I) or 'unknown'


def no_calls():
    return {'since': None, 'bucket_s': CALL_BUCKET_S, 'models': [], 'points': []}


def period_start(days, now, tz):
    """The usage facts are stored per local hour: starting on one keeps the totals of both payloads equal."""
    start = now - days * 86400
    return start - (start + dt.datetime.fromtimestamp(start, tz).utcoffset().total_seconds()) % 3600


def empty(days, root):
    now = time.time()
    tz = zone(root)
    return {'contract': CONTRACT, 'generated_at': now, 'warming': True, 'failure': None, 'errors': [], 'timezone': tz.key,
            'period': {'days': days, 'start': period_start(days, now, tz), 'end': now}, 'thresholds': thresholds(root),
            'overview': {'tokens': dict.fromkeys(('total',) + BUCKETS), 'cost_usd': None, 'tasks': None},
            'models': [], 'levels_total': dict.fromkeys(hm_core.LEVELS), 'projects': [],
            'task_columns': TASK_COLUMNS[:], 'tasks': [], 'calls': no_calls()}


def read_base(path, since, now, attempts=3):
    """(sessions, usage rows) as dicts for sessions started in [since, now)."""
    # The gateway writes to these bases constantly; a long read can meet a busy WAL. Retry before giving up.
    for attempt in range(attempts):
        try:
            with ro(path) as db:
                present = hm_core.columns(db, 'sessions')
                names = ','.join(c for c in SESSION_COLUMNS if c in present)
                rows = db.execute(f'SELECT {names} FROM sessions WHERE started_at >= ? AND started_at < ?', (since, now)).fetchall()
                usage = db.execute('SELECT u.*, s.started_at FROM session_model_usage u JOIN sessions s ON s.id=u.session_id WHERE s.started_at >= ? AND s.started_at < ?', (since, now)).fetchall()
                return [dict(r) for r in rows], [dict(r) for r in usage]
        except sqlite3.OperationalError:
            if attempt == attempts - 1:
                raise
            time.sleep(READ_RETRY_S)


def read_session(db, session):
    """What the tasks need from one session's messages: a sub-agent's title and end, else its turns."""
    sid = session['id']
    if session.get('source') == 'subagent':
        first = db.execute("SELECT content FROM messages WHERE session_id=? AND role='user' ORDER BY timestamp,id LIMIT 1", (sid,)).fetchone()
        end = db.execute("SELECT max(timestamp) FROM messages WHERE session_id=? AND role IN ('assistant','tool')", (sid,)).fetchone()[0]
        return {'title': hm_core.subagent_title(session.get('title'), first[0] if first else None), 'end': end}
    rows = db.execute('SELECT role,timestamp FROM messages WHERE session_id=? ORDER BY timestamp,id', (sid,))
    return {'turns': hm_core.extract_turns(rows)}


def session_details(c, sessions):
    """{(path, id): read_session() result} for (path, session) pairs. An unreadable session is left out."""
    found, missing = {}, []
    local = threading.local()
    opened = []

    def read(item):
        path, session, key, activity = item
        for attempt in range(3):
            try:
                connections = local.__dict__.setdefault('connections', {})
                if path not in connections:
                    connections[path] = hm_core.open_ro(path, check_same_thread=False)
                    opened.append(connections[path])
                return key, activity, read_session(connections[path], session)
            except Exception as error:
                if attempt == 2 or not isinstance(error, sqlite3.OperationalError) or 'no such' in str(error):
                    logger.exception('hermes-metrics: cannot read the messages of session %s in %s', session['id'], path)
                    return key, activity, None
                time.sleep(READ_RETRY_S)

    # Periods overlap: the second calculation waits, then finds the sessions already cached.
    with TURN_LOCK:
        for path, session in sessions:
            key = (str(path), session['id'])
            activity = session.get('last_activity_at') or session.get('ended_at')
            row = c.execute('SELECT activity,data FROM turns_v3 WHERE path=? AND session_id=?', key).fetchone()
            if row and activity is not None and row[0] == activity:
                found[key] = json.loads(row[1])
            else:
                missing.append((path, session, key, activity))
        if not missing:
            return found
        try:
            with ThreadPoolExecutor(READERS, thread_name_prefix='metrics-reader') as pool:
                results = list(pool.map(read, missing))
        finally:
            for db in opened:
                db.close()
        fresh = [(*key, activity, json.dumps(data)) for key, activity, data in results if data is not None]
        c.execute('BEGIN IMMEDIATE')
        try:
            c.executemany('INSERT OR REPLACE INTO turns_v3 VALUES (?,?,?,?)', fresh)
            c.execute('COMMIT')
        except BaseException:
            c.execute('ROLLBACK')
            raise
        found.update({key: data for key, _, data in results if data is not None})
    return found


def recorded_calls(root, start, end):
    """Tokens per model in 5-minute buckets, from the exact call times in events.db."""
    result = no_calls()
    events = Path(root) / 'plugin-data/hermes-metrics/events.db'
    if not events.exists():
        return result
    buckets = collections.defaultdict(collections.Counter)
    with ro(events) as db:
        if not hm_core.columns(db, 'calls'):
            return result
        result['since'] = db.execute('SELECT min(ts) FROM calls').fetchone()[0]
        for row in db.execute('SELECT ts,model,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens FROM calls WHERE ts>=? AND ts<?', (start, end)):
            stamp = math.floor(row['ts'] / CALL_BUCKET_S) * CALL_BUCKET_S
            buckets[stamp][model_name(row['model'])] += sum(row[k + '_tokens'] or 0 for k in BUCKETS)
    totals = sum(buckets.values(), collections.Counter())
    models = sorted({m for row in buckets.values() for m in row}, key=lambda m: (-totals[m], m))
    result.update(models=models, points=[[t, [buckets[t].get(m) for m in models]] for t in sorted(buckets)])
    return result


def total_cost(amounts):
    """Unpriced amounts are left out of a sum, never allowed to blank it; None when nothing is priced."""
    priced = [x for x in amounts if x is not None]
    return sum(priced) if priced else None


def calculate(days, root=None):
    root = Path(root or root_path())
    result = empty(days, root)
    result['warming'] = False
    now, start = result['period']['end'], result['period']['start']
    limits, errors = result['thresholds'], result['errors']
    hm_core.PRICING_ERRORS.clear()
    index = hm_core.project_index(root)

    states = [p for p in [root / 'state.db'] + sorted((root / 'profiles').glob('*/state.db')) if p.exists()]
    sessions, usage, readable = {}, [], 0
    for path in states:
        profile = 'default' if path.parent == root else path.parent.name
        try:
            rows, uses = read_base(path, now - HISTORY_S, now)
        except Exception:
            logger.exception('hermes-metrics: cannot read %s', path)
            errors.append('Unreadable session database: ' + str(path))
            continue
        readable += 1
        for s in rows:
            sessions[(str(path), s['id'])] = dict(s, profile=profile, _path=path)
        usage += [((str(path), u['session_id']), u) for u in uses if u['started_at'] >= start]
    project_of = hm_core.session_project_resolver(sessions, index)

    totals = collections.Counter()
    models, spent = {}, {}
    project_tokens, project_costs = collections.Counter(), collections.defaultdict(list)
    for key, u in usage:
        model = model_name(u.get('model'))
        provider = u.get('billing_provider') or None
        counts = {k: int(u.get(k + '_tokens') or 0) for k in BUCKETS}
        price = hm_core.price_usage(model, provider, u)
        cost = price['cost_usd']
        totals.update(counts)
        m = models.setdefault((model, provider, price['billing']), {'sessions': set(), 'calls': 0, 'tokens': collections.Counter(), 'costs': []})
        m['sessions'].add(key)
        m['calls'] += u.get('api_call_count') or 0
        m['tokens'].update(counts)
        m['costs'].append(cost)
        total = sum(counts.values())
        name = project_of(key)
        project_tokens[name] += total
        project_costs[name].append(cost)
        known = spent.setdefault(key, [0, None])
        known[0] += total
        if cost is not None:
            known[1] = (known[1] or 0) + cost

    for (model, provider, billing), m in models.items():
        tokens = {k: m['tokens'][k] for k in BUCKETS}
        tokens['total'] = sum(tokens.values())
        result['models'].append({'model': model, 'provider': provider, 'billing': billing, 'sessions': len(m['sessions']), 'calls': m['calls'],
                                 'tokens': tokens, 'cost_usd': total_cost(m['costs']), 'pricing_known': all(x is not None for x in m['costs'])})
    result['models'].sort(key=lambda m: (-m['tokens']['total'], m['model']))

    tasks = []

    def add_task(**task):
        if not start <= task['started_at'] < now:
            return
        for field in ('started_at', 'ended_at', 'active_s'):
            if task[field] is not None:
                task[field] = round(task[field])
        if task['cost_usd'] is not None:
            task['cost_usd'] = round(task['cost_usd'], 4)
        task['title'] = hm_core.clip_title(task['title'])
        tasks.append(task)

    def session_task(key, s, **fields):
        """A task made of a whole session (or a part of it, given in fields)."""
        tokens, cost = spent.get(key, (None, None))
        base = {'kind': 'chat', 'profile': s['profile'], 'title': s.get('title'), 'model': model_name(s['model']) if s.get('model') else None,
                'level': None, 'started_at': s['started_at'], 'ended_at': s.get('ended_at'), 'running': False, 'active_s': None,
                'tokens': tokens, 'cost_usd': cost, 'project': project_of(key), 'board': None, 'card_id': None, 'session_id': s['id'],
                'tool_calls': s.get('tool_call_count'), 'api_calls': s.get('api_call_count')}
        return dict(base, **fields)

    def level(tools, seconds, calls):
        return hm_core.complexity(tools, (seconds or 0) / 60, calls, limits)

    period = {key: s for key, s in sessions.items() if s['started_at'] >= start}
    wanted = [(s['_path'], s) for s in period.values() if s.get('source') not in ('kanban', 'cron')]
    details = {}
    if wanted:
        with contextlib.closing(cache(root)) as c:
            details = session_details(c, wanted)
    unreadable = len(wanted) - len(details)
    if unreadable:
        errors.append(f'Messages of {unreadable} session(s) could not be read: each is shown as one task. Their tokens and costs are counted.')

    for key, s in period.items():
        source = s.get('source')
        if source in ('kanban', 'cron'):
            continue
        detail = details.get(key)
        ended = s.get('ended_at')
        if source == 'subagent':
            last = s.get('last_activity_at') or (detail or {}).get('end') or s['started_at']
            running = not ended and now - last < RECENT_S
            end = None if running else ended or (detail or {}).get('end')
            seconds = now - s['started_at'] if running else end - s['started_at'] if end else None
            title = detail['title'] if detail else hm_core.subagent_title(s.get('title'), None)
            add_task(**session_task(key, s, kind='subagent', title=title, ended_at=end, running=running,
                                    active_s=max(0, seconds) if seconds is not None else None,
                                    level=level(s.get('tool_call_count'), seconds, s.get('api_call_count'))))
            continue
        if detail is None:
            add_task(**session_task(key, s, level=level(s.get('tool_call_count'), None, s.get('api_call_count'))))
            continue
        turns = detail['turns']
        calls = sum(t['model_calls'] for t in turns)
        tokens, cost = spent.get(key, (None, None))
        for i, turn in enumerate(turns):
            # No per-message token counters: distribute by the share of assistant messages.
            share = turn['model_calls'] / calls if calls else None
            last_turn = i == len(turns) - 1
            activity = s.get('last_activity_at') or turn['ended_at'] or turn['started_at']
            running = last_turn and not ended and now - activity < RECENT_S
            add_task(**session_task(
                key, s, started_at=turn['started_at'], running=running,
                ended_at=None if running else turn['ended_at'] or (ended if last_turn else None),
                active_s=turn['active_s'], tool_calls=turn['tool_calls'], api_calls=turn['model_calls'],
                level=level(turn['tool_calls'], turn['active_s'], turn['model_calls']),
                tokens=round(tokens * share) if tokens is not None and share is not None else None,
                cost_usd=cost * share if cost is not None and share is not None else None))

    by_cwd, by_title = collections.defaultdict(list), collections.defaultdict(list)
    for s in period.values():
        if s.get('source') == 'kanban':
            if s.get('cwd'):
                by_cwd[(s['profile'], s['cwd'])].append(s)
            if s.get('title'):
                by_title[(s['profile'], s['title'])].append(s)
    for board, path in hm_core.kanban_boards(root):
        try:
            with ro(path) as db:
                project_id = 't.project_id' if 'project_id' in hm_core.columns(db, 'tasks') else 'NULL'
                runs = [dict(r) for r in db.execute(
                    f'SELECT r.task_id, r.profile, r.status, r.outcome, r.started_at, r.ended_at, t.title, t.workspace_path, {project_id} AS project_id '
                    'FROM task_runs r JOIN tasks t ON t.id=r.task_id WHERE r.started_at>=? AND r.started_at<?', (start, now))]
        except Exception:
            logger.exception('hermes-metrics: cannot read %s', path)
            errors.append('Unreadable Kanban database: ' + str(path))
            continue
        for run in runs:
            # A quota wall or an operator reclaim is not work by the model: the card is requeued and runs again.
            if (run['outcome'] or run['status']) in ('rate_limited', 'reclaimed'):
                continue
            candidates = by_cwd.get((run['profile'], run['workspace_path']), []) if run['workspace_path'] else []
            titles = by_title.get((run['profile'], run['title']), []) if run['title'] else []
            seen = {id(s) for s in candidates}
            candidates = candidates + [s for s in titles if id(s) not in seen]
            match = hm_core.link_kanban_session(dict(run, cwd=run['workspace_path']), candidates)
            # A card closed by hand leaves a run of no duration that no agent worked on.
            if not match and run['ended_at'] is not None and run['ended_at'] - run['started_at'] < 5:
                continue
            key = (str(match['_path']), match['id']) if match else None
            running = run['ended_at'] is None
            seconds = max(0, (now if running else run['ended_at']) - run['started_at'])
            project = project_of(key) if match else 'No folder'
            if project == 'No folder':
                project = index['by_id'].get(run['project_id']) or hm_core.project_name(run['workspace_path'], index)
            fields = {'kind': 'card', 'profile': run['profile'], 'title': run['title'], 'started_at': run['started_at'],
                      'ended_at': run['ended_at'], 'running': running, 'active_s': seconds, 'project': project,
                      'board': board, 'card_id': run['task_id']}
            if match:
                add_task(**session_task(key, match, **fields, level=level(match.get('tool_call_count'), seconds, match.get('api_call_count'))))
            else:
                add_task(**fields, model=None, level=None, tokens=None, cost_usd=None, session_id=None, tool_calls=None, api_calls=None)

    tasks.sort(key=lambda t: t['started_at'])
    result['tasks'] = [[t[column] for column in TASK_COLUMNS] for t in tasks]

    rows = {}

    def project_row(name):
        return rows.setdefault(name, {'name': name, 'hermes_project': name in index['names'], 'cost_usd': 0, 'tokens': 0, 'tasks': 0,
                                      'levels': dict.fromkeys(hm_core.LEVELS, 0)})

    for name in index['names']:
        project_row(name)
    for name, tokens in project_tokens.items():
        row = project_row(name)
        row['tokens'] = tokens
        row['cost_usd'] = total_cost(project_costs[name])
    for task in tasks:
        row = project_row(task['project'])
        row['tasks'] += 1
        if task['level']:
            row['levels'][task['level']] += 1
    result['projects'] = sorted(rows.values(), key=lambda r: (-(r['cost_usd'] or 0), r['name']))
    result['levels_total'] = {x: sum(r['levels'][x] for r in rows.values()) for x in hm_core.LEVELS}

    result['overview'] = {
        'tokens': {'total': sum(totals.values()), **{k: totals[k] for k in BUCKETS}} if readable else result['overview']['tokens'],
        'cost_usd': total_cost(x for m in models.values() for x in m['costs']),
        'tasks': len(tasks)}
    try:
        result['calls'] = recorded_calls(root, start, now)
    except Exception:
        logger.exception('hermes-metrics: cannot read recorded calls')
        errors.append('Recorded calls unavailable')
    if hm_core.PRICING_ERRORS:
        errors.append(PRICING_ERROR)
    return result


def stored_summary(days, root, table='summaries'):
    """(last stored payload of this period or None, whether it is still fresh)."""
    try:
        path = cache_path(root)
        if path.exists():
            with ro(path) as c:
                row = c.execute(f'SELECT ts,data FROM {table} WHERE days=?', (days,)).fetchone()
            if row:
                value = json.loads(row[1])
                if value.get('contract') == CONTRACT:
                    value.pop('held', None)
                    return value, time.time() - row[0] <= STALE_S
    except Exception as error:
        log_cache_error(error)
    return None, False


def store_summary(days, root, value, table='summaries'):
    """Store a payload. The first partial one after a complete one is dropped, in case the error is passing."""
    with contextlib.closing(cache(root)) as c:
        if value['errors']:
            row = c.execute(f'SELECT data FROM {table} WHERE days=?', (days,)).fetchone()
            old = json.loads(row[0]) if row else {}
            if old.get('contract') == CONTRACT and not old.get('errors') and not old.get('held'):
                # Stamped as fresh, so that a lasting error is retried after STALE_S and not on every request.
                value = dict(old, held=True)
        c.execute(f'INSERT OR REPLACE INTO {table} VALUES(?,?,?)', (days, time.time(), json.dumps(value)))


def get_cached(days):
    root = root_path()
    key = (str(root), str(cache_path(root)), days)
    cached, fresh = stored_summary(days, root)
    if not fresh:
        refresh(WORKING, LOCK, 'summary', key, 'metrics-summary', lambda: store_summary(days, root, calculate(days, root)))
    value = dict(cached, warming=not fresh) if cached else empty(days, root)
    return response(value, 'summary', key, LOCK)
