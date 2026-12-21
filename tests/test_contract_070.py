import pytest

from dashboard import hm_core, hm_summary, hm_activity, hm_routing


@pytest.mark.parametrize('status,kind,reason,cause', [
    ('blocked', 'transient', 'GPU occupé par une autre capture', 'environnement'),
    ('blocked', 'capability', 'Clé API manquante', 'environnement'),
    ('blocked', 'capability', 'Connecteur MCP non connecté', 'environnement'),
    ('blocked', 'capability', 'Aucun relais isolé pour ce banc n’est disponible', 'environnement'),
    ('blocked', 'transient', 'Le Mac exécute encore les captures d’une autre carte', 'environnement'),
    ('blocked', 'capability', "L'agent n'a pas le droit d'écrire sur le tableau", 'environnement'),
    ('blocked', 'capability', 'Installation hors du périmètre autorisé à ce profil', 'environnement'),
    ('blocked', 'capability', 'Envoi impossible : session MCP expirée', 'environnement'),
    ('blocked', 'capability', 'Le relais n’a pas pu être réalisé dans cette exécution, reprendre l’intégration', None),
    ('blocked', 'transient', 'Le shader GPU donne une image fausse', None),
    ('blocked', 'capability', 'Écriture hors profil interdite', 'environnement'),
    ('blocked', 'transient', 'Machine inaccessible par SSH', 'environnement'),
    ('blocked', 'capability', 'Le modèle a atteint sa limite de contexte', 'modele'),
    ('crashed', None, 'pid 123 exited with code 130 [owner admission settled interrupted]', 'environnement'),
    ('crashed', None, 'worker exited cleanly (rc=0) without calling kanban_complete — protocol violation', 'modele'),
    ('crashed', None, 'Iteration budget exhausted (500/500)', 'modele'),
    ('crashed', None, 'Texte inconnu', None),
    ('crashed', None, 'safety-filter refusal', None),
    ('timed_out', None, '', 'modele'),
])
def test_failure_causes(status, kind, reason, cause):
    run = {'outcome': status, 'error': reason}
    block = {'kind': kind, 'reason': reason}
    assert hm_core.failure_cause(run, block, None) == cause
    assert hm_core.issue(run, block, None) == {'modele': 'echec', 'environnement': 'environnement', None: 'autre'}[cause]


def test_level_failure_rate_only_judged():
    units = [dict(level='simple', model='fiction', outcome=x, tokens=None, api_cost_usd=None) for x in ('ok', 'echec', 'environnement', 'autre')]
    assert hm_summary.build_levels(units, None)['matrix'][0]['failure_rate'] == .5
    assert hm_summary.build_levels(units[2:], None)['matrix'][0]['failure_rate'] is None


def test_matrix_verdicts_choose_eligible_and_preserve_unpriced():
    def row(level, model, first, cost, n):
        return [dict(level=level, model=model, version='fiction-'+model, first=first,
                     issue='reussi' if first else 'echec', actual=cost) for _ in range(n)]
    rows = (row('simple', 'haiku', True, .1, 21) + row('simple', 'opus', True, 2, 20)
            + row('moyenne', 'sonnet', True, .5, 20) + row('complexe', 'omr', True, None, 21))
    matrix, verdicts = hm_routing.matrix_verdicts(rows)
    assert [v['reason'] for v in verdicts] == ['moins_cher', 'seul_mesure', 'donnees_minces']
    assert verdicts[0]['model'] == 'haiku' and verdicts[0]['compared']['model'] == 'opus'
    assert next(c for c in matrix if c['model'] == 'omr')['cost_usd'] is None


def test_subagent_title_extracts_task_and_truncates_at_word():
    assert hm_core.subagent_title('Subagent: CONTEXT: #123', 'CONTEXT: fictif\nTASK: Construire une lanterne. Puis tester.') == 'Construire une lanterne.'
    assert hm_core.subagent_title('Subagent: Construire une lanterne #12', '') == 'Construire une lanterne'


def test_activity_contract_columns_and_empty_verdicts():
    assert hm_activity.COLUMNS[-5:] == ['board', 'task_id', 'session_id', 'tool_calls', 'api_calls']
    result = hm_routing.empty(7)
    assert result['min_judged'] == 20
    assert [v['reason'] for v in result['verdicts']] == ['donnees_minces'] * 3
