<div align="center">

<img src="docs/img/hero.png" alt="hermes-metrics: the Usage tab inside Hermes Agent" width="100%">

# hermes-metrics

**Know where every token goes, and what it costs.**
Tokens and API-equivalent cost per model, project, day and task, inside [Hermes Agent](https://hermes-agent.nousresearch.com/docs).

![version](https://img.shields.io/badge/version-0.12.0-ffe6cb?labelColor=041c1c)
![Hermes plugin](https://img.shields.io/badge/Hermes-plugin-ffe6cb?labelColor=041c1c)
![licence](https://img.shields.io/badge/licence-MIT-ffe6cb?labelColor=041c1c)

[Install](#install) · [Features](#features) · [How it is calculated](docs/measures.md) · [API](docs/api.md) · [Data and network](#what-usage-reads-writes-and-calls)

</div>

## Install

Requires Hermes 1.1.0 or newer.

```sh
hermes plugins install Zacaria/hermes-metrics --enable
```

Then open the **Usage** tab in the web dashboard or the desktop app, or run `/usage-dashboard`. It works on any Hermes install, with the history you already have: it reads your Hermes databases read-only and needs no other plugin ([what it reads, writes and calls](#what-usage-reads-writes-and-calls)). It follows the Hermes theme and time zone.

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

## What Usage reads, writes and calls

- **Reads**, always read-only:
  - the session database (`state.db`) of every Hermes profile: titles, folders, models and token counts, the role and time of each message, and the first message given to a sub-agent, to name it;
  - every Kanban board (`kanban.db`): card titles, folders and runs;
  - the project list (`projects.db`), and the names in the folders that hold your projects, to recognise links to them;
  - `config.yaml`: time zone, the plugin's settings and the web app's address.
- **Writes**, in `plugin-data/hermes-metrics/` under the Hermes root, shared by all profiles:
  - `events.db`: one row per model call, recorded by the `post_api_request` hook from installation onward (time, duration, session, profile, model, provider, token counts, finish reason), never a prompt or an answer;
  - `cache.db`: the results shown on the page, task titles included. Safe to delete.
- **Creates one Kanban card** when you click **Send** in **Fix me**, and nothing before. The page remembers the board you chose in the browser's local storage.
- **Calls**: Usage makes no network request of its own and sends your usage nowhere. To price a model, it asks Hermes, which may download a public price list (models.dev or OpenRouter). For a model Hermes has no price for, Hermes may also ask the provider recorded with the session for its model list, with the key you gave Hermes for it.
- **Runs in the background**: one thread writes the recorded calls. Others calculate the figures when the page asks for them, reading up to eight sessions at a time. No scheduled job, no other process.

## License

[MIT](LICENSE)
