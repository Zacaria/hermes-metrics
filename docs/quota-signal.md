# Subscription quota signal, contract 1

How much room each subscription has before its windows renew, and how much of it is kept in reserve. The Quotas tab shows it; a router can read it without the page.

## Where the readings come from

Usage collects nothing from providers. It reads one local JSON file named by the `quota_file` setting (empty by default), written by whatever already reads your subscriptions:

```json
{
  "collected_at": 1798440487,
  "providers": [
    {
      "id": "claude",
      "name": "Claude",
      "status": "ok",
      "windows": [{ "label": "Week", "used_percent": 33, "resets_at": "2027-01-02T06:00:00+00:00" }]
    }
  ]
}
```

- `credits` (optional): `true` when paid credits still carry work past the plan limit.
- `status`: `ok`, `login` or `unavailable`. An optional `_provider_collected_at` object (`{id: time}`) dates one provider separately.
- Window length comes from `window_s` when given, else from the label: `5 h` or `Session`; `Week`, `Weekly`, `Current week`, `Semaine`; `Month`, `Monthly allowance`, `Mois` (the calendar month before the reset). `Week X`, `X week` or `Semaine X` is a window of model X only.
- `used_percent` may exceed 100 when a limit is overrun: the value is kept as read, and the window and its subscription are `exhausted`, never `mobilisable`. A negative or non-numeric `used_percent` is not measured.
- A reading older than 15 minutes is not used: no value, no spare quota.

Ids map to Hermes providers: `claude` (`claude-subscription-directsdk-experimental`, `anthropic`), `codex` (`openai-codex`), `gemini` (`google-ai-ultra`). Any other id, such as `grok`, is **view only**: shown, never counted as spare.

## Reading the signal

```sh
python3 <plugin folder>/dashboard/hm_quota.py --home ~/.hermes   # Hermes's own python (needs ruamel.yaml, which comes with Hermes)
```

The same JSON answers `GET /api/plugins/hermes-metrics/quota`. It is computed when asked.

**Rule for a consumer:** give extra work to a subscription only when `mobilisable` is `true` and `valid_until` is in the future. Anything else means no spare quota. Percentages of different windows or subscriptions are never added. A spare quota approves nothing: it does not start work.

| Field                                         | Content                                                                                                           |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `contract`                                    | `"1"`                                                                                                             |
| `generated_at`, `collected_at`, `valid_until` | Unix seconds; `collected_at` and `valid_until` are `null` without a reading; `valid_until` = `collected_at` + 900 |
| `configured`, `fresh`, `errors`               | `quota_file` set; reading under 15 minutes old; what could not be read                                            |
| `subscriptions[]`                             | below                                                                                                             |

| Subscription field                 | Content                                                                                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `name`, `hermes_providers[]` |                                                                                                                                                                                       |
| `status`                           | of the reading: `ok`, `login`, `unavailable`, `stale`                                                                                                                                 |
| `state`                            | `ok`, `at_risk`, `exhausted`, `unknown`, `view_only`: the worst of its all-model windows                                                                                              |
| `mobilisable`                      | `true` only when `state` is `ok`                                                                                                                                                      |
| `limiting_window`                  | label of the window that gives the state, `null` when `ok`                                                                                                                            |
| `credits`                          | `true` when the reading is fresh and says paid credits are usable. It changes neither `state` nor `mobilisable`: spending them is the consumer's choice, never spare quota            |
| `reserve_percent`                  | kept free in each window; 10 unless changed                                                                                                                                           |
| `windows[]`                        | `label`, `scope` (model name or `null`), `resets_at` (Unix seconds), `length_s`, `used_percent`, `estimates`, `forecast_percent`, `basis`, `margin_percent`, `state`, `uncertainty[]` |

## Estimates

Each is the percentage expected to be used when the window renews, or `null` when it cannot be measured.

| `estimates` key | Rule                                                                                                                                                                                   |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `linear`        | used × length / elapsed. `null` in the first 5% of a window.                                                                                                                           |
| `recent`        | used + the slope of the stored readings of this window over the last max(1 h, length / 7), times the time left. Needs readings spanning at least a quarter of that.                    |
| `habit`         | used × (1 + usual Hermes use of the hours left / usual use of the hours elapsed), by hour of the week over 28 days. Needs 7 days of recorded calls.                                    |
| `committed`     | used + Kanban cards already engaged × mean tokens of a card (7 days) × percent per token of this window. Windows under a day count running cards, longer ones running and ready cards. |

`forecast_percent` is the **highest** of them and `basis` names it, so no single estimate can promise a surplus. Without `linear`, `recent` or `habit`, there is no forecast. `margin_percent` = 100 − reserve − forecast. A window is `exhausted` at or above 100% used, `at_risk` when the margin is 0 or less, `ok` when positive, `unknown` without a fresh value or a forecast.

`uncertainty` lists what is missing: `early_window`, `no_recent_readings`, `no_habit_history`, `no_call_history` (recorded calls do not cover the window, so engaged cards cannot be sized). Use outside Hermes is in `used_percent` but not in Hermes's calls, which makes `committed` high rather than low.

## Stored

`events.db` of the recording profile keeps 40 days of readings (`quota_samples`), added when the signal is computed and at most every five minutes while Hermes calls models. Reserves are in `plugin-data/hermes-metrics/reserves.json` of the active profile, set from the Quotas tab (`POST quota/reserve` with `{"subscription": "claude", "percent": 15}`).

## Where the tokens went: `origins`

`GET summary` also returns `origins[]`: `provider`, `model`, `origin`, `calls`, `input` (uncached), `cache_read`, `cache_write`, `output`. Every call is in exactly one origin, so their sum is the period's total.

| `origin`       | Content                                                            |
| -------------- | ------------------------------------------------------------------ |
| `conversation` | answers to what a person wrote                                     |
| `notification` | answers to a wake-up: finished card, finished process or sub-agent |
| `card`         | Kanban card runs                                                   |
| `subagent`     | sub-agents                                                         |
| `auxiliary`    | Hermes's side calls: compression, titles, reviews, vision          |
| `scheduled`    | cron runs                                                          |
| `unclassified` | chat sessions whose messages could not be read                     |

A chat session's tokens are split between `conversation` and `notification` by their number of model responses. Message text is never stored: the database answers only whether a row was a wake-up.
