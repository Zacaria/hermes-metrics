# Objective and decisions

## Objective

Answer "where do my tokens go, and how much does it cost?", as a standalone plugin that can be proposed to Hermes (Zacaria, 2026-12-22).

## Decisions

1. The plugin measures Hermes only (Zacaria, 2026-12-20).
2. It covers usage, costs and subscription quotas. Routing lives in hermes-kanban-manager; delivery and autonomy figures live in Pilotage. It changes no routing (Zacaria, 2026-12-22; quotas added 2026-12-28).
3. Each task carries a level, **simple / medium / hard** (Zacaria, 2026-12-20), from tool calls, active time and model calls. Tokens are excluded, and the thresholds are plugin settings. _Agent's choice: the [six-point rule](measures.md#tasks-and-levels)._
4. History comes from the Hermes databases, read-only. One hook, `post_api_request`, records the time and tokens of each call from installation onward; prompts and messages are never stored.
5. Costs are API-rate equivalents and shown as such; subscriptions are "included".
6. Interface in English (Zacaria, 2026-12-22), on the theme variables of the Hermes app.
7. Public repository `Zacaria/hermes-metrics` (Zacaria, 2026-12-20).
8. No CSS outside the plugin's page: the menu icon comes from the icons Hermes offers, `BarChart3` in the web dashboard and `credit-card` in the desktop app (catalog rule 8, 2026-12-23).
9. Usage runs on the public `hermes_sdk`; the dashboard entry point `plugin_api.py` is the only file that imports Hermes internals and hands them to the helpers; requires Hermes >= 1.1.0. _Agent's choice: version 0.12.0_.
10. The active profile is the default for recording, caches, settings and every read; other profiles are counted only when named in the `profiles` setting, empty by default (upstream catalog review of 2026-12-28). Kanban boards and the project list stay shared, as Hermes defines them: only the runs of counted profiles are read from them.
11. The plugin writes to no Hermes database: Fix me creates its card with `hermes kanban create`, without a shell (same review). _Agent's choice: version 0.14.0_.
12. Usage shows quotas and forecasts from an optional local readings file, keeps a per-subscription reserve (default 10%, agent's choice), and uses the highest estimate as forecast (agent's choice). Grok is view only; Usage publishes a signal and changes no routing (Zacaria, 2026-12-28).
13. Master starting context by profile and cause (Zacaria, 2026-12-28). Alert on a 10% rise over the preceding seven-day median with at least five sessions in each window; the question card is off by default and these settings are configurable (agent's choice).
