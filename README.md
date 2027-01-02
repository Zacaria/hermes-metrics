<div align="center">

<img src="docs/img/hero.png" alt="hermes-metrics: the Usage tab inside Hermes Agent" width="100%">

# hermes-metrics

**Know where every token goes, and what it costs.**
Tokens and API-equivalent cost per model, project, day and task, inside [Hermes Agent](https://hermes-agent.nousresearch.com/docs).

![version](https://img.shields.io/badge/version-0.16.1-ffe6cb?labelColor=041c1c)
![Hermes plugin](https://img.shields.io/badge/Hermes-plugin-ffe6cb?labelColor=041c1c)
![licence](https://img.shields.io/badge/licence-MIT-ffe6cb?labelColor=041c1c)

[Install](#install) · [Features](#features) · [Video](docs/usage-demo.mp4) · [How it is calculated](docs/measures.md) · [Settings](docs/configuration.md) · [API](docs/api.md) · [Data and network](#what-usage-reads-writes-and-calls)

<a href="docs/usage-demo.mp4"><img src="docs/img/demo.gif" alt="Usage in motion: zooming on a day of spend, then the table of models by task level. Opens the full video." width="100%"></a>

<sub>Demo data. <a href="docs/usage-demo.mp4">Watch the full video</a>: Costs, Models, Savings and Tasks.</sub>

</div>

## Install

Requires Hermes 1.1.0 or newer.

```sh
hermes plugins install Zacaria/hermes-metrics --enable
```

Then open the **Usage** tab in the web dashboard or the desktop app, or run `/usage-dashboard`. It works on any Hermes install, with the history you already have: it reads the databases of the active profile read-only and needs no other plugin ([what it reads, writes and calls](#what-usage-reads-writes-and-calls)). It follows the Hermes theme and time zone. When Pilotage is installed with its request form on, its button also appears on the Usage page.

In the desktop app, a bookmark or link ending in `/?usage` opens Usage directly, including on a cold start.

## Features

One question per view, answered at the top. The project list on the left scopes every view and shows its simple, medium and hard tasks as coloured pictograms. Every table sorts by any column, both ways. Period, filters and zoom live in the URL, so Back works.

### See where the money goes

**Costs** splits spend, tokens and cache by model, project, day and hour. Select a part of the chart to zoom in.

<img src="docs/img/feature-costs.png" alt="Cost per day and per model, with cache reuse and cost per million tokens" width="100%">

The **Calendar** shows a year at a glance, one square per day. Click a day to see what it cost.

<img src="docs/img/feature-calendar.png" alt="A year of daily cost as a grid of weeks and days" width="100%">

### See what fills a new conversation

**Context** shows, per profile, how many tokens a new conversation reads before its first answer, and why: each auto-loaded skill, the skill catalog, memory (built-in or any external provider), each plugin's prompt section, project files, Hermes instructions, the tools of each MCP server and the first request. The causes are estimates; what they do not explain of the measured total is shown as not attributed. It also counts the compactions per card and per conversation, next to the profile's threshold.

With the `context_alert` setting on (off by default), Usage checks every hour and creates one blocked Kanban card when the median start of cards or chats grew by 10% or more over the seven days before, from five conversations.

### See what is using up your quotas

**Quotas** shows each subscription window with what is used, what is forecast at renewal and what is left after your reserve. Open a subscription to compare four estimates (linear trend, recent pace, usual habits, Kanban cards already engaged), set its reserve, and see which source used the tokens: conversations, notification wake-ups, card work, sub-agents, auxiliary calls or scheduled runs.

<img src="docs/img/feature-quotas.png" alt="Subscription windows with used share, forecast, reserve and state" width="100%">

Usage collects nothing from providers. Point the `quota_file` setting to a JSON file of subscription readings; its format, and the signal a router can read, are in [docs/quota-signal.md](docs/quota-signal.md). Without it, the token breakdown still works.

```yaml
plugins:
  entries:
    hermes-metrics:
      settings:
        quota_file: ~/.cache/my-usage/usage.json
```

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

Usage counts the **active profile** only: its history, its recorded calls, its Kanban runs, its settings. To add other profiles, name them in the `profiles` setting of the active profile, in Hermes's plugin settings, with `hermes plugins config hermes-metrics`, or in its `config.yaml`:

```yaml
plugins:
  entries:
    hermes-metrics:
      settings:
        profiles: [default, builder] # default is the profile in ~/.hermes; empty by default
```

The list is empty by default. A profile that is not named is not read. Changing the list recalculates the page; nothing is deleted.

Each profile records the exact time of its own model calls, used by the five-minute token curve, when the plugin is installed there: `hermes -p <profile> plugins install Zacaria/hermes-metrics --enable`.

## What Usage reads, writes and calls

- **Reads**, always read-only, for the active profile and the ones named in `profiles`:
  - the session database (`state.db`): titles, folders, models and token counts, the role and time of each message, whether it was a notification wake-up (answered by the database, the text is not read out), and the first message given to a sub-agent, to name it. For **Context**, also the system prompt and tool list Hermes stored for each conversation, its first request and the card id in it, and compression counts, only to measure their sizes;
  - the recorded calls (`events.db`), only the rows of those profiles;
  - the runs of those profiles on every Kanban board (`kanban.db`, shared by all profiles): card titles, folders and runs. Fix me also reads the ids and status of the cards Usage created;
  - the project list (`projects.db`, shared by all profiles), and the names in the folders that hold your projects, to recognise links to them;
  - the `config.yaml` of the counted profiles (compression threshold; for the active one, time zone, the plugin's settings and the web app's address) and their `SOUL.md`, to measure its size;
  - the file named in `quota_file`, when you set one.
- **Writes**, in the active profile's `plugin-data/hermes-metrics/`:
  - `events.db`: one row per model call, recorded by the `post_api_request` hook from installation onward (time, duration, session, profile, model, provider, token counts, finish reason), never a prompt or an answer;
  - `events.db` also keeps 40 days of subscription readings, when `quota_file` is set;
  - `cache.db`: the results shown on the page, task titles included, and for **Context** the size, name and file path of each cause, never the text. Safe to delete;
  - `reserves.json`: the reserve you set per subscription.
- **Creates a Kanban card** when you click **Send** in **Fix me**, and, only with `context_alert` on, when the starting context grows (at most one open per profile, and not again within seven days). **Send puts the previewed title and text on the board you choose, session details included (task titles, costs, ids); the worker assigned to the card can read them.** Usage creates it with the `hermes kanban create` command, without a shell, and never writes to a database of Hermes itself. The page remembers the board you chose in the browser's local storage.
- **Calls**: Usage makes no network request of its own and sends your usage nowhere. To price a model, it asks Hermes, which may download a public price list (models.dev or OpenRouter). For a model Hermes has no price for, Hermes may also ask the provider recorded with the session for its model list, with the key you gave Hermes for it.
- **Runs in the background**: one thread writes the recorded calls. Others calculate the figures when the page asks for them, reading up to eight sessions at a time. The one other process is `hermes kanban create`, for Send and for the context alert. One hourly idle task runs the alert check and does nothing while `context_alert` is off.

## Releases

Publish a release with notes generated by GitHub:

```sh
gh release create <tag> --generate-notes
```

## Contributors

See [CONTRIBUTING.md](CONTRIBUTING.md) for commit and pull request title conventions.

<!-- contributors:start -->

<a href="https://github.com/Zacaria"><img src="https://avatars.githubusercontent.com/u/5860751?v=4&s=96" width="48" height="48" alt="Zacaria"></a>
<a href="https://github.com/GodBoii"><img src="https://avatars.githubusercontent.com/u/104522085?v=4&s=96" width="48" height="48" alt="GodBoii"></a>
<a href="https://github.com/EricJunior1"><img src="https://avatars.githubusercontent.com/u/166300286?v=4&s=96" width="48" height="48" alt="EricJunior1"></a>
<a href="https://github.com/itshussainsprojects"><img src="https://avatars.githubusercontent.com/u/129107501?v=4&s=96" width="48" height="48" alt="itshussainsprojects"></a>
<a href="https://github.com/judelahage"><img src="https://avatars.githubusercontent.com/u/106047025?v=4&s=96" width="48" height="48" alt="judelahage"></a>
<a href="https://github.com/primeyeat"><img src="https://avatars.githubusercontent.com/u/75688100?v=4&s=96" width="48" height="48" alt="primeyeat"></a>
<a href="https://github.com/LUXHIB"><img src="https://avatars.githubusercontent.com/u/118387026?v=4&s=96" width="48" height="48" alt="LUXHIB"></a>

<!-- contributors:end -->

## License

[MIT](LICENSE)
