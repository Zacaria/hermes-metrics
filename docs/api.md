# API de l'onglet Consommation

Base : `/api/plugins/hermes-metrics/`. Lecture seule.

## `GET summary?days=1|7|30|90`

Réponse JSON (toutes les dates en secondes epoch, coûts en dollars US « équivalent tarif API », jamais facturés) :

```json
{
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
- `outcome` : `ok` | `echec` | `en_cours`. Pour un tour principal, `echec` = le message suivant est une correction.
- `billing` : `inclus` (abonnement) | `facture` | `inconnu`.
- Une mesure absente vaut `null` (l'interface affiche « non mesuré »), jamais 0.
- `units` est limité à 200 lignes, complexes d'abord puis par durée.
- `projects` couvre tous les projets Hermes non archivés et les autres dossiers ayant une activité, triés par coût décroissant puis nom. Les tokens et coûts viennent des usages selon le début de session ; les unités et niveaux selon leur propre début. La période précédente a la même durée. Une période sans usage a un coût nul ; si tous ses usages sont non tarifés, son coût est `null`. Les coûts partiellement tarifés additionnent les usages connus. La somme peut différer légèrement des `facts` d'insights arrondis par heure ; ces derniers incluent aussi les heures chevauchant la limite de période.
- `projects[].hermes_project` vaut `true` pour un projet Hermes natif non archivé, `false` pour un nom de dossier de repli.
- `levels_total` compte toutes les unités de chaque niveau avant la limite des 200 lignes, y compris les unités sans modèle ; une unité sans niveau ne figure dans aucun compte. `levels` reste la matrice niveau × modèle et ses alertes.
- Le `project` d'une unité suit le dossier de sa session ou de ses parents. Un run Kanban sans session utilise le dossier de la carte ; sans dossier, « Sans dossier ».
- `errors` liste en français les sources illisibles (ex. « KPIs Pilotage indisponibles »). Si la table de tarifs Hermes (`agent/usage_pricing.py`, tarifs publics des fournisseurs) ne se charge pas, `errors` contient « Tarifs Hermes indisponibles : équivalent API non calculé » et ce résumé ne remplace pas un résumé chiffré déjà en cache.
- `warming: true` : le cache se remplit, les chiffres sont partiels ; l'interface le dit et recharge après 5 s.

## `GET insights?days=1|7|30|90`

Lecture seule, 7 jours par défaut ; toute autre valeur répond HTTP 422 `days must be 1, 7, 30 or 90`. Dates epoch en secondes, jours et heures à Paris, coûts en dollars d'équivalent API. Réponse :

- `period` (`days`, `start`, `end`), `generated_at`, `warming`, `errors`.
- `facts` : objet toujours présent, y compris pendant le réchauffement. `columns` vaut `["day","hour","model","project","input","output","cache_read","cache_write","cost","cost_cache_write","sessions"]` ; `models` et `projects` sont les tableaux de noms indexés par les entiers `model` et `project` de chaque ligne de `rows`. Chaque ligne agrège un jour de Paris (epoch à minuit), une heure de Paris, un modèle et un projet : les quatre colonnes de tokens sont des sommes entières ; `cost` est le coût total et `cost_cache_write` le coût des écritures de cache, en dollars, additionnés et arrondis à quatre décimales. Chaque coût est `null` si aucune entrée du groupe ne peut être tarifée, sinon la somme des entrées tarifées. Une session est comptée une seule fois, sur sa première ligne d'usage ; une session sans usage ne figure pas dans `facts`. Le projet suit le dossier de la session ou de ses parents, résolu par les projets Hermes, sinon le nom du dossier ou « Sans dossier ». La fenêtre couvre les 371 jours parisiens se terminant aujourd'hui ; les jours sans usage n'ont pas de ligne. `hours_note` décrit l'attribution à l'heure de début de session. Le jour et l'heure sont ceux du début de session, pas de l'appel individuel.
- `tasks` : toutes les racines de la période, triées par coût décroissant, avec `session_id`, `title`, `profile`, `source`, `model`, `project`, `started_at`, `own_cost_usd`, `subagents_cost_usd`, `subagents`, `total_cost_usd`, `tokens`, `board`, `task_id`.
- `pistes` : jusqu'à cinq objets `id`, `text`, `value`, `unit`, `link` (`tab` vaut `consommation`, `anchor` vaut `hm-modeles`, `hm-projets` ou `hm-taches`), et éventuellement `filter`. Les pistes `reutilisation-cache`, `cout-par-million` et `simple-haut-de-gamme` portent `{"model": "nom"}` ; `projet-dominant` porte `{"project": "nom"}`. Les autres n'ont pas de filtre. Les seuils figurent au README. Les totaux sont agrégés depuis `facts` pour la période : à ses limites, une heure qui la chevauche est incluse en entier, car les lignes ne conservent pas les minutes des sessions.

Un coût inconnu est `null`. Les calculs en arrière-plan sont gardés en mémoire 180 s. Une réponse complète en cache n'est pas remplacée par une réponse avec erreurs. `warming` demande une nouvelle lecture après 5 secondes. Les pistes de niveau utilisent le résumé déjà en cache.

## `GET activity?days=1|7|30|90`

Lecture seule. `days` vaut 7 par défaut ; toute autre valeur entière donne HTTP 422 (`days must be 1, 7, 30 or 90`). Les dates sont en secondes epoch, les durées en secondes et les coûts en dollars US estimés.

```json
{
  "generated_at": 1766190000, "warming": false,
  "period": {"days": 7, "start": 1765585200, "end": 1766190000},
  "previous": {"start": 1764980400, "end": 1765585200},
  "columns": ["kind", "profile", "title", "model", "level", "started_at", "ended_at", "active_s", "tokens", "api_cost_usd", "outcome", "relaunch_s", "waited", "follow_up", "project"],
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
