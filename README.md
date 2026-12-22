<div align="center">

<img src="docs/img/hero.png" alt="hermes-metrics: the Consommation tab inside Hermes Agent" width="100%">

# hermes-metrics

**Know where every token goes.**
Tokens, API-equivalent cost and the work behind them, per model, project and task, inside [Hermes Agent](https://hermes-agent.nousresearch.com/docs).

![version](https://img.shields.io/badge/version-0.8.0-ffe6cb?labelColor=041c1c)
![Hermes plugin](https://img.shields.io/badge/Hermes-plugin-ffe6cb?labelColor=041c1c)
![licence](https://img.shields.io/badge/licence-MIT-ffe6cb?labelColor=041c1c)

[Install](#install) · [Features](#features) · [How it is calculated](docs/measures.md) · [API](docs/api.md) · [Router settings](docs/router-settings.md) · [Pilotage](https://github.com/Zacaria/hermes-pilotage)

</div>

## Install

```sh
hermes plugins install Zacaria/hermes-metrics --enable
```

Then open the **Consommation** tab in the web dashboard or the desktop app, or run `/usage-dashboard`. It reads your Hermes `state.db` read-only, records finer events through plugin hooks and follows the Hermes theme. The interface is in French. Each Hermes profile loads its own plugins: see [Install in every profile](#install-in-every-profile).

## Features

<img src="docs/img/demo.gif" alt="Opening the tasks behind a model and level, then zooming on a few days of cost" width="100%">

One question per view, answered at the top. The project rack scopes every view; period, filters and zoom live in the URL, so Back works.

### Know which model fits which work

**Modèles** crosses each model with the task level: first-pass success, cost per task and the cheapest model that does as well as the best. Click a cell to open its tasks.

<img src="docs/img/feature-models.png" alt="Matrix of models and task levels with success rate and average cost" width="100%">

### Go from a lead to its tasks

**Pistes** ranks at most five improvement leads by estimated impact. Each one opens exactly the tasks it is about.

<img src="docs/img/feature-leads.png" alt="Ranked improvement leads with their tasks" width="100%">

### See what the router really saves

**Routage** shows savings, first-pass success and recoveries, and separates what the model failed from what the environment blocked: a busy GPU or a missing key does not count against a model.

<img src="docs/img/feature-routing.png" alt="Router savings and outcomes, with model failures and environment blocks apart" width="100%">

### Find any task, with its price

**Tâches** filters every Kanban run, sub-agent and main-agent turn by type, level, model and outcome, with timeline, duration/cost and profile views.

<img src="docs/img/feature-work.png" alt="Filterable list of tasks with duration, tokens and cost" width="100%">

**Coût** splits spend and cache by model, project, day and hour. **Fluidité** follows goals, parallel work, interruptions and approvals.

<sub>All visuals use generated demo data, not real usage.</sub>

## Install in every profile

Each Hermes profile loads its own plugins: install the plugin in every profile whose agents should be measured. All copies write to the same database, `~/.hermes/plugin-data/hermes-metrics/events.db`.

```sh
hermes plugins install file:///home/hermes/repos/hermes-metrics --enable
for p in builder copywriter cyril marketing release researcher reviewer; do
  hermes -p "$p" plugins install file:///home/hermes/repos/hermes-metrics --enable
done
# update: same loop with `plugins update hermes-metrics`
```

## Objective

"The point of all this is to aggregate data on how I use my tokens, and to monitor KPIs that will guide continuous improvement." (Zacaria, 2026-12-20)

## Decisions

1. The plugin measures Hermes only (Zacaria, 2026-12-20).
2. Each unit of work carries a level: **simple / moyenne / complexe** (Zacaria's request, 2026-12-20). Six-point rule: tool calls (15 and 60), active duration (5 and 20 min), model calls (20 and 80); 0–1 = simple, 2–4 = moyenne, 5+ = complexe; tokens excluded. Applied to Kanban runs, sub-agents and main-agent turns (one request → its answer). Thresholds are adjustable in the plugin settings. *Agent's choice: units and setting.*
3. The level is crossed with model, tokens, estimated cost and failure, to answer "which model on which level, at what cost" (e.g. a top-tier model on simple tasks). *Agent's choice.*
4. The KPIs Pilotage already computes ("Tickets livrés sans toi" in `GET /metrics`, tokens per delivered card in `scripts/kpi_tokens_per_card.py`, taken over from Pilotage) are reused, not recomputed.
5. History from `~/.hermes/state.db` (read-only, indexed queries, cache); hour or 5-minute zoom, approvals and `clarify` recorded from installation through hooks (`post_api_request`, `post_approval_response`, `on_human_input_resolved`) in the plugin's SQLite database.
6. Costs are API-rate estimates, shown as such; subscriptions are "included". Claude counters (estimated cost inconsistent with tokens) are checked before being displayed.
7. Interface: the Hermes app UI (theme variables, no own colour or font), like Pilotage.
8. Public repository `Zacaria/hermes-metrics` (Zacaria, 2026-12-20).
9. "Every 2 days, the system proposes a router setting; Zacaria answers yes or no; the effect is measured" (Zacaria, 2026-12-21). Nothing changes without his yes. Savings reprice the same tokens, and a setting only uses what the router knows before the run: [how it works](docs/router-settings.md). *Agent's choice: 20 judged runs minimum, adjustable in the plugin settings.*
