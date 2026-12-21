<div align="center">

<img src="docs/img/hero.png" alt="hermes-metrics: the Consommation tab inside Hermes Agent" width="100%">

# hermes-metrics

**Know where every token goes.**
Tokens, API-equivalent cost and the work behind them, per model, project and task, inside [Hermes Agent](https://hermes-agent.nousresearch.com/docs).

![version](https://img.shields.io/badge/version-0.6.0-ffe6cb?labelColor=041c1c)
![Hermes plugin](https://img.shields.io/badge/Hermes-plugin-ffe6cb?labelColor=041c1c)
![licence](https://img.shields.io/badge/licence-MIT-ffe6cb?labelColor=041c1c)

[Install](#install) · [Features](#features) · [How it is calculated](#how-it-is-calculated) · [API](docs/api.md) · [Pilotage](https://github.com/Zacaria/hermes-pilotage)

</div>

## Install

```sh
hermes plugins install Zacaria/hermes-metrics --enable
```

Then open the **Consommation** tab in the web dashboard or the desktop app, or run `/usage-dashboard`. It reads your Hermes `state.db` read-only, records finer events through plugin hooks and follows the Hermes theme. The interface is in French. Each Hermes profile loads its own plugins: see [Install in every profile](#install-in-every-profile).

## Features

<img src="docs/img/demo.gif" alt="Hovering the usage chart, dragging to zoom on ten days, then switching to the duration and cost of each unit of work" width="100%">

The project rack shows period cost and task levels, and switches the dashboard to a selected project.

### Spot the waste before it adds up

Key figures compared with the previous period, then at most five improvement leads ranked by estimated impact: a top-tier model on simple tasks, low cache reuse, a dominant project, a rising cost per million. Each lead opens its detail.

<img src="docs/img/feature-leads.png" alt="Key figures and ranked improvement leads" width="100%">

### Cross-filter models, projects and days

Click a model, a project or a day and every other block follows: cache reads and writes, cost per million and its trend, projects, the calendar and the hourly profile. Filters live in the URL, so the Back button undoes them.

<img src="docs/img/feature-models.png" alt="Models and projects tables filtered on one model" width="100%">

### A year of activity at a glance

53 weeks of cost or tokens per day, and the hours you actually work with your agents.

<img src="docs/img/feature-calendar.png" alt="53-week calendar and hourly profile" width="100%">

### Every unit of work, timed and priced

Each Kanban run, sub-agent and main-agent turn gets a level (simple, moyenne, complexe), a duration and a cost. The 10 most expensive and the 10 longest are circled and named.

<img src="docs/img/feature-work.png" alt="Scatter plot of duration against cost for each unit of work" width="100%">

<sub>All visuals use generated demo data, not real usage.</sub>

## What the tab measures

The tab brings together tokens per model, units of work and their level, and the existing Pilotage indicators. Requests and cards waiting on you are not listed here: they belong to Pilotage (0.3.5).

### Exploring activity

The header shows the plugin version ("v0.6.0"), read from the bundle the page loaded: after a reload, it proves the new version is running. **Flux**, **Agents**, **Autonomie** and **Résultats** each have their own view. Manual approvals have been recorded since 0.3.0: the rule and the choice only, never the command.

The banner also shows parallelism, autonomy, blocked time and delivered cards; the **Modèles** selector switches the chart metric.

In **Modèles**, dragging across the columns selects a range; "Retour" and "Période entière" go back. The range filters the charts and the work list, not the key figures. Hourly or five-minute detail depends on data recorded since installation. **Travail** shows parallelism, units of work and their estimated duration and cost. In "Durée et coût", each dot is a unit: hover (or tap on mobile) shows its title, model, duration and cost; the 10 most expensive and the 10 longest are circled and named in the tooltip. Beyond 2,000 units, overlapping dots (same 3 px cell) are grouped behind the most expensive one, whose tooltip lists the others. **Objectifs** compares each indicator with the previous period and with the thresholds set in Plugins › Consommation › Réglages; a missing measure reads "non mesuré".

## Usage views (0.6.0)

The key figures include cache reuse and cost per million tokens, compared with the previous period. Improvement leads appear under the key figures and link to the matching detail.

The 53-week activity calendar and hourly profile remain below the timeline; the comparative model matrix, task breakdown and project bars also appear inside the Consommation tab. The calendar wraps into panels so all days and month labels remain visible without horizontal scrolling, including in narrow windows. Clicking a model, a project or a day cross-filters the other blocks: models follow project and day, projects follow model and day, the calendar follows model and project, and the hourly profile follows all three. Filters live in the URL and the Back button undoes them. Hover, tap or focus shows chart and row details. The full cost of sessions and their descendants stays in Consommation. Amounts are API equivalents and dates are session start dates in Paris time; an unknown value is not a zero spend.

The model comparison adds a shaded percentage matrix, session/token counts and cache reads. Tasks and project cost bars sit side by side (stacked on narrow screens), with exact tables. Project bars use the same model/day filters as the project table. Tasks are filtered by the root session's model, project and Paris start day before the 20 most expensive are displayed; the remaining matching tasks can be expanded. The API returns all root tasks for the period. The separate billing and calls table remains period-wide, not cross-filtered. Project identity comes from the same inherited working-directory mapping as the usage facts; the entire descendant cost remains attributed to the root task, which may differ from the models or projects of its descendants.

Reuse is cache reads divided by the sum of inputs, cache writes and cache reads. The write share is cache-write cost divided by total cost; cost per million is total cost divided by all tokens, times one million.

## Improvement leads

Deterministic rules keep at most five leads, ranked by estimated impact:

1. Simple tasks on a top-tier model (Opus, Fable, Mythos, Astra): estimated saving from pricing its token mix at the cheaper model of the same family (Claude → claude-sonnet-5-5, GPT → gpt-6.1-terra); shown from $1 saved. The matrix comes from the summary already computed.
2. Cache writes: at least 20% of measured cost.
3. Cache reuse: below 90% for a model that accounts for at least 5% of cost.
4. Dominant project: at least 30% of cost.
5. Cost per million: up at least 20% over the last third versus the first two thirds (period of at least 7 days).
6. Sub-agents: tasks where they cost more than the session itself, if their costs total at least 10% of cost.

These leads are signals, not guaranteed savings: switching model can change quality. Unknown prices and a summary not yet loaded limit their coverage.

## API equivalent (0.3.6)

API-rate cost is computed with the Hermes pricing table (`agent/usage_pricing.py`, public provider prices, e.g. Opus 5.5 at $4/$20 per million input/output tokens, see https://platform.claude.com/docs/en/about-claude/pricing). If the table fails to load, the header says "Tarifs Hermes indisponibles" and the last priced summary stays displayed.

## Readability (0.3.4)

*Agent's choice*: a dollar icon marks Consommation in the navigation. Tooltips show details line by line without leaving the screen; hover bands are aligned with the columns.

## Chart readability (0.3.3)

*Agent's choice*, in response to feedback: columns stacked by model, hourly up to three days (when the detail exists), daily otherwise; clickable legend to hide a model; hover band across the full chart height; periods and zoom gathered above the chart. Missing fine-grained data stays flagged.

The Gantt groups units by type, and each group can be collapsed. Search filters titles, sort offers most recent or longest, and 60 rows are shown before "Voir tout". A density-aggregated view is deferred to a later version.

## How it is calculated

Complexity uses the thresholds from decision 2 and excludes tokens. Costs are estimated API-rate equivalents and subscriptions are shown as included. Historical data is read-only and attached to the session start date; fine-grained events are recorded from installation onward. Turn tokens are split by the number of model responses. Interruptions longer than ten minutes do not count toward active duration.

Costs are recomputed at the current Hermes rate (`agent/usage_pricing.py`), never taken from `estimated_cost_usd`: each stored row is priced at the rate of the day it was recorded, about 25% above the current rate for Claude. Tokens include cache reads, shown separately: on Claude they weigh about 120 times input plus output tokens. That is what made the old report inconsistent (787 sessions, 15.6 M tokens, $2,194).

A Kanban run stopped by a quota wall (`rate_limited`) or manually taken back (`reclaimed`) is not a unit of work: the card restarts and the model produced nothing. A run fails if it crashes, gives up, times out or does not start. A sub-agent fails when its session did not close normally.

The "Tickets livrés sans toi" and "Tokens par carte livrée" KPIs come from `scripts/kpi_tokens_per_card.py`, cached for 10 minutes. The script lived in Pilotage until its 3.17.1; it now ships with Consommation and still reads the delivery rules (`sans_toi`) from the installed Pilotage `plugin_api.py`.

Projects take the name of the Hermes project (`hermes project list`) whose folder contains the session's; a card worktree (`/srv/hermes-ssd/workspaces/<repo>/…`) counts for the `~/repos/<repo>` repository. Without a project, the folder name is used.

API contract: `docs/api.md`.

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