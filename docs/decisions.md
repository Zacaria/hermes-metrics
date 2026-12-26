# Objective and decisions

## Objective

Answer "where do my tokens go, and how much does it cost?", as a standalone plugin that can be proposed to Hermes (Zacaria, 2026-12-22).

## Decisions

1. The plugin measures Hermes only (Zacaria, 2026-12-20).
2. It covers tokens and costs only. Routing lives in hermes-kanban-manager; delivery and autonomy figures live in Pilotage. It depends on neither (Zacaria, 2026-12-22).
3. Each task carries a level, **simple / medium / hard** (Zacaria, 2026-12-20), from tool calls, active time and model calls. Tokens are excluded, and the thresholds are plugin settings. *Agent's choice: the [six-point rule](measures.md#tasks-and-levels).*
4. History comes from the Hermes databases, read-only. One hook, `post_api_request`, records the time and tokens of each call from installation onward; prompts and messages are never stored.
5. Costs are API-rate equivalents and shown as such; subscriptions are "included".
6. Interface in English (Zacaria, 2026-12-22), on the theme variables of the Hermes app.
7. Public repository `Zacaria/hermes-metrics` (Zacaria, 2026-12-20).
8. No CSS outside the plugin's page: the menu icon comes from the icons Hermes offers, `BarChart3` in the web dashboard and `credit-card` in the desktop app (catalog rule 8, 2026-12-23).
9. Usage runs on the public `hermes_sdk`; the dashboard entry point `plugin_api.py` is the only file that imports Hermes internals and hands them to the helpers; requires Hermes >= 1.1.0. *Agent's choice: version 0.12.0*.
