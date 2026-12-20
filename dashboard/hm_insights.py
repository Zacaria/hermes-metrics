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
CALENDAR = {}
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


def empty(days):
    now = time.time()
    return {'period': {'days': days, 'start': now-days*86400, 'end': now}, 'generated_at': now, 'warming': True, 'errors': [], 'models': [], 'projects': [], 'calendar': [], 'calendar_start': None, 'hours': [], 'hours_note': "selon l'heure de début de session", 'tasks': [], 'pistes': []}


def period_buckets(start, end, hourly=False):
    current = dt.datetime.fromtimestamp(start, summary.PARIS)
    current = current.replace(minute=0, second=0, microsecond=0) if hourly else current.replace(hour=0, minute=0, second=0, microsecond=0)
    if hourly:
        t = current.timestamp()
        while t < end:
            yield t
            t += 3600
    else:
        day = current.date()
        while dt.datetime.combine(day, dt.time(), summary.PARIS).timestamp() < end:
            yield dt.datetime.combine(day, dt.time(), summary.PARIS).timestamp()
            day += dt.timedelta(days=1)


def calculate(days, root=None):
    root = Path(root or summary.root_path())
    result = empty(days); result['warming'] = False
    start, now = result['period']['start'], result['period']['end']
    today = dt.datetime.fromtimestamp(now, summary.PARIS).date()
    cal_start = dt.datetime.combine(today-dt.timedelta(days=370), dt.time(), summary.PARIS).timestamp()
    paths = [root/'state.db'] + sorted((root/'profiles').glob('*/state.db'))
    paths = [p for p in paths if p.exists()]
    key = str(root.resolve())
    with LOCK:
        cached_cal = CALENDAR.get(key)
    need_cal = not cached_cal or now-cached_cal[0] > 600 or cached_cal[1] != cal_start
    lower = min(start, cal_start) if need_cal else start
    sessions = {}; usage = []; errors = result['errors']
    core.PRICING_ERRORS.clear()
    for path in paths:
        try:
            rows, uses = summary.read_base(path, lower, now)
            for row in rows:
                s = dict(row); s['_db'] = str(path); s['profile'] = s.get('profile_name') or (path.parent.name if path.parent != root else 'default')
                sessions[(str(path), s['id'])] = s
            for row in uses:
                u = dict(row); u['_db'] = str(path); usage.append(u)
        except Exception:
            errors.append('Base de sessions illisible : '+str(path))
    calendar = {t: [0, None] for t in period_buckets(cal_start, now)} if need_cal else None
    times = list(period_buckets(start, now, days == 1))
    models = {}; session_cost = {}; hours = [[h, 0, None] for h in range(24)]
    for u in usage:
        stamp = u['started_at']; when = dt.datetime.fromtimestamp(stamp, summary.PARIS)
        day = when.replace(hour=0,minute=0,second=0,microsecond=0).timestamp()
        counts = {k: int(u.get(k+'_tokens') or 0) for k in BUCKETS}; tokens = sum(counts.values())
        model = summary.model_name(u.get('model')); provider = u.get('billing_provider')
        priced = core.price_usage(model, provider, u); cost = priced['api_equivalent_usd']
        if calendar is not None and day in calendar:
            calendar[day][0] += tokens; calendar[day][1] = add_cost(calendar[day][1], cost)
        if stamp < start:
            continue
        sessionkey = (u['_db'], u['session_id']); sc = session_cost.setdefault(sessionkey, [0, None]); sc[0] += tokens; sc[1] = add_cost(sc[1], cost)
        hours[when.hour][1] += tokens; hours[when.hour][2] = add_cost(hours[when.hour][2], cost)
        billing = 'inclus' if priced['billing']=='inclus' or u.get('cost_status')=='included' else ('facture' if provider else 'inconnu')
        mk = model
        m = models.setdefault(mk, {'model':model,'provider':provider,'billing':billing,'tokens':dict.fromkeys(BUCKETS,0),'api_cost_usd':None,'cost_cache_write_usd':None,'cost_cache_read_usd':None,'_daily':{},'_mix':dict.fromkeys((k+'_tokens' for k in BUCKETS),0)})
        if m['provider'] != provider: m['provider'] = 'multiple'
        if m['billing'] != billing: m['billing'] = 'mixte'
        for k, v in counts.items(): m['tokens'][k] += v; m['_mix'][k+'_tokens'] += v
        m['api_cost_usd'] = add_cost(m['api_cost_usd'],cost)
        for part in ('cache_write','cache_read'):
            component = {k+'_tokens': counts[k] if k==part else 0 for k in BUCKETS}
            value = core.price_usage(model,provider,component)['api_equivalent_usd']
            m['cost_'+part+'_usd'] = add_cost(m['cost_'+part+'_usd'],value)
        bucket = when.replace(minute=0,second=0,microsecond=0).timestamp() if days==1 else day
        d = m['_daily'].setdefault(bucket,[0,None]); d[0] += tokens; d[1] = add_cost(d[1],cost)
    if core.PRICING_ERRORS:
        errors.append(summary.PRICING_ERROR)
    if need_cal:
        result['calendar'] = [[t,*calendar[t]] for t in sorted(calendar)]
        if not errors:
            with LOCK: CALENDAR[key] = (time.time(),cal_start,result['calendar'])
    else:
        result['calendar'] = cached_cal[2]
    result['calendar_start'] = cal_start
    result['hours'] = hours
    for m in models.values():
        t=m['tokens']; t['total']=sum(t.values()); denom=t['input']+t['cache_write']+t['cache_read']
        m['cache_reuse']=t['cache_read']/denom if denom else None
        cost=m['api_cost_usd']; write=m['cost_cache_write_usd']
        m['cache_write_share']=write/cost if cost and write is not None else None
        m['cost_per_million']=cost/t['total']*1e6 if cost is not None and t['total'] else None
        m['daily']=[[t,*m['_daily'].get(t,[0,None])] for t in times]
    result['models'] = sorted(models.values(),key=lambda m: -(m['api_cost_usd'] or 0))
    current = {k:s for k,s in sessions.items() if s['started_at']>=start}
    projects_found=hermes_projects(root)
    def project(k):
        seen=set()
        while k in sessions and k not in seen:
            seen.add(k); s=sessions[k]
            path=s.get('cwd') or s.get('git_repo_root')
            if path: return project_name(path, projects_found)
            k=(k[0],s.get('parent_session_id'))
        return 'Sans dossier'
    projects={}
    for k,s in current.items():
        name=project(k); p=projects.setdefault(name,{'project':name,'tokens':0,'api_cost_usd':None,'sessions':0})
        p['sessions']+=1; data=session_cost.get(k,[0,None]); p['tokens']+=data[0]; p['api_cost_usd']=add_cost(p['api_cost_usd'],data[1])
    total=sum(m['api_cost_usd'] or 0 for m in result['models'])
    ps=sorted(projects.values(),key=lambda p: -(p['api_cost_usd'] or 0))
    if len(ps)>15:
        rest=ps[15:]; ps=ps[:15]+[{'project':'Autres','tokens':sum(p['tokens'] for p in rest),'sessions':sum(p['sessions'] for p in rest),'api_cost_usd':sum(p['api_cost_usd'] for p in rest if p['api_cost_usd'] is not None) if any(p['api_cost_usd'] is not None for p in rest) else None}]
    for p in ps: p['share']=p['api_cost_usd']/total if total and p['api_cost_usd'] is not None else None
    result['projects']=ps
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
        result['tasks'].append({'session_id':s['id'],'title':(s.get('title') or 'Tâche sans titre')[:60],'profile':s['profile'],'source':s.get('source'),'model':summary.model_name(s.get('model')),'started_at':s['started_at'],'own_cost_usd':own[1],'subagents_cost_usd':subcost,'subagents':len(subs),'total_cost_usd':cost,'tokens':sum(session_cost.get(x,[0,None])[0] for x in members),'board':None,'task_id':None})
    result['tasks'].sort(key=lambda t:-(t['total_cost_usd'] or 0))
    all_tasks=result['tasks']; result['tasks']=all_tasks[:20]
    piste=[]
    def emit(id,text,value,unit,anchor,impact): piste.append((impact,{'id':id,'text':text,'value':value,'unit':unit,'link':{'tab':'consommation','anchor':'hm-'+anchor}}))
    write=sum(m['cost_cache_write_usd'] or 0 for m in result['models'])
    if total and write/total>=.2: emit('ecritures-cache',f'Écritures de cache : {fr_pct(write/total)} du coût ({fr_money(write)})',write,'$','cache',write)
    for m in result['models']:
        cost=m['api_cost_usd']; reuse=m['cache_reuse']
        if total and cost is not None and cost/total>=.05 and reuse is not None and reuse<.9:
            emit('reutilisation-cache',f"{m['model']} ne relit que {fr_pct(reuse)} de son contexte depuis le cache",reuse,'%','cache',cost*(.9-reuse))
        if days>=7:
            cut=start+(now-start)*2/3
            a=[x for x in m['daily'] if x[0]<cut and x[1] and x[2] is not None]; b=[x for x in m['daily'] if x[0]>=cut and x[1] and x[2] is not None]
            if a and b:
                first=sum(x[2] for x in a)/sum(x[1] for x in a); last=sum(x[2] for x in b)/sum(x[1] for x in b)
                if first and last/first>=1.2: emit('cout-par-million',f"{m['model']} : coût par million +{fr_pct(last/first-1)} sur le dernier tiers de la période",last/first-1,'%','cpm',(last-first)*sum(x[1] for x in b))
    if ps and ps[0]['share'] is not None and ps[0]['share']>=.3:
        p=ps[0]; emit('projet-dominant',f"{p['project']} : {fr_pct(p['share'])} du coût ({fr_money(p['api_cost_usd'])})",p['api_cost_usd'],'$','projets',p['api_cost_usd'])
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
            matches=[m for m in result['models'] if m['model']==flag['model']]
            for m in matches:
                cost=m['api_cost_usd']; simple=flag.get('api_cost_usd'); target=cheaper_model(m['model']); alt=core.price_usage(target,m['provider'],m['_mix'])['api_equivalent_usd']
                if cost and simple is not None and alt is not None:
                    saving=simple*(1-alt/cost)
                    if saving>=1: emit('simple-haut-de-gamme',f"{fr_int(flag['units'])} tâches simples sur {m['model']} : {fr_money(simple)}, environ {fr_money(simple-saving)} sur {target}",saving,'$','cpm',saving)
    except Exception:
        pass
    if core.PRICING_ERRORS and summary.PRICING_ERROR not in errors: errors.append(summary.PRICING_ERROR)
    result['pistes']=[p for _,p in sorted(piste,key=lambda x:-x[0])[:5]]
    for m in result['models']: m.pop('_daily'); m.pop('_mix')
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
