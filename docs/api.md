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
  "units": [
    {"kind": "kanban", "id": "run:personal-projects:812", "session_id": "local-…", "profile": "builder",
     "title": "Livrer le plugin…", "model": "claude-opus-5-5", "level": "complexe", "points": 6,
     "tool_calls": 140, "api_calls": 160, "active_minutes": 75.0, "tokens": 120000000,
     "api_cost_usd": 70.2, "outcome": "ok", "started_at": 1766180000,
     "board": "personal-projects", "task_id": "t_d0328184"}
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
- `errors` liste en français les sources illisibles (ex. « KPIs Pilotage indisponibles »).
- `warming: true` : le cache se remplit, les chiffres sont partiels ; l'interface le dit et recharge après 5 s.
