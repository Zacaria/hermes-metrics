import importlib.util
import re
import sqlite3
import time
from pathlib import Path
from types import SimpleNamespace

import pytest


def module():
    path = Path(__file__).resolve().parents[1] / 'scripts/propose_router_setting.py'
    assert path.is_file(), 'Le script de proposition manque'
    spec = importlib.util.spec_from_file_location('router_settings', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def row(model, n, ok=True, confidence=.55, profile='worker', timestamp=None, rule=None, tokens=100):
    event = {'decider': 'jev', 'reason': f'{model} p={confidence}', 'model': model}
    if rule: event['rule'] = rule
    return {'event': event, 'model': model, 'run': {'profile': profile, 'workspace_kind': 'worktree', 'task_id': str(n), 'title': f'Carte {n}', 'started_at': timestamp or time.time()-100}, 'board': 'fiction', 'first': ok, 'confidence': confidence, 'rescued_by': None, 'actual': tokens * {'haiku': .01, 'sonnet': .02, 'opus': .05}[model], 'usage': [{'model': model, 'billing_provider': 'fake', 'input_tokens': tokens}]}


@pytest.fixture
def mod(monkeypatch):
    m = module()
    monkeypatch.setattr(m.summary, 'price_usage', lambda model, provider, u: {'api_equivalent_usd': u['input_tokens'] * {'haiku': .01, 'sonnet': .02, 'opus': .05}.get(model, 0)})
    return m


def test_thin_data_produces_nothing(mod):
    assert mod.proposals([], 20, .5, False, 'builder') == []
    assert mod.proposals([row('opus', i) for i in range(19)], 20, .5, False, 'builder') == []


def test_cheap_target_uses_same_tokens_and_lowest_sufficient_threshold(mod):
    expensive = [row('opus', i, tokens=100) for i in range(20)]
    cheap = [row('sonnet', 100+i, confidence=.9, tokens=1) for i in range(20)]
    candidate = mod.proposals(expensive + cheap, 20, .5, False, 'builder')[0]
    assert candidate['key'] == 'worker,worktree,opus,0.6,sonnet'
    assert candidate['saving_usd'] == pytest.approx(60)
    assert candidate['runs_priced'] == 20


def test_comparison_counts_the_model_that_really_ran(mod):
    opus = [row('opus', i, profile='builder') for i in range(20)]
    sonnet = [row('sonnet', 100+i, profile='builder') for i in range(20)]
    for r in sonnet[:10]: r['model'] = 'omr'
    assert mod.proposals(opus + sonnet, 20, .5, False, 'builder') == []
    assert mod.proposals(opus + sonnet, 10, .5, False, 'builder')[0]['comparison']['first_pass'] == {'ok': 10, 'judged': 10}
    for r in sonnet: r['model'] = 'omr'
    assert mod.proposals(opus + sonnet, 20, .5, False, 'builder') == []


def test_no_saving_proposed_towards_or_from_omr(mod):
    opus = [row('opus', i, profile='builder') for i in range(20)]
    omr = [dict(row('sonnet', 100+i, profile='builder'), model='omr') for i in range(20)]
    haiku = [row('haiku', 200+i, profile='builder') for i in range(20)]
    assert mod.proposals(opus + omr + haiku, 20, .5, True, 'builder') == []


def test_weak_omr_runs_are_named_omr(mod):
    omr = [dict(row('sonnet', i, i < 15, profile='builder'), model='omr') for i in range(20)]
    candidate = mod.proposals(omr, 20, .5, True, 'builder')[0]
    assert (candidate['category'], candidate['target'], candidate['saving_usd']) == ('faible', 'opus', None)
    body = mod.card_text(candidate, 'fiction', [], True, 'builder')[1]
    assert 'OMR réussit 15 cartes sur 20' in body and 'non mesurée' in body


def test_weak_upgrades_and_environment_does_not_count(mod):
    rows = [row('haiku', i, ok=i >= 4) for i in range(20)]
    rows += [row('haiku', 30+i, ok=None) for i in range(15)]
    p = mod.proposals(rows, 20, .5, False, 'builder')
    assert p[0]['key'] == 'worker,worktree,haiku,0.6,sonnet'
    assert p[0]['before']['first_pass'] == {'ok': 16, 'judged': 20}
    assert p[0]['category'] == 'faible'


def test_rule_runs_excluded_and_omr_noop_skipped(mod):
    rows = [row('haiku', i, ok=False, profile='builder') for i in range(20)]
    assert mod.proposals(rows, 20, .5, True, 'builder') == []
    for r in rows: r['event']['rule'] = 'x'
    assert mod.proposals(rows, 20, .5, False, 'builder') == []


def test_refusal_covers_every_threshold(mod):
    card = {'idempotency_key': 'ask:reglage-routeur:worker,worktree,opus,0.6,sonnet', 'status': 'done'}
    assert mod.blocked_candidate('worker,worktree,opus,0.8,sonnet', [card])
    assert not mod.blocked_candidate('worker,worktree,opus,0.8,haiku', [card])


def test_applied_before_after_and_same_token_saving(mod):
    key = 'worker,worktree,opus,0.6,sonnet'; now = time.time()
    before = [row('opus', i, timestamp=now-200) for i in range(4)]
    after = [row('opus', 10+i, ok=i>0, timestamp=now-100, rule=key) for i in range(3)]
    for r in after: r['actual'] = 2; r['usage'][0]['model'] = 'sonnet'
    cards = [{'idempotency_key': 'reglage-routeur:'+key, 'status': 'done', 'id': 't', 'completed_at': now-150}]
    setting = mod.measures(before+after, cards, 'fiction', {m:m for m in mod.MODELS_ORDER})[0]
    assert setting['status'] == 'actif'
    assert setting['before']['first_pass'] == {'ok':4,'judged':4}
    assert setting['after']['first_pass'] == {'ok':2,'judged':3}
    assert setting['saving_usd'] == pytest.approx(9)


def test_saving_ignores_auxiliary_and_actual(mod):
    r = row('opus', 1)
    expected = mod.saving([r], 'sonnet', {m:m for m in mod.MODELS_ORDER})
    r['actual'] = 999
    r['usage'].append({'task':'compression', 'model':'haiku', 'input_tokens':500})
    assert mod.saving([r], 'sonnet', {m:m for m in mod.MODELS_ORDER}) == expected
    assert mod.saving([{'usage': [r['usage'][1]]}], 'sonnet', {m:m for m in mod.MODELS_ORDER}) == (None, 0)


def test_sensitive_comments_are_cut_off_per_run(mod, tmp_path):
    path = tmp_path/'kanban/boards/fiction/kanban.db'; path.parent.mkdir(parents=True)
    with sqlite3.connect(path) as db:
        db.execute('CREATE TABLE tasks(id TEXT,title TEXT,body TEXT,assignee TEXT,workspace_kind TEXT)')
        db.execute('CREATE TABLE task_comments(id INTEGER,task_id TEXT,author TEXT,body TEXT,created_at REAL)')
        db.execute("INSERT INTO tasks VALUES ('0','Ordinaire','texte','builder','worktree')")
        db.execute("INSERT INTO task_comments VALUES (1,'0','human','token',150)")
    router = SimpleNamespace(REVIEWER='reviewer', SENSITIVE=re.compile('token'), card_text=lambda task, comments: task.title + ' ' + ' '.join(c.body for c in comments))
    early, late = row('opus', 0, timestamp=100), row('opus', 0, timestamp=200)
    assert mod.filtered_rows(tmp_path, [early, late], router) == [early]


def test_wording_for_proposal_and_rollback(mod):
    rows = [row('opus', i, profile='builder') for i in range(20)] + [row('sonnet', 30+i, profile='builder') for i in range(20)]
    candidate = mod.proposals(rows, 20, .5, False, 'builder')[0]
    title, body = mod.card_text(candidate, 'fiction', [], False, 'builder')
    assert title == 'Dire oui ou non : confier à Sonnet les cartes builder liées à un dépôt quand le routeur choisit Opus avec moins de 60 % de confiance'
    assert "Les cartes builder liées à un dépôt passent d'Opus à Sonnet quand le routeur choisit Opus avec moins de 60 % de confiance." in body
    assert 'Sonnet en réussit 20 sur 20' in body
    candidate['after'] = candidate['comparison']; candidate['saving_usd'] = None
    title, body = mod.card_text(candidate, 'fiction', [], False, 'builder', True)
    assert title.startswith('Dire oui ou non : rendre à Opus les cartes builder liées à un dépôt')
    assert 'Économie mesurée depuis le réglage' in body and 'non mesurée' in body
    assert "Revenir en arrière rend le coût d'avant." in body


def test_sensitive_and_reviewer_excluded(mod, tmp_path):
    path = tmp_path/'kanban/boards/fiction/kanban.db'; path.parent.mkdir(parents=True)
    with sqlite3.connect(path) as db:
        db.execute('CREATE TABLE tasks(id TEXT,title TEXT,body TEXT,assignee TEXT,workspace_kind TEXT)')
        db.execute('CREATE TABLE task_comments(id INTEGER,task_id TEXT,author TEXT,body TEXT,created_at REAL)')
        db.executemany('INSERT INTO tasks VALUES (?,?,?,?,?)', [(str(i),'Ordinaire','texte','builder','worktree') for i in range(3)])
        db.execute("INSERT INTO task_comments VALUES (1,'1','human','payment',1)")
    router = SimpleNamespace(REVIEWER='reviewer', SENSITIVE=re.compile('payment'), card_text=lambda task, comments: task.title + ' '.join(c.body for c in comments))
    assert [r['run']['task_id'] for r in mod.filtered_rows(tmp_path, [row('opus',0),row('opus',1),row('opus',2,profile='reviewer')], router)] == ['0']


def test_fallback_parsing_and_retained_model_ignored(mod):
    r = row('sonnet', 0); r['event'] = {'decider':'none','reason':'fallback sonnet via omr: timeout'}
    assert mod.decision(r) == ('aucune','sonnet')
    r['event']['reason'] = 'profile model kept: sensitive'
    assert mod.decision(r) is None


def test_old_application_extends_history_before_loading(mod, tmp_path, monkeypatch):
    now = time.time(); seen = []
    router = SimpleNamespace(OMR_OFF=tmp_path/'off', OMR_PROFILE='builder', MIN_CONFIDENCE=.5, MODELS={m:m for m in mod.MODELS_ORDER})
    monkeypatch.setattr(mod, 'load_router', lambda root: router)
    monkeypatch.setattr(mod, 'board_cards', lambda *args: [{'idempotency_key':'reglage-routeur:worker,worktree,opus,0.6,sonnet', 'status':'done', 'id':'t', 'completed_at':now-100*86400}])
    monkeypatch.setattr(mod.routing, 'calculate_base', lambda days, root: (seen.append(days) or {'meta': {'errors': [], 'period': {'end': now}}, 'rows': []}))
    monkeypatch.setattr(mod, 'filtered_rows', lambda *args: [])
    assert mod.main(['--dry-run', '--root', str(tmp_path)]) == 0
    assert seen[0] >= 131


def test_near_miss_explains_minimum(mod, tmp_path, monkeypatch, capsys):
    now = time.time()
    rows = [row('opus', i) for i in range(17)] + [row('sonnet', 30+i) for i in range(20)]
    router = SimpleNamespace(OMR_OFF=tmp_path/'off', OMR_PROFILE='builder', MIN_CONFIDENCE=.5, MODELS={m:m for m in mod.MODELS_ORDER})
    monkeypatch.setattr(mod, 'load_router', lambda root: router)
    monkeypatch.setattr(mod, 'board_cards', lambda *args: [])
    monkeypatch.setattr(mod.routing, 'calculate_base', lambda *args: {'meta': {'errors': [], 'period': {'end': now}}, 'rows': rows})
    monkeypatch.setattr(mod, 'filtered_rows', lambda root, rows, router: rows)
    assert mod.main(['--dry-run', '--root', str(tmp_path)]) == 0
    assert '17 runs jugés sur les 20 demandés' in capsys.readouterr().out


def test_open_card_blocks_all_creation(mod, tmp_path, monkeypatch, capsys):
    router = SimpleNamespace(OMR_OFF=tmp_path/'off', OMR_PROFILE='builder', MIN_CONFIDENCE=.5, MODELS={m:m for m in mod.MODELS_ORDER})
    monkeypatch.setattr(mod, 'load_router', lambda root: router)
    monkeypatch.setattr(mod.routing, 'calculate_base', lambda *args: {'meta': {'errors': [], 'period': {'end': time.time()}}, 'rows': []})
    monkeypatch.setattr(mod, 'filtered_rows', lambda *args: [])
    monkeypatch.setattr(mod, 'board_cards', lambda *args: [{'idempotency_key': 'ask:reglage-routeur:worker,worktree,opus,0.6,sonnet', 'status':'blocked', 'id':'t'}])
    assert mod.main(['--dry-run', '--root', str(tmp_path)]) == 0
    assert 'attend' in capsys.readouterr().out
    assert not (tmp_path/'plugin-data').exists()


def test_drop_prioritises_rollback(mod, tmp_path, monkeypatch, capsys):
    router = SimpleNamespace(OMR_OFF=tmp_path/'off', OMR_PROFILE='builder', MIN_CONFIDENCE=.5, MODELS={m:m for m in mod.MODELS_ORDER})
    monkeypatch.setattr(mod, 'load_router', lambda root: router)
    monkeypatch.setattr(mod.routing, 'calculate_base', lambda *args: {'meta': {'errors': [], 'period': {'end': time.time()}}, 'rows': []})
    monkeypatch.setattr(mod, 'filtered_rows', lambda *args: [])
    monkeypatch.setattr(mod, 'board_cards', lambda *args: [])
    setting = {'key':'worker,worktree,opus,0.6,sonnet', 'status':'actif', 'before':{'runs':20,'first_pass':{'ok':20,'judged':20},'rescued':0}, 'after':{'runs':20,'first_pass':{'ok':17,'judged':20},'rescued':0}, 'saving_usd':None, 'runs_priced':0, 'applied_at':1, 'label':'Test'}
    monkeypatch.setattr(mod, 'measures', lambda *args: [setting])
    assert mod.main(['--dry-run', '--root', str(tmp_path)]) == 0
    output = capsys.readouterr().out
    assert 'Revenir en arrière ?' in output
    assert 'reglage-routeur:retour:' in output
    assert '20/20' in output and '17/20' in output
    assert not (tmp_path/'plugin-data').exists()


def test_min_runs_config_and_invalid_values(mod, tmp_path):
    p = tmp_path/'config.yaml'
    p.write_text('plugins:\n  entries:\n    hermes-metrics:\n      settings:\n        router_min_runs: 7\n')
    assert mod.min_runs(tmp_path) == 7
    p.write_text('plugins:\n  entries:\n    hermes-metrics:\n      settings:\n        router_min_runs: 0\n')
    assert mod.min_runs(tmp_path) == 20


def test_database_error_stops_before_filtering(mod, tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(mod, 'load_router', lambda root: object())
    monkeypatch.setattr(mod.routing, 'calculate_base', lambda *args: {'meta': {'errors': ['Base Kanban illisible : fiction']}, 'rows': []})
    monkeypatch.setattr(mod, 'board_cards', lambda *args: [])
    monkeypatch.setattr(mod, 'filtered_rows', lambda *args: pytest.fail('filter after database error'))
    assert mod.main(['--dry-run', '--root', str(tmp_path)]) == 1
    assert 'Base Kanban illisible' in capsys.readouterr().err
    assert not (tmp_path/'plugin-data').exists()


def test_cached_settings_are_read_each_time_and_not_project_filtered(tmp_path, monkeypatch):
    import json
    from dashboard import hm_routing as routing, hm_summary
    monkeypatch.setattr(hm_summary, 'root_path', lambda: tmp_path)
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path/'cache'))
    key = (str(tmp_path), 7)
    base = {'meta': routing.empty(7), 'rows': []}
    routing.CACHE[key] = (time.time(), base)
    try:
        assert routing.get_cached(7, 'fiction')['settings'] is None
        p = tmp_path/'cache/router-settings.json'; p.parent.mkdir()
        p.write_text(json.dumps({'generated_at': 1, 'last': {'text':'Test'}, 'settings': []}))
        assert routing.get_cached(7, 'fiction')['settings']['last']['text'] == 'Test'
        p.write_text('{')
        assert routing.get_cached(7)['settings'] is None
    finally:
        routing.CACHE.pop(key, None)


def test_fallback_label_names_the_fallback_not_a_model(mod):
    assert mod.key_phrases('worker,autre,aucune,-,haiku')[2] == 'Repli → Haiku : cartes worker sans dépôt, sans réponse du routeur'


def test_application_card_carries_the_router_project(mod):
    candidate = mod.proposals([row('opus', i) for i in range(20)] + [row('sonnet', 30+i) for i in range(20)], 20, .5, False, 'builder')[0]
    assert 'project hermes-gitflow' in mod.card_text(candidate, 'fiction', [], False, 'builder')[1]
