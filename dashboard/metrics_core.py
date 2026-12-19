"""Pure calculations used by Consommation."""

import re
import sqlite3
from decimal import Decimal
from pathlib import Path


DEFAULT_THRESHOLDS = {'tools_low': 15, 'tools_high': 60, 'minutes_low': 5, 'minutes_high': 20, 'calls_low': 20, 'calls_high': 80}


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
        rows = db.execute('SELECT role, content, timestamp FROM messages WHERE session_id=? ORDER BY timestamp, id', (session_id,)).fetchall()
    turns = []
    current = None
    for role, content, timestamp in rows:
        if role == 'user':
            if current is not None:
                current['failed'] = classify_message(content) == 'correction'
                turns.append(current)
            current = {'started_at': timestamp, 'last': timestamp, 'model_calls': 0, 'tool_calls': 0, 'failed': None}
        elif current is not None:
            if role in ('assistant', 'tool'):
                current['last'] = timestamp
                current['model_calls' if role == 'assistant' else 'tool_calls'] += 1
    if current is not None:
        turns.append(current)
    for turn in turns:
        turn['duration'] = min(max(0, turn.pop('last') - turn['started_at']), 4 * 60 * 60)
        turn['level'] = complexity(turn['tool_calls'], turn['duration'] / 60, turn['model_calls'], settings)
    return turns


def link_kanban_session(run, sessions):
    """Only link a uniquely identifiable session; ambiguous runs remain unmeasured."""
    matches = [session for session in sessions
               if session.get('source') == 'kanban'
               and all(session.get(key) == run.get(key) for key in ('profile', 'title', 'cwd'))
               and run['started_at'] <= session['started_at'] <= (run.get('ended_at') or float('inf'))]
    return matches[0] if len(matches) == 1 else None


def price_usage(model, provider, usage):
    from agent.usage_pricing import get_pricing_entry
    model = re.sub(r'\[1m\]$', '', model or '', flags=re.I)
    subscription = provider in ('openai-codex', 'claude-subscription-directsdk-experimental')
    price_provider = ('anthropic' if provider == 'claude-subscription-directsdk-experimental' else 'openai' if provider == 'openai-codex' else provider)
    entry = get_pricing_entry(model, provider=price_provider)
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
