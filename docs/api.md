# API de l'onglet Consommation

Base : `/api/plugins/hermes-metrics/`. Lecture seule.

## `GET summary?days=1|7|30|90`

Réponse JSON (toutes les dates en secondes epoch, coûts en dollars US « équivalent tarif API », jamais facturés) :

```json
{
  "contract": "0.7.0",
  "generated_at": 1766190000,
  "warming": false,
  "period": {"days": 7, "start": 1765585200, "end": 1766190000},
  "thresholds": {"tools": [15, 60], "minutes": [5, 20], "calls": [20, 80]},
  "overview": {
    "tokens": {"value": 912000000, "previous": 801000000,
               "input": 30000000, "output": 9000000, "cache_read": 860000000, "cache_write": 13000000},
    "api_cost_usd": {"value": 3120.5, "previous": 2890.1, "included_share": 0.97},
    "units": {"value": 640, "previous": 590},
    "sans_toi": {"pct": 93.3, "numerateur": 249, "denominateur": 267},
    "tokens_per_card": {"value": 18200000, "cards": 249}
  },
  "series": {
    "bucket": "day",
    "models": ["claude-opus-5-5", "gpt-6.1-terra"],
    "points": [{"t": 1765585200, "by_model": {"claude-opus-5-5": 120000000, "gpt-6.1-terra": 40000000}}],
    "note": "Détail horaire disponible depuis l'installation du plugin."
  },
  "models": [
    {"model": "claude-opus-5-5", "provider": "claude-subscription-directsdk-experimental",
     "billing": "inclus", "sessions": 520, "calls": 14000,
     "tokens": {"input": 1, "output": 1, "cache_read": 1, "cache_write": 1, "total": 4},
     "api_cost_usd": 2589.6, "pricing_known": true}
  ],
  "levels": {
    "matrix": [{"level": "simple", "model": "claude-opus-5-5", "units": 120, "tokens": 9000000,
                "api_cost_usd": 210.0, "failure_rate": 0.08}],
    "flags": [{"model": "claude-opus-5-5", "level": "simple", "units": 120,
               "api_cost_usd": 210.0, "share_of_spend": 0.07}]
  },
  "levels_total": {"simple": 120, "moyenne": 100, "complexe": 80},
  "projects": [{"name": "Atelier", "hermes_project": true, "api_cost_usd": 120.5, "previous_api_cost_usd": 100.0,
                "tokens": 30000000, "previous_tokens": 28000000, "units": 40, "previous_units": 35,
                "levels": {"simple": 20, "moyenne": 15, "complexe": 5}}],
  "units": [
    {"kind": "kanban", "id": "run:personal-projects:812", "session_id": "local-…", "profile": "builder",
     "title": "Livrer le plugin…", "model": "claude-opus-5-5", "level": "complexe", "points": 6,
     "tool_calls": 140, "api_calls": 160, "active_minutes": 75.0, "tokens": 120000000,
     "api_cost_usd": 70.2, "outcome": "ok", "started_at": 1766180000,
     "board": "personal-projects", "task_id": "t_d0328184", "project": "Atelier"}
  ],
  "waiting": {
    "open": [{"kind": "clarify", "session_id": "local-…", "platform": "desktop",
              "requested_at": 1766189000, "label": "Question de l'agent"}],
    "blocked_cards": 7,
    "median_response_s": 340.0,
    "resolved_count": 12,
    "recorded_since": 1766150000
  },
  "errors": []
}
```

Règles :

- `kind` : `kanban` (run de carte), `subagent` (sous-agent), `main` (tour de l'agent principal : un message de l'utilisateur jusqu'au suivant).
- `level` : `simple` | `moyenne` | `complexe` (règle des six points, seuils dans `thresholds`).
- `outcome` : `ok` | `echec` | `environnement` | `attente` | `autre` | `en_cours`. Pour un tour principal, `echec` = le message suivant est une correction. Le taux d'échec est `echec / (ok + echec)`, ou `null` sans unité jugée.
- `billing` : `inclus` (abonnement) | `facture` | `inconnu`.
- Une mesure absente vaut `null` (l'interface affiche « non mesuré »), jamais 0.
- `units` est limité à 200 lignes, complexes d'abord puis par durée.
- `projects` couvre tous les projets Hermes non archivés et les autres dossiers ayant une activité, triés par coût décroissant puis nom. Les tokens et coûts viennent des usages selon le début de session ; les unités et niveaux selon leur propre début. La période précédente a la même durée. Une période sans usage a un coût nul ; si tous ses usages sont non tarifés, son coût est `null`. Les coûts partiellement tarifés additionnent les usages connus. La somme peut différer légèrement des `facts` d'insights arrondis par heure ; ces derniers incluent aussi les heures chevauchant la limite de période.
- `projects[].hermes_project` vaut `true` pour un projet Hermes natif non archivé, `false` pour un nom de dossier de repli.
- `levels_total` compte toutes les unités de chaque niveau avant la limite des 200 lignes, y compris les unités sans modèle ; une unité sans niveau ne figure dans aucun compte. `levels` reste la matrice niveau × modèle et ses alertes.
- Le `project` d'une unité suit le dossier de sa session ou de ses parents. Un run Kanban sans session utilise le dossier de la carte ; sans dossier, « Sans dossier ».
- `errors` liste en français les sources illisibles (ex. « KPIs Pilotage indisponibles »). Si la table de tarifs Hermes (`agent/usage_pricing.py`, tarifs publics des fournisseurs) ne se charge pas, `errors` contient « Tarifs Hermes indisponibles : équivalent API non calculé » et ce résumé ne remplace pas un résumé chiffré déjà en cache.
- `warming: true` indique qu'aucun résultat frais n'est disponible : au premier calcul les structures vides ne sont pas des chiffres ; un résultat périmé peut rester affiché. L'interface recharge après 5 s. Chaque période se calcule indépendamment, en parallèle des autres.
- Chaque réponse `summary`, `activity`, `insights` et `routing` porte `failure`, `null` ou une phrase française décrivant l'échec du dernier calcul en arrière-plan. Cette phrase figure aussi dans `errors`, même lorsqu'un résultat plus ancien reste disponible. Elle disparaît après un calcul réussi ; une nouvelle tentative démarre au plus tôt 30 s après l'échec. `warming` reste vrai tant que le résultat est absent ou périmé.

## `GET insights?days=1|7|30|90`

Lecture seule, 7 jours par défaut ; toute autre valeur répond HTTP 422 `days must be 1, 7, 30 or 90`. Dates epoch en secondes, jours et heures à Paris, coûts en dollars d'équivalent API. Réponse :

- `period` (`days`, `start`, `end`), `generated_at`, `warming`, `errors`.
- `facts` : objet toujours présent, y compris pendant le réchauffement. `columns` vaut `["day","hour","model","project","input","output","cache_read","cache_write","cost","cost_cache_write","sessions"]` ; `models` et `projects` sont les tableaux de noms indexés par les entiers `model` et `project` de chaque ligne de `rows`. Chaque ligne agrège un jour de Paris (epoch à minuit), une heure de Paris, un modèle et un projet : les quatre colonnes de tokens sont des sommes entières ; `cost` est le coût total et `cost_cache_write` le coût des écritures de cache, en dollars, additionnés et arrondis à quatre décimales. Chaque coût est `null` si aucune entrée du groupe ne peut être tarifée, sinon la somme des entrées tarifées. Une session est comptée une seule fois, sur sa première ligne d'usage ; une session sans usage ne figure pas dans `facts`. Le projet suit le dossier de la session ou de ses parents, résolu par les projets Hermes, sinon le nom du dossier ou « Sans dossier ». La fenêtre couvre les 371 jours parisiens se terminant aujourd'hui ; les jours sans usage n'ont pas de ligne. `hours_note` décrit l'attribution à l'heure de début de session. Le jour et l'heure sont ceux du début de session, pas de l'appel individuel.
- `tasks` : toutes les racines de la période, triées par coût décroissant, avec `session_id`, `title`, `profile`, `source`, `model`, `project`, `started_at`, `own_cost_usd`, `subagents_cost_usd`, `subagents`, `total_cost_usd`, `tokens`, `board`, `task_id`.
- `pistes` : objets `id`, `text`, `action`, `value`, `unit`, `gain_usd` (ou `null`), `filter`. Les filtres ciblent des unités d'activity : modèle et niveau simple pour `simple-haut-de-gamme`, modèle pour les pistes de cache et coût, projet pour `projet-dominant`, `kind: subagent` pour `sous-agents`. Aucun `link`.

Un coût inconnu est `null`. Les calculs en arrière-plan sont gardés en mémoire 180 s. Une réponse complète en cache n'est pas remplacée par une réponse avec erreurs. `warming` demande une nouvelle lecture après 5 secondes. Les pistes de niveau utilisent le résumé déjà en cache.

## `GET activity?days=1|7|30|90`

Lecture seule. `days` vaut 7 par défaut ; toute autre valeur entière donne HTTP 422 (`days must be 1, 7, 30 or 90`). Les dates sont en secondes epoch, les durées en secondes et les coûts en dollars US estimés.

```json
{
  "generated_at": 1766190000, "warming": false,
  "period": {"days": 7, "start": 1765585200, "end": 1766190000},
  "previous": {"start": 1764980400, "end": 1765585200},
  "columns": ["kind", "profile", "title", "model", "level", "started_at", "ended_at", "active_s", "tokens", "api_cost_usd", "outcome", "relaunch_s", "waited", "follow_up", "project", "board", "task_id", "session_id", "tool_calls", "api_calls"],
  "units": [],
  "previous_columns": ["kind", "started_at", "ended_at", "relaunch_s", "waited", "follow_up", "project"],
  "previous_units": [],
  "cards": {"columns": ["board", "task_id", "title", "outcome", "at", "runs", "active_s", "tokens", "api_cost_usd", "project"], "rows": []},
  "fine_since": null,
  "fine": {"bucket_s": 300, "models": [], "points": []},
  "daily": {"bucket": "day", "models": [], "points": []},
  "goals": {"parallelism": 1.5, "autonomy": 97, "relaunch_minutes": 2, "correction": 10},
  "errors": []
}
```

`units` est un tableau de tableaux ordonnés selon `columns`, sans limite de taille, pour les unités dont le début appartient à la période courante. `previous_units` suit `previous_columns` pour la période précédente de même durée et ne sert qu'aux comparaisons de tendance. Titres limités à 60 caractères, coûts arrondis à trois décimales, durées à la seconde. Les définitions et résultats sont identiques à `summary`. `ended_at` est le dernier message assistant/outils pour un tour, la fin de session (ou son dernier message) pour un sous-agent et la fin du run pour Kanban ; `null` quand aucune réponse n'a été enregistrée (l'interface prend alors début + `active_s`, et seule une unité `en_cours` court jusqu'à la fin de la fenêtre). `follow_up` classe le message d'un tour principal (`new`, `continue`, `correction`) et vaut `null` pour le premier tour d'une session ou hors agent principal. `relaunch_s` vaut le délai jusqu'à une continuation ou correction, dans la limite de quatre heures ; sinon `null`. `waited` indique une attente humaine pour les seuls tours principaux, sinon `null`.

Les lignes `cards.rows` utilisent `cards.columns` ; leur `project` vient du dossier de la carte, indépendamment du projet d'une session liée. Les projets des unités précédentes sont également disponibles dans `previous_units`.

`fine` compte les tokens des appels enregistrés par le plugin, par tranche de 300 secondes ; `fine_since` indique le premier appel enregistré ou `null`. `daily` est horaire pour un jour, quotidien sinon, et suit l'attribution de `summary` ; les modèles hors des six premiers y sont regroupés sous `Autres`. Dans les deux séries, chaque point est `[epoch, [tokens par modèle]]`, selon l'ordre de `models`. Les objectifs sont configurables dans les réglages du plugin. La réponse n'est pas compressée par le plugin (90 jours ≈ 6 Mo de JSON) : l'hôte de plugins de Hermes décompresse la réponse tout en gardant l'en-tête `Content-Encoding`, et le navigateur la refusait (`ERR_CONTENT_DECODING_FAILED`). La compression revient au proxy devant Hermes. Cache de 180 secondes : `warming` signale un calcul en cours ou une réponse périmée ; un résultat partiel ne remplace pas un résultat complet.

## `GET routing?days=1|7|30|90&project=<nom>`

Lecture seule. Mesure le routeur de modèles du plugin `hermes-kanban-manager` : à chaque lancement d'une carte, il écrit un événement `model_routed` (`task_events.run_id` → `task_runs.id`) avec le modèle choisi, le décideur et sa raison. `days` vaut 7 par défaut, toute autre valeur que 1, 7, 30 ou 90 donne HTTP 422. `project` est facultatif et limite tous les chiffres à un projet.

```json
{
  "generated_at": 1766190000, "warming": false, "errors": [],
  "period": {"days": 7, "start": 1765585200, "end": 1766190000},
  "since": 1766100000,
  "runs": 120,
  "issues": {"reussi": 90, "echec": 6, "environnement": 0, "attente": 14, "autre": 7, "en_cours": 3},
  "flows": [{"profile_model": "opus", "model": "haiku", "runs": 40,
             "issues": {"reussi": 30, "echec": 3, "environnement": 0, "attente": 5, "autre": 1, "en_cours": 1}}],
  "saving": {"saving_usd": 210.5, "actual_usd": 300.0, "profile_usd": 510.5, "net_usd": 205.0,
             "runs_priced": 110, "runs_unpriced": 10},
  "points": [[1766098800, 12.5, 1, 0, 0]],
  "first_pass": {"ok": 80, "judged": 90},
  "models": [{"model": "haiku", "versions": ["claude-haiku-5-5"], "runs": 40,
              "issues": {"reussi": 30, "echec": 3, "environnement": 0, "attente": 5, "autre": 1, "en_cours": 1},
              "first_pass": {"ok": 28, "judged": 31}, "rescued": 2, "rescued_ok": 1,
              "cost_usd": 4.2, "saving_usd": 120.0, "runs_unpriced": 1,
              "failed": [{"board": "atelier", "task_id": "t_1", "title": "Carte", "project": "Atelier",
                          "profile": "builder", "started_at": 1766100000, "outcome": "timed_out",
                          "detail": "Délai dépassé", "summary": "Délai dépassé", "cause": "modele", "decider": "jev", "reason": "haiku p=0.62",
                          "confidence": 0.62, "rescued_by": "opus", "rescued_ok": true}]}],
  "health": {"deciders": [{"decider": "jev", "runs": 100, "confidence_median": 0.71, "confidence_min": 0.5}],
             "undecided": {"runs": 12, "kept": 9, "fallback": 3},
             "errors": [{"decider": "imajev", "cause": "transport", "runs": 10}]},
  "comparison": {"before": {"start": 1765495200, "end": 1766100000}, "profiles": ["builder", "default"],
                 "levels": [{"level": "simple",
                             "before": {"runs": 50, "first_pass": {"ok": 40, "judged": 45}, "cost_usd": 1.2},
                             "after": {"runs": 60, "first_pass": {"ok": 50, "judged": 55}, "cost_usd": 0.4}}],
                 "without_level": {"before": 2, "after": 1}}
}
```

Définitions :

- **Run routé** : run commencé dans la période et portant un `model_routed` dont le décideur n'est pas `release` (ce dernier rend seulement la carte à la relecture). Un run compte une fois, avec son dernier événement. `runs` est donc égal à un `count(DISTINCT run_id)` direct sur les boards. `since` est la date du premier `model_routed`, tous boards confondus, ou `null`.
- **Modèles** : regroupés par famille (`haiku`, `sonnet`, `opus`, `fable`, `omr` pour la passerelle Open Model Router), les versions exactes étant dans `versions`. Le modèle du profil est celui de la configuration actuelle du profil, car l'événement ne le garde pas ; quand le routeur a gardé le modèle du profil, c'est celui de l'événement. Inconnu : `null`.
- **Issue** : `reussi`, `echec` (attribué au modèle), `environnement` (accès, outil, hôte ou fournisseur), `attente`, `autre` (non jugé), `en_cours`. Seuls `reussi` et `echec` sont jugés ; un blocage capability/transient est `environnement` seulement si son motif le prouve (machine occupée ou injoignable, accès, clé, droit ou connecteur manquant, quota), `echec` s'il cite une limite propre au modèle. Sans preuve, la cause reste `autre` (non jugé). Définition unique : `hm_core.failure_cause`.
- **Réussite au premier passage** : pour chaque carte, son premier run jugé, attribué au modèle de ce run. Une relecture demandée puis suivie de corrections demandées compte comme un échec du premier passage.
- **Rattrapage** : run en échec suivi, avant toute réussite de la carte, d'un run sur une famille plus forte (`haiku` < `sonnet` = `omr` < `opus` < `fable`). `rescued_ok` : cette relance a réussi.
- **Économie** (estimation) : prix des mêmes tokens au tarif du modèle du profil, moins le coût réel du run ; zéro quand la famille est la même, négatif quand le routeur a choisi plus cher. `net_usd` retire l'économie des runs rattrapés et leur coût, puisque le travail a été refait. Un run sans session liée ou sans tarif connu (`omr/economy`) n'entre pas dans les sommes et compte dans `runs_unpriced`. Les sous-agents lancés par le run ne sont pas compris. Sommes `null` si aucun run n'est chiffré.
- `points` : `[début de tranche, économie cumulée, échecs du modèle cumulés, rattrapages cumulés, blocages environnement cumulés]`, par heure pour un jour, par jour de Paris sinon.
- **Santé** : `undecided` compte les runs où aucun décideur n'a répondu : `fallback` (repli Sonnet) ou `kept` (modèle du profil gardé). `cause` vaut `confiance` (réponse sous le seuil), `transport`, `delai`, `reponse` (réponse invalide) ou `autre`.
- **Avant/après** : `after` = runs routés de la période, `before` = runs des mêmes profils pendant la même durée juste avant `since`, à niveau égal (règle des six points). `cost_usd` est le coût moyen des runs chiffrés. Il n'y a pas de groupe témoin.

`settings` contient le fichier `router-settings.json` (date `generated_at`, `last` et tableau `settings`), ou `null` s'il est absent ou illisible. Il est lu à chaque requête, même pendant le réchauffement, et ne dépend pas du filtre `project`.

Une mesure absente vaut `null`, jamais 0. Cache de 180 secondes, `warming` comme pour `insights`.
- `models[].failed` inclut les échecs modèle et environnement, avec `cause`, `summary` français court et `detail` brut. Pour un blocage, `summary` reprend le motif (200 caractères maximum).
- `matrix` regroupe tous les runs Kanban de la période, routés ou non, par `level` et famille `model` : `versions`, `runs`, `ok`, `judged`, `environment`, `cost_usd` (moyenne des runs chiffrés ou null), `cost_total_usd`, `runs_priced`.
- `verdicts` contient un objet par niveau : `level`, `model`, `ok`, `judged`, `cost_usd`, `compared` (modèle, ok, judged, cost_usd ou null), `reason`. Les candidats ont au moins `min_judged: 20` jugés et un coût connu ; parmi ceux à cinq points de la meilleure réussite, le moins cher gagne. `reason` vaut `moins_cher`, `seul_mesure` ou `donnees_minces` (aucun candidat, modèle null). La comparaison utilise le candidat au coût total le plus élevé si différent.