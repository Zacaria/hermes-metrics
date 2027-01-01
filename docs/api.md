# API, contract 1

Served by the dashboard under `/api/plugins/hermes-metrics/`. Times are Unix seconds. A missing measure is `null`, never 0. `days` is 1, 7, 30 or 90; anything else answers 422.

Both main routes answer at once with the last stored result. `warming: true` means a calculation is running: ask again. `failure` holds the message of a failed calculation, retried automatically. `errors` lists what could not be read. `profiles` lists the profiles counted: the active one and those named in the plugin's `profiles` setting. A stored result is only served for the same list.

## `GET summary?days=7`

| Field                                                                  | Content                                                                                                                                                                              |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `contract`, `profiles`, `generated_at`, `warming`, `failure`, `errors` | see above; `contract` is `"1"`                                                                                                                                                       |
| `timezone`                                                             | IANA name used for days and hours                                                                                                                                                    |
| `period`                                                               | `days`, `start`, `end`                                                                                                                                                               |
| `thresholds`                                                           | level thresholds: `tools`, `minutes`, `calls`, each `[medium, hard]`                                                                                                                 |
| `overview`                                                             | `tokens` {`total`, `input`, `output`, `cache_read`, `cache_write`}, `cost_usd`, `tasks`                                                                                              |
| `models[]`                                                             | `model`, `provider`, `billing` (`included`, `billed`, `unknown`), `sessions`, `calls`, `tokens`, `cost_usd`, `pricing_known`                                                         |
| `origins[]`                                                            | `provider`, `model`, `origin`, `calls`, `input`, `cache_read`, `cache_write`, `output`; origins are conversation, notification, card, subagent, auxiliary, scheduled or unclassified |
| `levels_total`                                                         | number of tasks per level: `simple`, `medium`, `hard`                                                                                                                                |
| `projects[]`                                                           | `name`, `hermes_project`, `cost_usd`, `tokens`, `tasks`, `levels`                                                                                                                    |
| `task_columns`, `tasks`                                                | column names, then one array per task started in the period                                                                                                                          |
| `calls`                                                                | exact call times from `events.db`: `since`, `bucket_s`, `models`, `points` as `[time, [tokens per model]]`                                                                           |

Task columns: `kind` (`card`, `subagent`, `chat`), `profile`, `title`, `model`, `level`, `started_at`, `ended_at`, `running`, `active_s`, `tokens`, `cost_usd`, `project`, `board`, `card_id`, `session_id`, `tool_calls`, `api_calls`. In the UI, click the card number to copy its full ID for Kanban search.

## `GET quota` and `POST quota/reserve`

`GET quota` computes the [quota signal](quota-signal.md) synchronously. `POST quota/reserve` accepts `{"subscription":"claude","percent":15}` and returns the new signal. Percent must be a strict integer from 0 to 100 (otherwise 422); unknown or view-only subscriptions return 404. If the saved `reserves.json` cannot be read as a JSON object, the request returns 503 with `{"detail":"Cannot read reserves.json"}` and leaves the file unchanged.

## `GET insights?days=7`

| Field                                                                                        | Content                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contract`, `profiles`, `timezone`, `period`, `generated_at`, `warming`, `failure`, `errors` | as above                                                                                                                                                                                           |
| `facts`                                                                                      | 370 days of usage per day, hour, model and project: `columns`, `models`, `projects`, `rows` (model and project are indexes)                                                                        |
| `sessions[]`                                                                                 | Only sessions that started sub-agents: `session_id`, `title`, `profile`, `source`, `model`, `project`, `started_at`, `own_cost_usd`, `subagents_cost_usd`, `subagents`, `total_cost_usd`, `tokens` |
| `leads[]`                                                                                    | `id`, stable `key` (id and sorted filter values), `text`, `action`, `gain_usd`, `filter` (any of `model`, `project`, `level`, `kind`)                                                              |
| `fix`                                                                                        | `null` when unavailable, otherwise `assignee` and `cards` keyed by finding key, with `board`, `card_id`, `status`; computed on every request                                                       |

Up to five leads are returned: positive `gain_usd` values first in descending order, followed by unquantified observations ordered by money at stake. `gain_usd: null` is not a saving estimate. Lead ids: `simple-on-expensive-model`, `cache-writes`, `cache-reuse`, `cost-per-million`, `dominant-project`, `subagents`.

## `POST fix/preview`

Send JSON `{"days": 7, "key": "finding-key"}`. Creates nothing. Returns the exact card (`title`, `body`, `assignee`), a one-use `preview` id, `boards[]` (`slug`, `name`), the current `board`, and `card` when one already exists for the finding. The server keeps the last 32 previews in memory; a change of the `profiles` setting expires them.

## `POST fix`

Send JSON `{"days": 7, "key": "finding-key", "preview": "id", "board": "slug"}`. Creates the card that was previewed, word for word, on the chosen board, with `hermes kanban create`: the card and its session details are then readable by the assigned worker. Returns `board`, `card_id`, `status`, and `created`; a non-archived card for the same key is reused across boards and periods. The card is assigned to `builder` if available, otherwise `default`, with no pinned model; it asks before changing routing, models or configuration.

Errors for both: 404 missing finding, 409 unknown or expired preview, 422 invalid days, key over 300 characters or unknown board, 503 unavailable Kanban. Neither creates a board database.

## `GET context?days=7`

Returns the common contract, selected profiles, period, timezone, warming, failure and errors, plus `since`, `alert`, `agents` and `compactions`. Each agent has its compression `threshold`, session count, average start size, cached share, compression count, median-window `change` and session `types`. Each type has its averages, estimated `causes`, `unattributed`, `change`, and daily rows. Compactions contain up to 50 `cards` and `conversations` each. Changes compare the last 24 hours with the preceding seven days, independently of `days`, for `card` and `chat` types only (`null` otherwise). The endpoint returns the last cached result while refreshing asynchronously.

## `GET health`

`{"ok": true, "version": "0.16.1"}`

## Files

All in `<profile home>/plugin-data/hermes-metrics/`, one folder per profile (`~/.hermes` for the default one):

- `events.db`: calls recorded by the `post_api_request` hook and up to 40 days of quota samples. Calls cannot be rebuilt.
- `reserves.json`: per-subscription quota reserves for the active profile.
- `cache.db`: stored summary and insights results and message-free turn metadata of the profile's view. Safe to delete; it is rebuilt at the next visit.

The optional readings JSON lives at the path configured by `quota_file`; Usage does not fetch it from providers.
