# hermes-metrics 0.4.2

A « Consommation » (usage) tab for [Hermes Agent](https://hermes-agent.nousresearch.com/docs): tokens and API-equivalent cost per model, project and task, cache reuse, a 53-week calendar, how long and how much each unit of work took, and ranked improvement leads. It reads your Hermes `state.db` read-only and records finer events through plugin hooks. Works in the web dashboard and the desktop app, follows the Hermes theme. The interface is in French.

```sh
hermes plugins install Zacaria/hermes-metrics --enable
```

Companion of [Pilotage](https://github.com/Zacaria/hermes-pilotage). MIT licence.

![Onglet Consommation : chiffres clés, pistes d'amélioration, évolution dans le temps](docs/img/vue-ensemble.png)

*Captures faites avec les données d'exemple de `tests/fixtures/`, pas avec un vrai usage.*

---

Plugin Hermes « Consommation » : un onglet (dashboard web + app desktop) et la commande `/usage-dashboard`. Il agrège l'usage des tokens de Hermes et suit les KPIs qui guident l'amélioration continue.

## Ce que mesure l'onglet

L'onglet rassemble les tokens par modèle, les travaux et leur niveau et les indicateurs existants de Pilotage. Les demandes et cartes en attente de toi ne sont pas listées ici : elles relèvent de Pilotage (0.3.5).

### Explorer l’activité

L'en-tête affiche la version du plugin (« v0.4.2 »), lue dans le bundle chargé par la page : après un rechargement, c'est la preuve que la nouvelle version tourne. **Flux**, **Agents**, **Autonomie** et **Résultats** portent leurs vues propres. Les validations manuelles sont enregistrées depuis la 0.3.0 : règle et choix seulement, jamais la commande.

<img src="docs/img/mobile.png" alt="Onglet Consommation sur mobile (390 px)" width="260" align="right">

Le bandeau présente aussi parallélisme, autonomie, temps bloqué et cartes livrées ; le sélecteur de **Modèles** permet de changer de métrique du graphique.

Dans **Modèles**, tirer sur les colonnes sélectionne une plage ; « Retour » et « Période entière » permettent de revenir en arrière. Cette plage filtre les graphiques et la liste de travail, sans modifier les chiffres clés. Le détail à l'heure ou par cinq minutes dépend des données enregistrées depuis l'installation. **Travail** montre le parallélisme, les unités et leur durée et coût estimé. Dans « Durée et coût », chaque point est une unité : le survol (ou un tap sur mobile) affiche son titre, son modèle, sa durée et son coût ; les 10 plus coûteuses et les 10 plus longues sont cerclées et nommées dans la bulle. Au-delà de 2 000 unités, les points superposés (même cellule de 3 px) sont regroupés derrière le plus coûteux, dont la bulle liste les autres. **Objectifs** compare les indicateurs à la période précédente et aux seuils configurés dans Plugins › Consommation › Réglages ; une mesure absente est indiquée « non mesuré ».

![Onglet Objectifs : indicateurs, période précédente, seuil et statut](docs/img/objectifs.png)

## Vues de consommation (0.4.2)

Les chiffres clés incluent la réutilisation du cache et le coût par million, comparés à la période précédente. Les pistes d'amélioration apparaissent sous les chiffres clés et conduisent au détail correspondant.

La section « Modèles, projets et jours » réunit les lectures et écritures de cache, le coût par million et son évolution, les projets, 53 semaines d'activité et le profil horaire. Cliquer sur un modèle, un projet ou un jour recoupe les autres blocs : les modèles suivent le projet et le jour, les projets suivent le modèle et le jour, le calendrier suit le modèle et le projet, et le profil horaire suit les trois. Les filtres sont dans l'adresse et le bouton Retour les annule. Le survol, le tap ou le focus affichent les détails des graphiques et des lignes. Le coût complet des sessions et de leurs descendants reste dans Consommation. Les montants sont des équivalents API et les dates sont celles du début de session à Paris ; une valeur inconnue n'est pas une dépense nulle.

La réutilisation est le rapport entre les lectures de cache et la somme des entrées, écritures et lectures de cache. La part des écritures est leur coût divisé par le coût total ; le coût par million est le coût total divisé par tous les tokens, multiplié par un million.

## Pistes d'amélioration

Les règles déterministes retiennent au plus cinq pistes classées par impact estimé :

1. Tâches simples sur un modèle haut de gamme (Opus, Fable, Mythos, Astra) : économie estimée en valorisant son mélange de tokens au tarif du modèle moins cher de la même famille (Claude → claude-sonnet-5-5, GPT → gpt-6.1-terra) ; afficher dès 1 $ d'économie. La matrice vient du résumé déjà calculé.
2. Écritures de cache : au moins 20 % du coût mesuré.
3. Réutilisation de cache : moins de 90 % pour un modèle représentant au moins 5 % du coût.
4. Projet dominant : au moins 30 % du coût.
5. Coût par million : hausse d'au moins 20 % sur le dernier tiers contre les deux premiers tiers (période d'au moins 7 jours).
6. Sous-agents : tâches où ils coûtent plus que la session propre, si leurs coûts totalisent au moins 10 % du coût.

Ces pistes sont des signaux, pas des économies garanties : changer de modèle peut changer la qualité. Les tarifs inconnus et le résumé non encore chargé limitent leur couverture.

## Équivalent API (0.3.6)

Le coût en tarif API se calcule avec la table de tarifs de Hermes (`agent/usage_pricing.py`, tarifs publics des fournisseurs, par ex. Opus 5.5 à 4 $/20 $ le million de tokens d'entrée/sortie, page https://platform.claude.com/docs/en/about-claude/pricing). Si cette table ne se charge pas, l'en-tête dit « Tarifs Hermes indisponibles » et le dernier résumé chiffré reste affiché.

## Lisibilité (0.3.4)

*Choix de l’agent* : une icône dollar distingue Consommation dans la navigation. Les infobulles présentent les détails ligne par ligne sans sortir de l’écran ; les bandes de survol sont alignées sur les colonnes.

## Lisibilité des graphiques (0.3.3)

*Choix de l’agent* pour répondre aux retours : colonnes empilées par modèle, par heure jusqu’à trois jours (si le détail existe), sinon par jour ; légende cliquable pour masquer un modèle ; bande de survol sur toute la hauteur du graphe ; périodes et zoom rassemblés au-dessus du graphe. Les données fines indisponibles restent signalées.

Le Gantt regroupe les unités par type, chaque groupe peut être replié. La recherche filtre les titres, le tri propose les plus récentes ou les plus longues, et 60 lignes sont affichées avant « Voir tout ». Une représentation agrégée par densité est reportée à une version ultérieure.

## Comment c'est calculé

La complexité utilise les seuils de la décision 2 et exclut les tokens. Les coûts sont des équivalents tarif API estimés et les abonnements sont indiqués comme inclus. Les données historiques sont lues en lecture seule et rattachées à la date de début de session ; les événements fins sont enregistrés à partir de l'installation. Les tokens des tours sont répartis selon leur nombre de réponses du modèle. Les interruptions de plus de dix minutes ne comptent pas dans leur durée active.

Les coûts sont recalculés au tarif actuel de Hermes (`agent/usage_pricing.py`), jamais repris de `estimated_cost_usd` : chaque ligne y est valorisée au tarif du jour où elle a été enregistrée, environ 25 % au-dessus du tarif actuel pour Claude. Les tokens comptent les lectures de cache, affichées à part : sur Claude, elles pèsent environ 120 fois les tokens d'entrée et de sortie. C'est ce qui rendait incohérent l'ancien relevé (787 sessions, 15,6 M tokens, 2 194 $).

Un run Kanban arrêté par un mur de quota (`rate_limited`) ou repris à la main (`reclaimed`) n'est pas une unité de travail : la carte repart et le modèle n'a rien produit. Un run est en échec s'il plante, abandonne, dépasse son délai ou ne démarre pas. Un sous-agent est en échec quand sa session ne s'est pas fermée normalement.

Les KPIs « Tickets livrés sans toi » et « Tokens par carte livrée » viennent de `scripts/kpi_tokens_per_card.py`, gardé en cache 10 minutes. Le script vivait dans Pilotage jusqu'à sa 3.17.1 ; il est maintenant livré avec Consommation et lit toujours les règles de livraison (`sans_toi`) dans le `plugin_api.py` de Pilotage installé.

Les projets portent le nom du projet Hermes (`hermes project list`) dont un dossier contient celui de la session ; un worktree de carte (`/srv/hermes-ssd/workspaces/<dépôt>/…`) compte pour le dépôt `~/repos/<dépôt>`. Sans projet, c'est le nom du dossier.

Contrat de l'API : `docs/api.md`.

## Installer et mettre à jour

Chaque profil Hermes charge ses propres plugins : installer le plugin dans chaque profil dont les agents doivent être mesurés. Toutes les copies écrivent dans la même base `~/.hermes/plugin-data/hermes-metrics/events.db`.

```sh
hermes plugins install file:///home/hermes/repos/hermes-metrics --enable
for p in builder copywriter cyril marketing release researcher reviewer; do
  hermes -p "$p" plugins install file:///home/hermes/repos/hermes-metrics --enable
done
# mise à jour : même boucle avec `plugins update hermes-metrics`
```

## Objectif

« Le but de tout ça c'est d'agréger des données sur l'utilisation de mes tokens, et de monitorer des KPIs qui serviront à guider l'amélioration continue. » (Zacaria, 20/12/2026)

## Décisions

1. Le plugin mesure Hermes seul (Zacaria, 20/12/2026).
2. Chaque unité de travail porte un niveau **simple / moyenne / complexe** (demande de Zacaria, 20/12/2026). Règle à 6 points : appels d'outils (15 et 60), durée active (5 et 20 min), appels au modèle (20 et 80) ; 0–1 = simple, 2–4 = moyenne, 5+ = complexe ; tokens exclus. Appliquée aux runs Kanban, aux sous-agents et aux tours de l'agent principal (une demande → la réponse). Seuils réglables dans les réglages du plugin. *Choix de l'agent : unités et réglage.*
3. Le niveau est croisé avec le modèle, les tokens, le coût estimé et l'échec, pour répondre à « quel modèle sur quel niveau, à quel coût » (ex. un modèle haut de gamme sur des tâches simples). *Choix de l'agent.*
4. Les KPIs déjà calculés par Pilotage (« Tickets livrés sans toi » dans `GET /metrics`, tokens par carte livrée dans `scripts/kpi_tokens_per_card.py`, repris de Pilotage) sont réutilisés, pas recalculés.
5. Historique depuis `~/.hermes/state.db` (lecture seule, requêtes indexées, cache) ; zoom à l'heure ou 5 min, approbations et `clarify` enregistrés à partir de l'installation par hooks (`post_api_request`, `post_approval_response`, `on_human_input_resolved`) dans la base SQLite du plugin.
6. Les coûts sont des estimations au tarif API, affichées comme telles ; les abonnements sont « inclus ». Les compteurs Claude (coût estimé incohérent avec les tokens) sont vérifiés avant d'être affichés.
7. Interface : UI de l'app Hermes (variables du thème, ni couleur ni police propres), comme Pilotage.
8. Dépôt public `Zacaria/hermes-metrics` (Zacaria, 20/12/2026).