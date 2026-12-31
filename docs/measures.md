# How the measures are calculated

The [API](api.md) describes the fields. This page explains the rules behind the numbers.

## Quotas

Optional local subscription readings, forecasts and reserves are described in [Quota signal](quota-signal.md).

## Costs and tokens

- Costs are API-rate equivalents, never invoices. A subscription is "included": it is not billed per token.
- They are recalculated at the current Hermes rate (`agent/usage_pricing.py`), not taken from the estimate stored with each session, which used the rate of its day. If the price table cannot be loaded, the page says so.
- A model without a known price is left out of the sums; its tokens still count.
- Tokens include cache reads, which outweigh input and output on many models.
- Cache reuse = cache reads / (input + cache writes + cache reads). Cache-write share = cache-write cost / total cost. Cost per million = total cost / all tokens × 1,000,000.
- Usage is counted on the day its session started, in the Hermes time zone (`timezone` in `config.yaml`, else the system's). A period starts on a full hour.
- A missing value reads "not measured", never 0.

## Tasks and levels

- A task is a chat request with its answer, a sub-agent, or a run of a Kanban card. The tokens of a chat session are split between its requests by their number of model responses. In-place compaction copies are counted once using message identity; older rows without identity are matched by timestamp, content and tool fields across archived and active copies. Standalone compaction handoffs are not requests.
- Regression coverage: `pytest -q tests/test_summary.py` checks copied turns, task costs and cache invalidation with fictional sessions. UI and Improve use the same summary tasks.
- Six-point rule: tool calls (15 and 60), active time (5 and 20 min) and model calls (20 and 80) give one point per threshold reached. 0–1 is simple, 2–4 medium, 5–6 hard. Tokens are excluded. The thresholds are [plugin settings](configuration.md).
- In a chat, pauses longer than ten minutes do not count as active time.
- Scheduled (cron) sessions count in costs but are not listed as tasks.
- A card run stopped by a quota limit or taken back by hand is not a task: the card runs again. Neither is a card closed by hand without an agent.
- When a session's messages cannot be read, it is shown as one task with all its tokens and cost, and the page says so.

## Savings

At most five leads: positive estimated savings first, ordered by estimated gain; remaining slots contain observations ordered by money at stake. Observations appear under **Worth checking** and are not counted as savings. When none are quantified, the view says no estimated savings were found.

1. Simple tasks on an expensive model: the same tokens priced at a model of the same family that costs at most 60% as much, among those you already use. Shown from $1.
2. Cache writes: at least 20% of the cost. This is an observation to investigate, not an estimate or a recommendation to reduce writes.
3. Cache reuse: below 90% for a model that accounts for at least 5% of the cost.
4. Dominant project: at least 30% of the cost.
5. Cost per million tokens: up at least 20% over the last third of the period (7 days or more).
6. Sub-agents: sessions where they cost more than the main agent, from 10% of the cost.

Leads are signals, not guaranteed savings: a cheaper model can give a weaker result. Fix me shows an investigation card and creates it only when you send it; it never changes the configuration. It reuses any non-archived card for the same finding across boards and periods; archive it to ask again.

Regression coverage: `pytest -q tests/test_insights.py` exercises ranking and rule calculations with fictional usage. After `npm install` in `tests/ui`, `node tests/ui/savings.mjs` exercises the web and generated desktop views, counts, empty state and entry timing; `node tests/ui/savings-fr.mjs` checks localized fresh and legacy leads, refresh, and live language switching; `node tests/ui/task-selection.mjs` checks task navigation using synthetic fixtures. These tests do not exercise an installed plugin.

## Projects

A session belongs to the first match of:

1. the Hermes project recorded with the session;
2. the project of the Kanban card that worked in the same folder;
3. the Hermes project whose folder contains the session's folder;
4. a Hermes project whose folder name appears in the path;
5. for a card worktree, the folder that holds it;
6. the folder's own name.

A sub-agent without a folder takes the project of its parent.

## Context

Starting context is the first recorded call's input plus cache reads and writes. Compression continuations and sessions already underway when recording began are excluded. Cause sizes use Hermes' rough token estimator; unknown tool schemas and estimation differences remain unattributed. Compression counts come from session usage, independently of call recording. The last 24 hours are compared with the seven days before for cards and chats only: scheduled jobs, one-shots and sub-agents each have their own prompt, so their median moves with the mix. A compaction is one compression model call (a retried summary counts twice). The hourly alert is off by default; its growth percentage and minimum sample size are configurable. It creates a blocked question, never changes context configuration. Regression coverage: `tests/test_context.py` uses fictional sessions and a throwaway Kanban.
