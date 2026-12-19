# hermes-metrics

Plugin Hermes « Consommation » : un onglet (dashboard web + app desktop) et la commande `/usage-dashboard`. Il agrège l'usage des tokens de Hermes et suit les KPIs qui guident l'amélioration continue.

Port de l'extension d'origine « Consommation » (archive `token-usage-dashboard.tar`, rapport de faisabilité joint à la carte `t_be506ed1` du board personal-projects).

## Ce que mesure l'onglet

L'onglet prévu rassemble la consommation Hermes, les niveaux de travail et les indicateurs existants de Pilotage. **Travail en cours : l'onglet et son API ne sont pas encore disponibles.**

## Comment c'est calculé

La complexité utilise les seuils de la décision 2 et exclut les tokens. Les coûts sont des équivalents tarif API estimés et les abonnements sont indiqués comme inclus. Les données historiques sont lues en lecture seule ; les événements fins seront enregistrés à partir de l'installation.

## Objectif

« Le but de tout ça c'est d'agréger des données sur l'utilisation de mes tokens, et de monitorer des KPIs qui serviront à guider l'amélioration continue. » (Zacaria, 20/12/2026)

## Décisions

1. Le plugin mesure Hermes seul, pas les bases d'origine de la tour (Zacaria, 20/12/2026).
2. Chaque unité de travail porte un niveau **simple / moyenne / complexe** (demande de Zacaria, 20/12/2026). Règle reprise de l'extension, 6 points : appels d'outils (15 et 60), durée active (5 et 20 min), appels au modèle (20 et 80) ; 0–1 = simple, 2–4 = moyenne, 5+ = complexe ; tokens exclus. Appliquée aux runs Kanban, aux sous-agents et aux tours de l'agent principal (une demande → la réponse). Seuils réglables dans les réglages du plugin. *Choix de l'agent : unités et réglage.*
3. Le niveau est croisé avec le modèle, les tokens, le coût estimé et l'échec, pour répondre à « quel modèle sur quel niveau, à quel coût » (ex. un modèle haut de gamme sur des tâches simples). *Choix de l'agent.*
4. Les KPIs déjà calculés par Pilotage (« Tickets livrés sans toi » dans `GET /metrics`, tokens par carte livrée dans `scripts/kpi_tokens_per_card.py`) sont réutilisés, pas recalculés.
5. Historique depuis `~/.hermes/state.db` (lecture seule, requêtes indexées, cache) ; zoom à l'heure ou 5 min, approbations et `clarify` enregistrés à partir de l'installation par hooks (`post_api_request`, `post_approval_response`, `on_human_input_resolved`) dans la base SQLite du plugin.
6. Les coûts sont des estimations au tarif API, affichées comme telles ; les abonnements sont « inclus ». Les compteurs Claude (coût estimé incohérent avec les tokens) sont vérifiés avant d'être affichés.
7. Interface : UI de l'app Hermes (variables du thème, ni couleur ni police propres), comme Pilotage.
8. Pas de remote GitHub pour l'instant.
