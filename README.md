<div align="center">

<img src="docs/img/hero.png" alt="hermes-metrics: the Usage tab inside Hermes Agent" width="100%">

# hermes-metrics

**Know where every token goes, and what it costs.**
Tokens and API-equivalent cost per model, project, day and task, inside [Hermes Agent](https://hermes-agent.nousresearch.com/docs).

![version](https://img.shields.io/badge/version-0.11.3-ffe6cb?labelColor=041c1c)
![Hermes plugin](https://img.shields.io/badge/Hermes-plugin-ffe6cb?labelColor=041c1c)
![licence](https://img.shields.io/badge/licence-MIT-ffe6cb?labelColor=041c1c)

[Install](#install) · [Features](#features) · [How it is calculated](docs/measures.md) · [API](docs/api.md)

</div>

## Install

```sh
hermes plugins install Zacaria/hermes-metrics --enable
```

Then open the **Usage** tab in the web dashboard or the desktop app, or run `/usage-dashboard`. It works on any Hermes install, with the history you already have: it reads your Hermes databases read-only, needs no other plugin and sends nothing anywhere. It follows the Hermes theme and time zone.

## Features

One question per view, answered at the top. The project list on the left scopes every view and shows its simple, medium and hard tasks as coloured pictograms. Every table sorts by any column, both ways. Period, filters and zoom live in the URL, so Back works.

### See where the money goes

**Costs** splits spend, tokens and cache by model, project, day and hour. Select a part of the chart to zoom in.

<img src="docs/img/feature-costs.png" alt="Cost per day and per model, with cache reuse and cost per million tokens" width="100%">

The **Calendar** shows a year at a glance, one square per day. Click a day to see what it cost.

<img src="docs/img/feature-calendar.png" alt="A year of daily cost as a grid of weeks and days" width="100%">

### Know which model does which kind of task

**Models** crosses each model with the level of the tasks it was given: simple, medium or hard. Click a row to open its tasks.

<img src="docs/img/feature-models.png" alt="Table of models and task levels with their cost and share of spend" width="100%">

### Find what to change first

**Savings** shows up to five leads, with estimated savings first and observations under **Worth checking**. The count includes only quantified savings. Each lead opens its tasks. When Kanban is available, **Fix me** first shows the card: title, assignee, exact text, and the board to send it to (your last choice, otherwise Hermes's current board). Nothing is created before **Send**. There is one investigation card per finding, assigned to `builder` if available, otherwise `default`, with no pinned model. The card asks before changing routing, models or configuration; it never changes them itself. Archive the card to ask again; the button is hidden without Kanban.

<img src="docs/img/feature-savings.png" alt="Ranked savings leads" width="100%">

### Find any task, with its price

**Tasks** lists every chat request, sub-agent and Kanban card with its duration, tokens and cost, and shows them on a timeline, by duration and cost, or by profile. For a card, click its card number to copy the full ID for Kanban search; the same applies to a card returned by **Fix me**.

<img src="docs/img/feature-tasks.png" alt="Filterable list of tasks with duration, tokens and cost" width="100%">

<sub>All visuals use generated demo data, not real usage.</sub>

## Several profiles

One installed copy shows the history of every Hermes profile. Install the plugin in the other profiles too if you want the exact time of their model calls, used by the five-minute token curve: `hermes -p <profile> plugins install Zacaria/hermes-metrics --enable`.

## Objective

Answer "where do my tokens go, and how much does it cost?", as a standalone plugin that can be proposed to Hermes (Zacaria, 2026-12-22).

## Decisions

1. The plugin measures Hermes only (Zacaria, 2026-12-20).
2. It covers tokens and costs only. Routing lives in hermes-kanban-manager; delivery and autonomy figures live in Pilotage. It depends on neither (Zacaria, 2026-12-22).
3. Each task carries a level, **simple / medium / hard** (Zacaria, 2026-12-20), from tool calls, active time and model calls. Tokens are excluded, and the thresholds are plugin settings. *Agent's choice: the [six-point rule](docs/measures.md#tasks-and-levels).*
4. History comes from the Hermes databases, read-only. One hook, `post_api_request`, records the time and tokens of each call from installation onward; prompts and messages are never stored.
5. Costs are API-rate equivalents and shown as such; subscriptions are "included".
6. Interface in English (Zacaria, 2026-12-22), on the theme variables of the Hermes app.
7. Public repository `Zacaria/hermes-metrics` (Zacaria, 2026-12-20).
