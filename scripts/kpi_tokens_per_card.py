#!/usr/bin/env python3
"""KPIs of the improvement loop (agents-agora #3), over a fixed window of N whole days.

KPI 1  « Tickets livrés sans toi »: Pilotage's own rule (`/metrics`, `sans_toi`).
KPI 2  Tokens and estimated $ per delivered card, by model and by source
       (crons / Kanban sessions / direct interactions), read from every profile's state.db.

Run with the Hermes venv: ~/.hermes/hermes-agent/venv/bin/python scripts/kpi_tokens_per_card.py
(moved here from Pilotage 3.17.1, which reads the same rules from its installed plugin_api).
The window ends at local midnight of --end (default: today), so two runs on the same day print
the same figures.

Accounting rules (skill token-efficient-agent-operations):
- A usage row is one (session, model) in session_model_usage. Rows first seen and last seen
  inside the window are counted; rows crossing a window edge are reported apart, never mixed in.
- Source of a row = source of its root session (a subagent belongs to whoever spawned it):
  cron → crons, kanban → kanban, anything else (CLI, desktop, Discord…) → direct.
- tokens = input + cache_write + cache_read + output (reasoning is already inside output).
- cost = Hermes' own estimated_cost_usd. Rows priced « included » (Codex subscription) count $0:
  `included_tokens` says how much of the volume that is. Never a provider invoice.
- A card's own usage = sessions its runs were admitted to (task_events owner_admitted) plus
  their subagents, rows first seen before the window end.
"""
import argparse
import importlib.util
import json
import os
import sqlite3
import sys
from datetime import datetime, timedelta
from pathlib import Path

# The install root, not a profile's HERMES_HOME: profiles share its boards, settings and venv.
HOME = Path(os.environ.get('PILOTAGE_HERMES_ROOT') or Path.home() / '.hermes')
# Pilotage owns the delivery rules (`sans_toi`); this script only reads them.
PILOTAGE = HOME / 'plugins/pilotage'
SOURCES = {'cron': 'crons', 'kanban': 'kanban'}


def load_api():
    for name in ('HERMES_KANBAN_DB', 'HERMES_KANBAN_BOARD', 'HERMES_KANBAN_HOME'):
        os.environ.pop(name, None)  # a card's env pins every board to its own DB
    os.environ['HERMES_HOME'] = str(HOME)  # pilotage.yaml (owner authors) lives at the root
    agent = str(HOME / 'hermes-agent')  # hermes_cli imports hermes_yaml from there
    if agent not in sys.path:
        sys.path.insert(0, agent)
    spec = importlib.util.spec_from_file_location('pilotage_kpi_api', PILOTAGE / 'dashboard/plugin_api.py')
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def ro(path):
    conn = sqlite3.connect(Path(path).resolve().as_uri() + '?mode=ro', uri=True)
    conn.row_factory = sqlite3.Row
    return conn


def state_dbs():
    return sorted(p for p in [HOME / 'state.db', *HOME.glob('profiles/*/state.db')] if p.exists())


def board_paths(api):
    for board in api.kb.list_boards(include_archived=False):
        slug = board['slug']
        path = api.kb.kanban_home() / 'kanban.db' if slug == 'default' else api.kb.board_dir(slug) / 'kanban.db'
        if path.exists():
            yield slug, path


def admitted_sessions(api):
    """(board, task_id) → {(state db, session id)} from the owner_admitted events."""
    out = {}
    for slug, path in board_paths(api):
        with ro(path) as conn:
            for r in conn.execute("SELECT task_id, payload FROM task_events WHERE kind='owner_admitted'"):
                try:
                    p = json.loads(r['payload'] or '{}') or {}
                except ValueError:
                    continue
                if p.get('db') and p.get('session_id'):
                    out.setdefault((slug, r['task_id']), set()).add((str(Path(p['db']).resolve()), p['session_id']))
    return out


def usage_rows():
    """Every usage row with its db, root source and the session's ancestry."""
    rows, parents = [], {}
    for db in state_dbs():
        key = str(db.resolve())
        with ro(db) as conn:
            sessions = {r['id']: (r['source'], r['parent_session_id']) for r in conn.execute('SELECT id, source, parent_session_id FROM sessions')}
            for sid, (_, parent) in sessions.items():
                if parent:
                    parents[(key, sid)] = (key, parent)
            def root_source(sid, seen=()):
                source, parent = sessions.get(sid, ('', None))
                if parent and parent in sessions and parent not in seen:
                    return root_source(parent, seen + (sid,))
                return source or ''
            for r in conn.execute('SELECT * FROM session_model_usage'):
                rows.append(dict(r, db=key, source=SOURCES.get(root_source(r['session_id']), 'direct')))
    return rows, parents


def tokens(r):
    return (r['input_tokens'] or 0) + (r['cache_write_tokens'] or 0) + (r['cache_read_tokens'] or 0) + (r['output_tokens'] or 0)


def total(rows):
    t = {'rows': len(rows), 'tokens': sum(tokens(r) for r in rows),
         'input': sum((r['input_tokens'] or 0) + (r['cache_write_tokens'] or 0) for r in rows),
         'cache_read': sum(r['cache_read_tokens'] or 0 for r in rows),
         'output': sum(r['output_tokens'] or 0 for r in rows),
         'cost_usd': round(sum(r['estimated_cost_usd'] or 0 for r in rows), 2),
         'included_tokens': sum(tokens(r) for r in rows if r['cost_status'] == 'included')}
    return t


def grouped(rows, key):
    groups = {}
    for r in rows:
        groups.setdefault(key(r), []).append(r)
    return {k: total(v) for k, v in sorted(groups.items())}


def median(values):
    values = sorted(values)
    if not values:
        return None
    mid = len(values) // 2
    return values[mid] if len(values) % 2 else (values[mid - 1] + values[mid]) / 2


def kpi2(api, deliveries, start, end):
    rows, parents = usage_rows()
    inside = [r for r in rows if start <= r['first_seen'] < end and r['last_seen'] < end]
    crossing = [r for r in rows if r['first_seen'] < end and r['last_seen'] >= start and r not in inside]
    admitted = admitted_sessions(api)

    def owner(session):
        """The admitted session a session descends from (itself included)."""
        seen = set()
        while session not in seen:
            seen.add(session)
            if session in wanted:
                return wanted[session]
            if session not in parents:
                return None
            session = parents[session]
        return None
    wanted = {}
    for d in deliveries:
        for s in admitted.get((d['board'], d['task_id']), ()):
            wanted[s] = (d['board'], d['task_id'])
    per_card = {}
    for r in rows:
        if r['first_seen'] < end:
            card = owner((r['db'], r['session_id']))
            if card:
                per_card.setdefault(card, []).append(r)
    cards = [total(v) for _, v in sorted(per_card.items())]
    n = len(deliveries)
    window = total(inside)
    return {
        'window': window,
        'by_source': grouped(inside, lambda r: r['source']),
        'by_model': grouped(inside, lambda r: f"{r['model'] or '?'} ({r['billing_provider'] or '?'})"),
        'crossing_edges': {'rows': len(crossing), 'note': 'sessions spanning a window edge, left out of every figure'},
        'per_delivered_card': {
            # Everything spent in the window (crons and chats included) divided by what shipped.
            'all_in_tokens': round(window['tokens'] / n) if n else None,
            'all_in_cost_usd': round(window['cost_usd'] / n, 2) if n else None,
            # Only the sessions a delivered card's own runs used (and their subagents).
            'cards_with_sessions': len(cards), 'cards_without_session': n - len(cards),
            'own_tokens_median': median([c['tokens'] for c in cards]),
            'own_tokens_mean': round(sum(c['tokens'] for c in cards) / len(cards)) if cards else None,
            'own_cost_usd_median': median([c['cost_usd'] for c in cards]),
            'own_cost_usd_total': round(sum(c['cost_usd'] for c in cards), 2),
        },
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--end', help='YYYY-MM-DD, window ends at that local midnight (default today)')
    ap.add_argument('--days', type=int, default=7)
    a = ap.parse_args(argv)
    api = load_api()
    zone = api.local_zone()
    day = datetime.strptime(a.end, '%Y-%m-%d').date() if a.end else datetime.now(zone).date()
    end_dt = datetime(day.year, day.month, day.day, tzinfo=zone)
    end, start = int(end_dt.timestamp()), int((end_dt - timedelta(days=a.days)).timestamp())
    facts = api.metric_facts(end)
    deliveries = [f for f in facts['deliveries'] if start <= f['at'] < end]
    s = api.summarize(facts, start, end)
    out = {'window': {'start': (end_dt - timedelta(days=a.days)).isoformat(), 'end': end_dt.isoformat(), 'days': a.days},
           'kpi1_sans_toi': {'numerateur': s['sans_toi'], 'denominateur': s['livraisons'], 'pct': s['sans_toi_pct']},
           'kpi2_tokens': kpi2(api, deliveries, start, end)}
    json.dump(out, sys.stdout, indent=1, sort_keys=True, ensure_ascii=False)
    print()


if __name__ == '__main__':
    main()
