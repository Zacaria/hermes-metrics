#!/usr/bin/env python3
"""Proposer au plus un réglage, sans jamais modifier le routeur."""
import argparse
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from collections import defaultdict
from pathlib import Path
from types import SimpleNamespace
import math
import textwrap

# A dry run must not write bytecode next to an installed router or dashboard.
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'dashboard'))
import hm_routing as routing
import hm_summary as summary

MODELS_ORDER = ('haiku', 'sonnet', 'opus')
ASK = 'ask:reglage-routeur:'
APPLY = 'reglage-routeur:'


def load_router(root):
    path = root / 'plugins/hermes-kanban-manager/router.py'
    try:
        spec = importlib.util.spec_from_file_location('metrics_router_constants', path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        for name in ('MIN_CONFIDENCE', 'FALLBACK', 'SENSITIVE', 'REVIEWER', 'OMR_PROFILE', 'OMR_OFF', 'MODELS', 'PROVIDER', 'card_text'):
            getattr(mod, name)
        return mod
    except Exception as exc:
        raise RuntimeError(f'Routeur illisible : {path} : {exc}') from exc


def min_runs(root):
    try:
        cfg = summary.read_config(root)
        value = cfg.get('plugins', {}).get('entries', {}).get('hermes-metrics', {}).get('settings', {}).get('router_min_runs')
        if isinstance(value, int) and not isinstance(value, bool) and value >= 1:
            return value
    except Exception:
        pass
    return 20


def decision(row):
    event = row.get('event') or {}
    reason = str(event.get('reason') or '')
    if event.get('decider') in (None, 'release'):
        return None
    if event.get('decider') == 'none':
        m = re.match(r'^fallback (haiku|sonnet|opus)\b', reason)
        return ('aucune', m.group(1)) if m else None
    m = re.match(r'^(haiku|sonnet|opus)\b', reason)
    return (m.group(1), m.group(1)) if m else None


def kind(row):
    return 'worktree' if row['run'].get('workspace_kind') == 'worktree' else 'autre'


def stats(rows):
    judged = [r for r in rows if r.get('first') is not None]
    return {'runs': len(rows), 'first_pass': {'ok': sum(r['first'] is True for r in judged), 'judged': len(judged)}, 'rescued': sum(bool(r.get('rescued_by')) for r in rows)}


def rate(s):
    f = s['first_pass']
    return f['ok'] / f['judged'] if f['judged'] else None


def saving(rows, model, models, reverse=False):
    total = 0.0
    count = 0
    for row in rows:
        uses = [u for u in row.get('usage') or [] if not u.get('task')]
        if not uses:
            continue
        actual = [summary.price_usage(summary.model_name(u.get('model')), u.get('billing_provider'), u)['api_equivalent_usd'] for u in uses]
        target = [summary.price_usage(models[model], u.get('billing_provider'), u)['api_equivalent_usd'] for u in uses]
        if any(x is None for x in actual + target):
            continue
        total += (sum(target) - sum(actual)) if reverse else (sum(actual) - sum(target))
        count += 1
    return (total if count else None), count


def runs_on(model, profile, omr_on, omr_profile):
    """Modèle qui tourne vraiment quand le routeur choisit `model` : le builder passe par OMR quand il est allumé."""
    return 'omr' if omr_on and profile == omr_profile and model in ('haiku', 'sonnet') else model


def proposals(rows, minimum, min_confidence, omr_on, omr_profile, models=None):
    models = models or {m: m for m in MODELS_ORDER}
    groups = defaultdict(list)
    for r in rows:
        parsed = decision(r)
        if parsed and not (r.get('event') or {}).get('rule') and r['model'] == runs_on(parsed[1], r['run'].get('profile'), omr_on, omr_profile):
            groups[(r['run'].get('profile'), kind(r), parsed[0], parsed[1])].append(r)
    output = []
    for (profile, typ, dec, current), group in groups.items():
        index = MODELS_ORDER.index(current)
        comparisons = lambda target: [r for r in rows if not (r.get('event') or {}).get('rule') and decision(r) and r['run'].get('profile') == profile and kind(r) == typ and decision(r)[1] == target and r['model'] == runs_on(target, profile, omr_on, omr_profile)]
        for direction in (1, -1):
            target_index = index + direction
            if target_index < 0 or target_index >= len(MODELS_ORDER):
                continue
            target = MODELS_ORDER[target_index]
            if omr_on and profile == omr_profile and {current, target} == {'haiku', 'sonnet'}:
                continue
            through_omr = 'omr' in (runs_on(current, profile, omr_on, omr_profile), runs_on(target, profile, omr_on, omr_profile))
            if through_omr and direction == -1:
                continue  # coût d'OMR non mesuré : aucune économie à annoncer
            comparison = comparisons(target)
            cs = stats(comparison); cr = rate(cs)
            thresholds = ['-'] if dec == 'aucune' else [str(t) for t in (.6, .7, .8) if t > min_confidence] + ['-']
            for threshold in thresholds:
                selected = [r for r in group if threshold == '-' or r.get('confidence') is not None and r['confidence'] < float(threshold)]
                s = stats(selected); sr = rate(s); fp = s['first_pass']
                if fp['judged'] < minimum:
                    continue
                if direction == 1:
                    if fp['judged'] - fp['ok'] < 3 or sr >= .9 or (cs['first_pass']['judged'] >= minimum and cr <= sr + .05):
                        continue
                elif cs['first_pass']['judged'] < minimum or cr < sr - .05:
                    continue
                amount, priced = (None, 0) if through_omr else saving(selected, target, models)
                if direction == -1 and (amount is None or amount < 1):
                    continue
                key = ','.join((profile, typ, dec, threshold, target))
                output.append(dict(key=key, category='faible' if direction == 1 else 'cher', current=current, target=target, rows=selected, before=s, comparison=cs, saving_usd=amount, runs_priced=priced))
                break
    return sorted(output, key=lambda x: (x['category'] != 'faible', -(abs(x['saving_usd'] or 0))))


def filtered_rows(root, rows, router):
    result = []
    for r in rows:
        if not decision(r) or r['run'].get('profile') == router.REVIEWER:
            continue
        path = root / 'kanban/boards' / r['board'] / 'kanban.db'
        with summary.ro(path) as db:
            task = db.execute('SELECT title,body,assignee,workspace_kind FROM tasks WHERE id=?', (r['run']['task_id'],)).fetchone()
            comments = db.execute('SELECT author,body FROM task_comments WHERE task_id=? AND created_at<=? ORDER BY id', (r['run']['task_id'], r['run']['started_at'])).fetchall()
        if task:
            task = SimpleNamespace(**dict(task))
            comments = [SimpleNamespace(**dict(c)) for c in comments]
            if not router.SENSITIVE.search(router.card_text(task, comments)):
                result.append(r)
    return result


def board_cards(root, board):
    with summary.ro(root / 'kanban/boards' / board / 'kanban.db') as db:
        return [dict(r) for r in db.execute("SELECT id,status,idempotency_key,created_at,completed_at FROM tasks WHERE idempotency_key LIKE 'ask:reglage-routeur:%' OR idempotency_key LIKE 'reglage-routeur:%'")]


def key_phrases(key, current=None):
    profile, typ, dec, threshold, target = key.split(',')
    cards = f"cartes {profile} " + ('liées à un dépôt' if typ == 'worktree' else 'sans dépôt')
    if dec == 'aucune':
        condition = "quand le routeur n'a pas de réponse"
        short = ', sans réponse du routeur'
    else:
        condition = f'quand le routeur choisit {dec.title()}'
        short = ''
        if threshold != '-':
            percent = int(float(threshold)*100)
            condition += f' avec moins de {percent} % de confiance'
            short = f', confiance sous {percent} %'
    return cards, condition, f'{(current or ('repli' if dec == 'aucune' else dec)).title()} → {target.title()} : {cards}{short}'


def measures(rows, cards, board, models):
    bykey = {c['idempotency_key']: c for c in cards}
    keys = sorted({c['idempotency_key'][len(ASK):].removeprefix('retour:') for c in cards if c['idempotency_key'].startswith(ASK)} | {c['idempotency_key'][len(APPLY):].removeprefix('retour:') for c in cards if c['idempotency_key'].startswith(APPLY)})
    settings = []
    for key in keys:
        parts = key.split(',')
        if len(parts) != 5:
            continue
        profile, typ, dec, threshold, target = parts
        question = bykey.get(ASK + key); app = bykey.get(APPLY + key); back = bykey.get(APPLY + 'retour:' + key)
        after = [r for r in rows if (r.get('event') or {}).get('rule') == key]
        start = min((r['run']['started_at'] for r in after), default=None)
        before = [r for r in rows if start is not None and start-30*86400 <= r['run']['started_at'] < start and not (r.get('event') or {}).get('rule') and r['run'].get('profile') == profile and kind(r) == typ and decision(r) and decision(r)[0] == dec and (threshold == '-' or r.get('confidence') is not None and r['confidence'] < float(threshold))]
        old = next((decision(r)[1] for r in after if decision(r)), None)
        amount, count = saving(after, old, models, reverse=True) if old in models else (None, 0)
        if back and back['status'] == 'done': status = 'retire'
        elif app and app['status'] == 'done': status = 'actif' if after else 'installe'
        elif app and app['status'] == 'archived': status = 'refuse'
        elif app: status = 'en_application'
        elif question and question['status'] in ('done', 'archived'): status = 'refuse'
        else: status = 'propose'
        card = app or question or back
        settings.append({'key': key, 'label': key_phrases(key, old)[2], 'status': status, 'task_id': card['id'] if card else None, 'board': board, 'applied_at': (app.get('completed_at') if app and app['status'] == 'done' else None), 'before': stats(before), 'after': stats(after), 'saving_usd': amount, 'runs_priced': count})
    return settings


def blocked_candidate(key, cards):
    parts = key.split(','); signature = parts[:3] + parts[4:]
    for card in cards:
        k = card['idempotency_key']
        if k.startswith(ASK): suffix = k[len(ASK):]; is_question = True
        elif k.startswith(APPLY): suffix = k[len(APPLY):]; is_question = False
        else: continue
        rollback = suffix.startswith('retour:'); suffix = suffix.removeprefix('retour:')
        p = suffix.split(',')
        if len(p) != 5: continue
        same = p[:3] + p[4:] == signature
        if suffix == key and (not is_question or rollback):
            return True
        refused = is_question and not rollback and card['status'] in ('done', 'archived') and not any(c['idempotency_key'] == APPLY + suffix and c['status'] == 'done' for c in cards)
        rolled_back = rollback and not is_question and card['status'] == 'done'
        if same and (refused or rolled_back):
            return True
    return False


def money(amount):
    return 'non mesuré' if amount is None else f'{abs(amount):.2f}'.replace('.', ',') + ' $'


def fp(s):
    return f"{s['first_pass']['ok']}/{s['first_pass']['judged']}"


def card_text(candidate, board, settings, omr_on, omr_profile, rollback=False):
    key = candidate['key']; profile, typ, dec, threshold, target = key.split(',')
    label, condition, _ = key_phrases(key, candidate.get('current'))
    current = candidate.get('current') or (dec if dec != 'aucune' else next((decision(r)[1] for r in candidate.get('rows', []) if decision(r)), target))
    title = f"Dire oui ou non : {'rendre à ' + current.title() if rollback else 'confier à ' + target.title()} les {label} {condition}"
    ran, ran_before = ('OMR' if runs_on(m, profile, omr_on, omr_profile) == 'omr' else m.title() for m in (target, current))
    before = candidate['before']; after = candidate['after'] if rollback else candidate['comparison']
    rows = candidate.get('rows', [])
    span = max(1, int((max((r['run']['started_at'] for r in rows), default=0)-min((r['run']['started_at'] for r in rows), default=0))/86400)+1)
    amount = candidate.get('saving_usd')
    day_label = 'jour' if span == 1 else 'jours'
    run_count = candidate.get('runs_priced', 0)
    measure = 'non mesurée' if amount is None else f"{money(amount)} en équivalent API sur {run_count} {'run' if run_count == 1 else 'runs'} en {span} {day_label}. Calcul : les mêmes tokens au tarif de {(current if rollback else target).title()}. Ce n'est pas une facture."
    examples = '\n'.join(f"- {textwrap.shorten(' '.join(str(r['run'].get('title') or 'Carte').split()), width=90, placeholder=' …')} ({r['run']['task_id']})" for r in sorted(rows, key=lambda r:r['run']['started_at'], reverse=True)[:3]) or '- Aucun exemple disponible.'
    latest = max((s for s in settings if s.get('applied_at')), key=lambda s:s['applied_at'], default=None)
    last = f"\n\n**Dernier réglage :** {latest['label']} : {fp(latest['before'])} avant, {fp(latest['after'])} après." if latest else ''
    action = 'Retour arrière' if rollback else 'Appliquer un réglage'
    appkey = APPLY + ('retour:' if rollback else '') + key
    slug = re.sub(r'[^a-z0-9-]+', '-', key.lower()).strip('-')
    description = f"{'Rendre à ' + current.title() if rollback else 'Confier à ' + target.title()} les {label} {condition}"
    question = 'Revenir en arrière ?' if rollback else 'Appliquer ce réglage ?'
    de = "d'" if current[0].lower() in 'aeiouh' else 'de '
    proposal = f"Les {label} {'reviennent à ' + current.title() if rollback else 'passent ' + de + current.title() + ' à ' + target.title()} {condition}."
    a, b = before['first_pass'], after['first_pass']
    if rollback:
        measures_text = f"Au premier passage, avant le réglage : {a['ok']} cartes réussies sur {a['judged']} ; après le réglage : {b['ok']} sur {b['judged']}. Runs rattrapés ensuite par un modèle plus fort : {before['rescued']} sur {before['runs']} avant, {after['rescued']} sur {after['runs']} après."
    else:
        measures_text = f"Au premier passage, {ran_before} réussit {a['ok']} cartes sur {a['judged']} dans ce cas ; {ran} en réussit {b['ok']} sur {b['judged']} sur les {label} que le routeur lui a données. Runs rattrapés ensuite par un modèle plus fort : {before['rescued']} sur {before['runs']} pour {ran_before}, {after['rescued']} sur {after['runs']} pour {ran}."
    economy_label = ('Surcoût mesuré' if amount is not None and amount < 0 else 'Économie mesurée depuis le réglage') if rollback else ('Surcoût estimé' if candidate.get('category') == 'faible' or amount is not None and amount < 0 else 'Économie estimée')
    risk = "Revenir en arrière rend le coût d'avant." if rollback else "La cible a peut-être reçu des cartes plus faciles. L'effet reste à prouver : il sera mesuré, et le retour arrière proposé si la réussite baisse."
    body = f'''**Next action:** Zacaria répond « oui » ou « non » en commentaire.

**Réglage proposé :** {proposal}

**{economy_label} :** {measure}

**Mesures :** {measures_text}

**Risque :** {risk}

**Exemples :**
{examples}{last}

**Question :** {question} oui / non

**Que faire de la réponse (agent) :**
1. Oui : appeler kanban_create sur le board {board}, titre « {description} », assignee builder, project hermes-gitflow, workspace_kind worktree, workspace_path /srv/hermes-ssd/workspaces/hermes-kanban-manager/{slug}, idempotency_key « {appkey} », body « {description} selon /home/hermes/repos/hermes-metrics/docs/router-settings.md, partie « {action} ». Accord de Zacaria : <ses mots>. », puis terminer cette carte avec « Oui ».
2. Non : terminer avec « Non », ne rien créer ; ce réglage ne sera plus proposé.
3. Autre réponse : bloquer à nouveau needs_input avec une question.'''
    return title, body


def atomic_write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(dir=path.parent, prefix='.router-settings-')
    try:
        with os.fdopen(fd, 'w') as f:
            json.dump(data, f, ensure_ascii=False)
        os.replace(name, path)
    finally:
        if os.path.exists(name): os.unlink(name)


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', type=Path, default=summary.root_path())
    parser.add_argument('--board', default='personal-projects')
    parser.add_argument('--min-runs', type=int)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args(argv)
    try:
        if args.min_runs is not None and args.min_runs < 1: raise ValueError('--min-runs doit être au moins 1')
        router = load_router(args.root)
        cards = board_cards(args.root, args.board)
        dates = [c.get('completed_at') for c in cards if c['status'] == 'done' and c['idempotency_key'].startswith(APPLY) and not c['idempotency_key'].startswith(APPLY+'retour:') and c.get('completed_at')]
        days = max(90, math.ceil((time.time()-min(dates))/86400)+31) if dates else 90
        base = routing.calculate_base(days, args.root)
        errors = [e for e in base['meta']['errors'] if e.startswith('Base ')]
        if errors: raise RuntimeError('; '.join(errors))
        rows = filtered_rows(args.root, base['rows'], router)
        settings = measures(rows, cards, args.board, router.MODELS)
        omr_on = not router.OMR_OFF.exists()
        selected = None; rollback = False
        result = 'rien'; text = 'Aucun réglage à proposer.'
        if any(c['status'] not in ('done', 'archived') for c in cards):
            result = 'attente'; text = "Une réponse ou l'application d'un réglage est attendue."
        else:
            for s in settings:
                before = rate(s['before']); after = rate(s['after']); f = s['after']['first_pass']
                if s['status'] == 'actif' and before is not None and after is not None and ((f['judged'] >= (args.min_runs or min_runs(args.root)) and after < before - .05) or f['judged'] - f['ok'] >= 3) and not any(c['idempotency_key'] in (ASK+'retour:'+s['key'], APPLY+'retour:'+s['key']) for c in cards):
                    selected = dict(s, rows=[r for r in rows if (r.get('event') or {}).get('rule') == s['key']]); rollback = True; break
            if not selected:
                now = base['meta']['period']['end']
                recent = [r for r in rows if now-30*86400 <= r['run']['started_at'] < now]
                minimum = args.min_runs or min_runs(args.root)
                selected = next ( (p for p in proposals(recent, minimum, router.MIN_CONFIDENCE, omr_on, router.OMR_PROFILE, router.MODELS) if not blocked_candidate(p['key'], cards)), None)
                if not selected:
                    near = [p for p in proposals(recent, 1, router.MIN_CONFIDENCE, omr_on, router.OMR_PROFILE, router.MODELS) if not blocked_candidate(p['key'], cards)]
                    if near:
                        count = max(min(p['before']['first_pass']['judged'], p['comparison']['first_pass']['judged']) for p in near)
                        if count < minimum:
                            text = f'Aucun réglage à proposer : le cas le plus proche a {count} runs jugés sur les {minimum} demandés.'
            if selected:
                result = 'retour' if rollback else 'proposition'; text = 'Un retour arrière est proposé.' if rollback else 'Un réglage est proposé.'
        task_id = None
        if selected:
            title, body = card_text(selected, args.board, settings, omr_on, router.OMR_PROFILE, rollback)
            if args.dry_run:
                print(title + '\n\n' + body); return 0
            env = dict(os.environ); env.pop('HERMES_KANBAN_DB', None); env.pop('HERMES_KANBAN_BOARD', None)
            cli = shutil.which('hermes') or str(Path.home()/'.local/bin/hermes')
            cmd = [cli, 'kanban', '--board', args.board, 'create', title, '--assignee', 'default', '--workspace', 'scratch', '--initial-status', 'blocked', '--idempotency-key', ASK+('retour:' if rollback else '')+selected['key'], '--model', router.MODELS['sonnet'], '--provider', router.PROVIDER, '--created-by', 'hermes-metrics', '--json', '--body-file', '-']
            p = subprocess.run(cmd, input=body, text=True, capture_output=True, env=env, check=True)
            task = json.loads(p.stdout); task_id = task.get('id') or task.get('task_id') or (task.get('task') or {}).get('id')
            if not task_id: raise RuntimeError('Carte créée mais identifiant absent de la réponse')
            cards = board_cards(args.root, args.board); settings = measures(rows, cards, args.board, router.MODELS)
        if not args.dry_run:
            atomic_write(summary.cache_path(args.root).parent/'router-settings.json', {'generated_at': time.time(), 'last': {'result': result, 'text': text, 'task_id': task_id}, 'settings': settings})
        print(text)
        return 0
    except Exception as exc:
        print(f'Erreur : {exc}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
