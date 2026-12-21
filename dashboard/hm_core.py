"""Pure calculations used by Consommation."""

import functools
import logging
import os
import re
import sqlite3
import sys
from decimal import Decimal
from pathlib import Path

logger = logging.getLogger(__name__)


DEFAULT_THRESHOLDS = {'tools_low': 15, 'tools_high': 60, 'minutes_low': 5, 'minutes_high': 20, 'calls_low': 20, 'calls_high': 80}


# Evidence that the surroundings stopped the run: busy machine, missing access, key, tool or service.
ENVIRONMENT = re.compile('|'.join((
    r"\b(?:gpu|mac|macbook|tour|hôte|machine|vm|serveur)\b.{0,60}(?:occup|exécute encore|satur|endormi|éteint|hors ligne|injoignable|inaccessible|indisponible|verrouill|busy|offline|asleep|unreachable)",
    r"concurrence gpu|inaccessible|injoignable|unreachable|non connecté|déconnect|not connected",
    r"(?:manqu|missing|absent|expir|révoqu|refus|invalid|denied)\w*.{0,40}\b(?:clé|clef|api key|jeton|token|identifiants?|credentials?|accès|access|droits?|permission|connecteur|compte|session|login)\b",
    r"\b(?:clé|clef|api key|jeton|token|identifiants?|credentials?|accès|access|droits?|connecteur|compte|session|oauth|login)\b.{0,40}(?:manqu|missing|absent|expir|révoqu|refus|invalid|denied)",
    r"\bpas (?:le droit|la permission|l.accès|d.accès|d.outil|connecté|autorisé|disponible|joignable)",
    r"\baucune? .{0,80}\b(?:disponible|connecté|joignable|accessible)",
    r"hors du périmètre autorisé|interdite?s?\b|permission denied|not permitted|unauthori[sz]ed|forbidden|\b(?:401|403|429)\b",
    r"\bquota|rate.?limit|disque plein|no space left|captcha|vérification humaine",
)), re.S)


def clip_title(title, limit=90):
    """Cut a long title at a word, with an ellipsis; None stays None."""
    if not title or len(title) <= limit: return title
    return (title[:limit].rsplit(' ', 1)[0] or title[:limit]).rstrip(' ,;:.–—-(') + '…'


def failure_cause(run, block, session):
    """The only sorting rule: 'modele', 'environnement', or None when the recorded text proves neither."""
    out = run.get('outcome') or run.get('status')
    text = ' '.join(str(x or '') for x in (block.get('reason'), run.get('error'), (session or {}).get('end_reason'))).lower()
    model_limit = re.search(r'context.{0,30}(?:limit|exceed|capacity|exhaust)|(?:limit|limite|budget).{0,35}(?:context|contexte|capacit|iteration|itération)|(?:context|contexte|capacit).{0,30}(?:limit|limite)|budget exhausted', text)
    if out == 'timed_out':
        return 'modele'
    if out == 'blocked' and block.get('kind') in ('capability', 'transient'):
        return 'modele' if model_limit else 'environnement' if ENVIRONMENT.search(text) else None
    if out == 'crashed':
        if model_limit or any(x in text for x in ('protocol violation', 'without calling kanban_complete', 'budget exhausted')):
            return 'modele'
        if any(x in text for x in ('managed worker lost', 'owner admission settled', 'exited with code 130', 'operation interrupted', 'kanban owner refused', 'gateway', 'service_identity_unverified', 'eoferror', 'modulenotfounderror', 'unknown skill', "couldn't start the model connection", 'invalid_params', 'rejected this request as malformed', 'not alive', "couldn't save this conversation")):
            return 'environnement'
    if out in ('gave_up', 'spawn_failed') and any(x in text for x in ('worktree', 'git', 'repository', 'repo', 'spawn', 'launch', 'start')):
        return 'environnement'
    return None


def issue(run, block, session):
    out = run.get('outcome') or run.get('status')
    if out == 'running':
        return 'en_cours'
    if out in ('completed', 'done', 'review_requested', 'changes_requested'):
        return 'reussi'
    if out == 'blocked' and block.get('kind') == 'needs_input':
        return 'attente'
    return {'modele': 'echec', 'environnement': 'environnement', None: 'autre'}[failure_cause(run, block, session)]


def subagent_titles(path):
    """Fetch first user message and last response once for all subagents in a database."""
    with sqlite3.connect(Path(path).resolve().as_uri() + '?mode=ro', uri=True, timeout=5) as db:
        rows = db.execute("""SELECT s.id,
            (SELECT content FROM messages x WHERE x.session_id=s.id AND x.role='user' ORDER BY timestamp,id LIMIT 1),
            (SELECT max(timestamp) FROM messages x WHERE x.session_id=s.id AND x.role IN ('assistant','tool'))
            FROM sessions s WHERE s.source='subagent'
        """).fetchall()
    return {sid: (content, end) for sid, content, end in rows}


def subagent_title(title, message):
    text = re.sub(r'^\s*Subagent:\s*', '', title or '', flags=re.I)
    text = re.sub(r'\s+#\d+\s*$', '', text).strip()
    if not text or re.match(r'^CONTEXT:', text, re.I):
        message = str(message or '')
        match = re.search(r'(?im)^\s*TASK:\s*', message)
        text = message[match.end():] if match else message
        text = next((line.strip() for line in text.splitlines() if line.strip() and not re.match(r'^\s*CONTEXT:', line, re.I)), '')
        text = re.split(r'(?<=[.!?])\s', text, maxsplit=1)[0]
    if len(text) > 60:
        text = text[:61].rsplit(' ', 1)[0] or text[:60]
    return text or 'Sous-agent'


def complexity(tools, minutes, calls, settings=None):
    thresholds = {**DEFAULT_THRESHOLDS, **(settings or {})}
    points = sum(int(value >= thresholds[f'{key}_low']) + int(value >= thresholds[f'{key}_high']) for key, value in [('tools', tools), ('minutes', minutes), ('calls', calls)])
    return 'simple' if points <= 1 else 'moyenne' if points <= 4 else 'complexe'


def classify_message(content):
    text = re.sub(r'<[^>]+>[\s\S]*?</[^>]+>', ' ', str(content or ''))
    text = re.sub(r'\s+', ' ', text).strip().lower()
    if not text:
        return 'continue'
    if re.search(r"^(non\b|no\b|nope\b|pas (ça|ca|comme)|plut[oô]t\b|en fait\b|attention\b|(ah )?(oui )?mais\b|(ça|ca) ne\b|ce n'?est pas\b|c'?est pas\b|corrige|erreur\b|faux\b|tu as oubli|tu n'?as pas\b|il manque\b|(ça|ca) (marche|fonctionne) pas|ne (marche|fonctionne) pas|bug\b|wrong\b|that'?s not\b|revert|annule)", text) or re.search(r'\bau lieu de\b|\bpas ce que\b|\bne correspond pas\b', text):
        return 'correction'
    if len(text) <= 40 and re.search(r"^(ok|okay|oui|yes|yep|go|vas[- ]y|continue|continuer|poursuis|on y va|let'?s go|parfait|super|top|merci|d'accord|valid[eé]|fais[- ]le|lance|approuv[eé]|c'?est bon|ça marche|ca marche)\b", text):
        return 'continue'
    return 'new'


def extract_turns(path, session_id, settings=None):
    uri = Path(path).resolve().as_uri() + '?mode=ro'
    with sqlite3.connect(uri, uri=True, timeout=5) as db:
        cols = {row[1] for row in db.execute('PRAGMA table_info(messages)')}
        tool = 'tool_name' if 'tool_name' in cols else 'NULL'
        rows = db.execute(f'SELECT role, content, timestamp, {tool} FROM messages WHERE session_id=? ORDER BY timestamp, id', (session_id,)).fetchall()
    turns = []
    current = None
    for role, content, timestamp, tool_name in rows:
        if role == 'user':
            if current is not None:
                current['failed'] = classify_message(content) == 'correction'
                turns.append(current)
            current = {'started_at': timestamp, 'last': timestamp, 'ended_at': None, 'follow_up': classify_message(content), 'waited': False, 'active': 0, 'model_calls': 0, 'tool_calls': 0, 'failed': None}
        elif current is not None:
            if role in ('assistant', 'tool'):
                current['ended_at'] = timestamp
                if role == 'tool' and tool_name == 'clarify':
                    current['waited'] = True
                gap = max(0, timestamp - current['last'])
                current['active'] += gap if gap <= 600 else 0
                current['last'] = timestamp
                current['model_calls' if role == 'assistant' else 'tool_calls'] += 1
    if current is not None:
        turns.append(current)
    for turn in turns:
        turn.pop('last')
        turn['duration'] = turn.pop('active')
        turn['level'] = complexity(turn['tool_calls'], turn['duration'] / 60, turn['model_calls'], settings)
    return turns


def link_kanban_session(run, sessions):
    """Only link a uniquely identifiable session; ambiguous runs remain unmeasured."""
    matches = [session for session in sessions
               if session.get('source') == 'kanban'
               and session.get('profile') == run.get('profile')
               and ((run.get('cwd') and session.get('cwd') == run.get('cwd')) or (run.get('title') and session.get('title') == run.get('title')))
               and run['started_at'] <= session['started_at'] <= (run.get('ended_at') or float('inf'))]
    return matches[0] if len(matches) == 1 else None


_PRICES = {}
# Set when the Hermes price table cannot be loaded: the summary then reports it instead of passing « non mesuré » off as a measure.
PRICING_ERRORS = set()


def _pricing_table():
    # The Hermes rate table (agent/usage_pricing.py: Anthropic, OpenAI… official pricing pages, URL kept per entry)
    # imports top-level modules of the Hermes checkout (hermes_yaml) that its editable install does not map.
    # The gateway has the checkout on sys.path; a test, a CLI or a harness does not, so add the checkout `agent` lives in.
    import agent
    checkout = str(Path(next(iter(agent.__path__))).resolve().parent)
    if checkout not in sys.path:
        sys.path.append(checkout)
    from agent.usage_pricing import get_pricing_entry
    return get_pricing_entry


def _pricing_entry(model, provider):
    # One lookup per (model, provider) per process: the Hermes table reads config and models.dev each call.
    key = (model, provider)
    if key not in _PRICES:
        # A missing price table leaves the cost « non mesuré »; it must not drop the tokens of the whole base.
        try:
            _PRICES[key] = _pricing_table()(model, provider=provider)
        except Exception as error:
            if not PRICING_ERRORS:
                logger.warning('hermes-metrics: price table unavailable: %r', error)
            PRICING_ERRORS.add(type(error).__name__)
            return None
    return _PRICES[key]


def price_usage(model, provider, usage):
    model = re.sub(r'\[1m\]$', '', model or '', flags=re.I)
    subscription = provider in ('openai-codex', 'claude-subscription-directsdk-experimental')
    price_provider = ('anthropic' if model.lower().startswith('claude') else 'openai' if model.lower().startswith('gpt') else provider)
    entry = _pricing_entry(model, price_provider)
    total = Decimal(0)
    if entry:
        for bucket in ('input', 'output', 'cache_read', 'cache_write'):
            count = usage.get(bucket + '_tokens') or 0
            rate = getattr(entry, bucket + '_cost_per_million')
            if count and rate is None:
                total = None
                break
            total += Decimal(count) * (rate or 0) / Decimal(1000000)
    else:
        total = None
    return {'billing': 'inclus' if subscription else 'estimé', 'api_equivalent_usd': float(total) if total is not None else None, 'pricing_version': entry.pricing_version if entry else None}

PROJECTS = {}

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
        rows = []; names = []
        try:
            with sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True, timeout=5) as db:
                names = [row[0] for row in db.execute('SELECT name FROM projects WHERE archived=0')]
                rows = db.execute('SELECT f.path, p.name FROM project_folders f JOIN projects p ON p.id=f.project_id '
                                  'WHERE p.archived=0 UNION SELECT primary_path, name FROM projects WHERE archived=0 AND primary_path IS NOT NULL').fetchall()
        except Exception:
            rows = []
        folders = {}
        for folder, name in rows:
            real = os.path.realpath(os.path.expanduser(folder))
            if real not in skip:
                folders.setdefault(real, name)
        PROJECTS.update(key=(str(path), stamp), names=names, folders=sorted(folders.items(), key=lambda x: -len(x[0])))
    return PROJECTS['folders']


def hermes_project_names(root):
    path = Path(root) / 'projects.db'
    if not path.exists():
        return []
    hermes_projects(root)
    return PROJECTS.get('names', []) if PROJECTS.get('key', (None,))[0] == str(path) else []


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


def session_project_resolver(sessions, projects):
    """Resolve project through the same-database parent chain, caching each lookup."""
    cache = {}
    def resolve(key):
        if key in cache:
            return cache[key]
        seen = set(); cursor = key
        while cursor in sessions and cursor not in seen:
            if cursor in cache:
                cache[key] = cache[cursor]
                return cache[key]
            seen.add(cursor); session = sessions[cursor]
            path = session.get('cwd') or session.get('git_repo_root')
            if path:
                cache[key] = project_name(path, projects)
                return cache[key]
            cursor = (cursor[0], session.get('parent_session_id'))
        cache[key] = 'Sans dossier'
        return cache[key]
    return resolve
