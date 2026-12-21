"""Read-only consumption insights, attributed to session start in Paris."""
import collections
import datetime as dt
import functools
import os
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
PROJECTS = {}
BUCKETS = summary.BUCKETS


@functools.lru_cache(maxsize=1)
def repo_symlinks():
    root = Path.home() / 'repos'
    try:
        with os.scandir(root) as entries:
            return sorted([(os.path.realpath(e.path), e.name) for e in entries if e.is_symlink()], key=lambda x: -len(x[0]))
    except OSError:
        return []


def hermes_projects(root):
    """(real folder, project name) of every native Hermes project, longest folder first."""
    path = Path(root) / 'projects.db'
    try:
        stamp = path.stat().st_mtime
    except OSError:
        return []
    if PROJECTS.get('key') != (str(path), stamp):
        skip = {os.path.realpath(Path.home()), os.path.realpath(Path.home() / 'repos')}
        rows = []
        try:
            with summary.ro(path) as db:
                rows = db.execute('SELECT f.path, p.name FROM project_folders f JOIN projects p ON p.id=f.project_id '
                                  'WHERE p.archived=0 UNION SELECT primary_path, name FROM projects WHERE archived=0 AND primary_path IS NOT NULL').fetchall()
        except Exception:
            rows = []
        folders = {}
        for folder, name in rows:
            real = os.path.realpath(os.path.expanduser(folder))
            if real not in skip:
                folders.setdefault(real, name)
        PROJECTS.update(key=(str(path), stamp), folders=sorted(folders.items(), key=lambda x: -len(x[0])))
    return PROJECTS['folders']


def folder_name(p):
    repos = str(Path.home() / 'repos')
    if p.startswith(repos + os.sep):
        return p[len(repos)+1:].split(os.sep)[0]
    workspace = '/srv/hermes-ssd/workspaces/'
    if p.startswith(workspace):
        return p[len(workspace):].split(os.sep)[0]
    kanban = str(Path.home() / '.hermes/kanban/boards') + os.sep
    if p.startswith(kanban) and '/workspaces/' in p:
        return 'Brouillons Kanban'
    real = os.path.realpath(p)
    for target, name in repo_symlinks():
        if real == target or real.startswith(target + os.sep):
            return name
    return os.path.basename(p) or p


def project_name(path, projects=()):
    """The Hermes project's name (`hermes project list`) for a session folder, else the folder's name."""
    if not path:
        return 'Sans dossier'
    p = os.path.normpath(os.path.expanduser(path))
    if p == str(Path.home() / 'repos'):
        return 'Tous les dépôts'
    workspace = '/srv/hermes-ssd/workspaces/'
    # A card worktree belongs to the canonical repo named by its first folder (~/repos/<repo>).
    real = os.path.realpath(Path.home() / 'repos' / p[len(workspace):].split(os.sep)[0]) if p.startswith(workspace) else os.path.realpath(p)
    for folder, name in projects:
        if real == folder or real.startswith(folder + os.sep):
            return name
    return folder_name(p)


def fr_int(v):
    return format(int(v), ',').replace(',', '\u202f')


def fr_money(v):
    text = f'{v:,.0f}' if abs(v) >= 100 else f'{v:,.2f}'
    return text.replace(',', '\u202f').replace('.', ',') + '\u00a0$'


def fr_pct(v):
    return f'{round(v * 100):d}\u00a0%'


def cheaper_model(model):
    """Same-family model a simple task could run on instead of a high-end one."""
    return 'gpt-6.1-terra' if model.startswith('gpt') else 'claude-sonnet-5-5'


def add_cost(a, b):
    return (a or 0) + b if b is not None else a


COLUMNS = ['day', 'hour', 'model', 'project', 'input', 'output', 'cache_read', 'cache_write', 'cost', 'cost_cache_write', 'sessions']


def empty(days):
    now = time.time()
    return {'period': {'days': days, 'start': now-days*86400, 'end': now}, 'generated_at': now, 'warming': True, 'errors': [], 'facts': {'columns': COLUMNS[:], 'models': [], 'projects': [], 'rows': []}, 'hours_note': "selon l'heure de début de session", 'tasks': [], 'pistes': []}


def aggregate(facts, start, end):
    """Aggregate fact buckets intersecting [start, end), for piste calculations."""
    models = {}; projects = {}
    for day, hour, mi, pi, inp, out, read, write, cost, write_cost, sessions in facts['rows']:
        bucket = dt.datetime.fromtimestamp(day, summary.PARIS).replace(hour=hour).timestamp()
        if bucket >= end or bucket + 3600 <= start:
            continue
        name = facts['models'][mi]; project = facts['projects'][pi]
        m = models.setdefault(name, {'model': name, 'tokens': dict.fromkeys(BUCKETS, 0), 'api_cost_usd': None, 'cost_cache_write_usd': None, '_daily': {}})
        for k, v in zip(('input', 'output', 'cache_read', 'cache_write'), (inp, out, read, write)):
            m['tokens'][k] += v
        m['api_cost_usd'] = add_cost(m['api_cost_usd'], cost)
        m['cost_cache_write_usd'] = add_cost(m['cost_cache_write_usd'], write_cost)
        d = m['_daily'].setdefault(day, [0, None]); d[0] += inp + out + read + write; d[1] = add_cost(d[1], cost)
        p = projects.setdefault(project, {'project': project, 'tokens': 0, 'api_cost_usd': None, 'sessions': 0})
        p['tokens'] += inp + out + read + write; p['sessions'] += sessions; p['api_cost_usd'] = add_cost(p['api_cost_usd'], cost)
    for m in models.values():
        t = m['tokens']; t['total'] = sum(t.values()); denom = t['input'] + t['cache_write'] + t['cache_read']
        m['cache_reuse'] = t['cache_read'] / denom if denom else None
        m['daily'] = [[day, *values] for day, values in sorted(m['_daily'].items())]
        m['_mix'] = {k + '_tokens': t[k] for k in BUCKETS}
    total = sum(m['api_cost_usd'] or 0 for m in models.values())
    ps = sorted(projects.values(), key=lambda p: -(p['api_cost_usd'] or 0))
    for p in ps: p['share'] = p['api_cost_usd'] / total if total and p['api_cost_usd'] is not None else None
    return list(models.values()), ps, total


def calculate(days, root=None):
    root = Path(root or summary.root_path())
    result = empty(days); result['warming'] = False
    start, now = result['period']['start'], result['period']['end']
    today = dt.datetime.fromtimestamp(now, summary.PARIS).date()
    cal_start = dt.datetime.combine(today-dt.timedelta(days=370), dt.time(), summary.PARIS).timestamp()
    paths = [root/'state.db'] + sorted((root/'profiles').glob('*/state.db'))
    paths = [p for p in paths if p.exists()]
    sessions = {}; usage = []; errors = result['errors']
    core.PRICING_ERRORS.clear()
    for path in paths:
        try:
            rows, uses = summary.read_base(path, cal_start, now)
            for row in rows:
                s = dict(row); s['_db'] = str(path); s['profile'] = s.get('profile_name') or (path.parent.name if path.parent != root else 'default')
                sessions[(str(path), s['id'])] = s
            for row in uses:
                u = dict(row); u['_db'] = str(path); usage.append(u)
        except Exception:
            errors.append('Base de sessions illisible : '+str(path))
    projects_found = hermes_projects(root); project_cache = {}
    def project(k):
        if k in project_cache: return project_cache[k]
        seen=set(); cursor=k
        while cursor in sessions and cursor not in seen:
            seen.add(cursor); s=sessions[cursor]
            path=s.get('cwd') or s.get('git_repo_root')
            if path:
                project_cache[k] = project_name(path, projects_found)
                return project_cache[k]
            cursor=(cursor[0],s.get('parent_session_id'))
        project_cache[k] = 'Sans dossier'
        return project_cache[k]
    facts = result['facts']; model_index = {}; project_index = {}; buckets = {}; counted = set(); session_cost = {}; providers = {}
    for u in usage:
        stamp = u['started_at']; when = dt.datetime.fromtimestamp(stamp, summary.PARIS)
        day = when.replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
        model = summary.model_name(u.get('model')); provider = u.get('billing_provider')
        sk = (u['_db'], u['session_id']); name = project(sk)
        if model not in model_index:
            model_index[model] = len(facts['models']); facts['models'].append(model); providers[model] = provider
        elif providers[model] != provider:
            providers[model] = 'multiple'
        if name not in project_index:
            project_index[name] = len(facts['projects']); facts['projects'].append(name)
        key = (day, when.hour, model_index[model], project_index[name])
        row = buckets.setdefault(key, [day, when.hour, model_index[model], project_index[name], 0, 0, 0, 0, None, None, 0])
        counts = {k: int(u.get(k+'_tokens') or 0) for k in BUCKETS}
        for idx, k in enumerate(('input', 'output', 'cache_read', 'cache_write'), 4): row[idx] += counts[k]
        cost = core.price_usage(model, provider, u)['api_equivalent_usd']
        component = {k+'_tokens': counts[k] if k == 'cache_write' else 0 for k in BUCKETS}
        write = core.price_usage(model, provider, component)['api_equivalent_usd']
        row[8] = add_cost(row[8], cost); row[9] = add_cost(row[9], write)
        if sk not in counted: row[10] += 1; counted.add(sk)
        if stamp >= start:
            sc = session_cost.setdefault(sk, [0, None]); sc[0] += sum(counts.values()); sc[1] = add_cost(sc[1], cost)
    facts['rows'] = sorted(buckets.values(), key=lambda r: tuple(r[:4]))
    for row in facts['rows']:
        for idx in (8, 9):
            if row[idx] is not None: row[idx] = round(row[idx], 4)
    models, ps, total = aggregate(facts, start, now)
    current = {k:s for k,s in sessions.items() if s['started_at']>=start}
    groups=collections.defaultdict(list)
    for k,s in current.items():
        rootkey=k; seen=set()
        while rootkey in current and rootkey not in seen:
            seen.add(rootkey); parent=(rootkey[0],current[rootkey].get('parent_session_id'))
            if parent not in current: break
            rootkey=parent
        groups[rootkey].append(k)
    for k,members in groups.items():
        s=current[k]; own=session_cost.get(k,[0,None]); subs=[session_cost.get(x,[0,None]) for x in members if x!=k]
        subcost=sum(x[1] for x in subs if x[1] is not None) if any(x[1] is not None for x in subs) else (0 if not subs and own[1] is not None else None)
        cost=add_cost(own[1],subcost)
        result['tasks'].append({'session_id':s['id'],'title':(s.get('title') or 'Tâche sans titre')[:60],'profile':s['profile'],'source':s.get('source'),'model':summary.model_name(s.get('model')),'project':project(k),'started_at':s['started_at'],'own_cost_usd':own[1],'subagents_cost_usd':subcost,'subagents':len(subs),'total_cost_usd':cost,'tokens':sum(session_cost.get(x,[0,None])[0] for x in members),'board':None,'task_id':None})
    result['tasks'].sort(key=lambda t:-(t['total_cost_usd'] or 0))
    all_tasks=result['tasks']; result['tasks']=all_tasks[:20]
    piste=[]
    def emit(id,text,value,unit,anchor,impact,filter=None):
        item={'id':id,'text':text,'value':value,'unit':unit,'link':{'tab':'consommation','anchor':'hm-'+anchor}}
        if filter: item['filter']=filter
        piste.append((impact,item))
    write=sum(m['cost_cache_write_usd'] or 0 for m in models)
    if total and write/total>=.2: emit('ecritures-cache',f'Écritures de cache : {fr_pct(write/total)} du coût ({fr_money(write)})',write,'$','modeles',write)
    for m in models:
        cost=m['api_cost_usd']; reuse=m['cache_reuse']
        if total and cost is not None and cost/total>=.05 and reuse is not None and reuse<.9:
            emit('reutilisation-cache',f"{m['model']} ne relit que {fr_pct(reuse)} de son contexte depuis le cache",reuse,'%','modeles',cost*(.9-reuse),{'model':m['model']})
        if days>=7:
            cut=start+(now-start)*2/3
            a=[x for x in m['daily'] if x[0]<cut and x[1] and x[2] is not None]; b=[x for x in m['daily'] if x[0]>=cut and x[1] and x[2] is not None]
            if a and b:
                first=sum(x[2] for x in a)/sum(x[1] for x in a); last=sum(x[2] for x in b)/sum(x[1] for x in b)
                if first and last/first>=1.2: emit('cout-par-million',f"{m['model']} : coût par million +{fr_pct(last/first-1)} sur le dernier tiers de la période",last/first-1,'%','modeles',(last-first)*sum(x[1] for x in b),{'model':m['model']})
    if ps and ps[0]['share'] is not None and ps[0]['share']>=.3:
        p=ps[0]; emit('projet-dominant',f"{p['project']} : {fr_pct(p['share'])} du coût ({fr_money(p['api_cost_usd'])})",p['api_cost_usd'],'$','projets',p['api_cost_usd'],{'project':p['project']})
    dominant=[t for t in all_tasks if t['subagents_cost_usd'] is not None and t['own_cost_usd'] is not None and t['subagents_cost_usd']>t['own_cost_usd']]
    sub=sum(t['subagents_cost_usd'] for t in dominant)
    if total and sub/total>=.1: emit('sous-agents',f'{len(dominant)} tâches coûtent surtout en sous-agents : {fr_money(sub)}',sub,'$','taches',sub)
    # Use the already calculated summary; never scan messages during an insights request.
    try:
        import json
        with summary.ro(summary.cache_path(root)) as db:
            row=db.execute('SELECT data FROM summaries WHERE days=?',(days,)).fetchone()
        flags=json.loads(row[0])['levels']['flags'] if row else []
        for flag in flags:
            matches=[m for m in models if m['model']==flag['model']]
            for m in matches:
                cost=m['api_cost_usd']; simple=flag.get('api_cost_usd'); target=cheaper_model(m['model']); alt=core.price_usage(target,providers.get(m['model']),m['_mix'])['api_equivalent_usd']
                if cost and simple is not None and alt is not None:
                    saving=simple*(1-alt/cost)
                    if saving>=1: emit('simple-haut-de-gamme',f"{fr_int(flag['units'])} tâches simples sur {m['model']} : {fr_money(simple)}, environ {fr_money(simple-saving)} sur {target}",saving,'$','modeles',saving,{'model':m['model']})
    except Exception:
        pass
    if core.PRICING_ERRORS and summary.PRICING_ERROR not in errors: errors.append(summary.PRICING_ERROR)
    result['pistes']=[p for _,p in sorted(piste,key=lambda x:-x[0])[:5]]
    return result


def get_cached(days):
    root=summary.root_path(); key=(str(root),days); now=time.time()
    with LOCK:
        record=CACHE.get(key); stale=not record or now-record[0]>180
        if stale and key not in WORKING:
            WORKING.add(key)
            def work():
                try:
                    value=calculate(days,root)
                    with LOCK:
                        old=CACHE.get(key)
                        if not old or not value['errors'] or old[1].get('errors'):
                            CACHE[key]=(time.time(),value)
                finally:
                    with LOCK: WORKING.discard(key)
            threading.Thread(target=work,daemon=True,name='metrics-insights').start()
    if record:
        return dict(record[1],warming=stale)
    return empty(days)