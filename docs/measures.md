# How the measures are calculated

The [API contract](api.md) describes the fields. This page explains the rules behind the numbers.

## Costs and tokens

- Costs are API-rate equivalents, never invoices; subscriptions are "included".
- They are recomputed at the current Hermes rate (`agent/usage_pricing.py`, public provider prices), never taken from `estimated_cost_usd`: each stored row was priced at the rate of the day it was recorded. If the table fails to load, the page says « Tarifs Hermes indisponibles » and keeps the last priced summary.
- Tokens include cache reads, which outweigh input and output on Claude.
- Cache reuse = cache reads / (input + cache writes + cache reads). Write share = cache-write cost / total cost. Cost per million = total cost / all tokens × 1,000,000.
- The full cost of a session includes its descendants. Dates are session start dates in Paris time.
- A missing value reads « non mesuré », never 0.

## Units of work and levels

- A unit is a Kanban run, a sub-agent or a main-agent turn (one request and its answer). Turn tokens are split by the number of model responses.
- Six-point rule: tool calls (15 and 60), active duration (5 and 20 min), model calls (20 and 80). 0–1 is simple, 2–4 moyenne, 5+ difficile. Tokens are excluded. Thresholds are plugin settings.
- Interruptions longer than ten minutes do not count toward active duration.
- A run stopped by a quota wall (`rate_limited`) or taken back by hand (`reclaimed`) is not a unit in Tâches: the card restarts.
- In « Durée et coût », beyond 2,000 units, overlapping dots (same 3 px cell) are grouped behind the most expensive one.

## Outcomes: model or environment

One function decides, `failure_cause` in `dashboard/hm_core.py`. It reads the recorded outcome, block kind and reason:

- **Failed by the model** (`modele`): time limit, context or iteration budget exhausted, run ended without returning the card.
- **Blocked by the environment** (`environnement`): busy or unreachable machine or GPU, missing key, access or tool, exhausted quota reported by the agent, interrupted worker or gateway, launch or worktree error.
- **Neither** when the text proves nothing: paused, taken back by hand, requeued by a quota wall or unknown cause.

Waiting for the user is a separate outcome. Only successes and model failures are judged, so an environment block never lowers the success rate of a model. A first pass succeeds when the card was not sent back for changes or restarted.

## Which model for which level

A model is advised once it has 20 judged runs and a known cost at that level. Among the models within 5 points of the best first-pass rate, the cheapest is chosen.

Router savings price the same tokens at the profile model's rate, minus the actual cost. Savings lost on recovered runs are deducted from the net figure. Runs without a rate are counted apart.

## Improvement leads

At most five leads, ranked by estimated impact:

1. Simple tasks on a top-tier model: saving from pricing its token mix at the cheaper model of the same family, shown from $1.
2. Cache writes: at least 20% of measured cost.
3. Cache reuse: below 90% for a model that accounts for at least 5% of cost.
4. Dominant project: at least 30% of cost.
5. Cost per million: up at least 20% over the last third of the period (7 days or more).
6. Sub-agents: tasks where they cost more than the session itself, from 10% of total cost.

Leads are signals, not guaranteed savings: switching model can change quality.

## Projects, history and shared indicators

- A project is the Hermes project (`hermes project list`) whose folder contains the session's. A card worktree counts for its repository. Without a project, the folder name is used.
- Hourly and five-minute detail, approvals and `clarify` exist from installation onward. Approvals keep the rule and the choice, never the command.
- « Tickets livrés sans toi » and « Tokens par carte livrée » come from `scripts/kpi_tokens_per_card.py`, cached for 10 minutes, with the delivery rules of the installed Pilotage plugin.
