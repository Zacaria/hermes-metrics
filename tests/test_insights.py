import datetime as dt
import json
import time
import types
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest
from test_summary import add_session, count_also, isolated, make_state, run_sql  # noqa: F401 (isolated is a fixture)

from dashboard import hm_core
from dashboard import hm_insights as insights
from dashboard import hm_summary as summary

# Dollars per million tokens, per bucket, of invented models: no rule may know a model by name.
RATES = {"acme-big": 10, "acme-mid": 5, "acme-small": 1, "acme-close": 8, "other-cheap": 6, "tiered": 1}
KEYS = {"contract", "timezone", "period", "generated_at", "warming", "failure", "errors", "facts", "sessions", "leads"}
COLUMNS = [
    "day",
    "hour",
    "model",
    "project",
    "input",
    "output",
    "cache_read",
    "cache_write",
    "cost",
    "cost_cache_write",
    "sessions",
]


def calculate(days, home):
    return insights.calculate(days, home, summary.selected_profiles(home))


def empty_insights(days, home):
    return insights.empty(days, home, summary.selected_profiles(home))


def empty_summary(days, home):
    return summary.empty(days, home, summary.selected_profiles(home))


@pytest.fixture(autouse=True)
def prices(isolated, monkeypatch):  # noqa: F811 - pytest injects the imported fixture
    def lookup(model, provider=None, base_url=None):
        if model not in RATES:
            return None
        rates = {k + "_cost_per_million": RATES[model] for k in summary.BUCKETS}
        if model == "tiered":
            rates["output_cost_per_million"] = 2
        return types.SimpleNamespace(**rates)

    monkeypatch.setattr(hm_core, "_PRICES", {})
    monkeypatch.setattr(hm_core, "_pricing_table", lambda: lookup)


def spend(state, sid, model, at=100, *, parent=None, source="cli", cwd="/fiction/atelier", **tokens):
    add_session(
        state,
        sid,
        time.time() - at,
        source=source,
        parent_session_id=parent,
        cwd=cwd,
        model=model,
        usage={"model": model, **{k + "_tokens": v for k, v in tokens.items()}},
    )


def leads(result):
    return {item["id"]: item for item in insights.present(result, {"task_columns": [], "tasks": []})["leads"]}


def test_facts_sessions_and_contract_keys(tmp_path):
    state = make_state(tmp_path / "state.db")
    spend(state, "root", "acme-big", input=1_000_000, cache_read=2_000_000, cache_write=1_000_000)
    spend(state, "child", "acme-big[1m]", 90, parent="root", source="subagent", cwd=None, input=2_000_000)
    spend(state, "grandchild", "acme-big", 80, parent="child", source="subagent", cwd=None, input=1_000_000)
    spend(state, "continued", "acme-big", 70, parent="root", input=1_000_000)
    spend(state, "odd", "unpriced-xyz", 60, input=42)
    result = insights.present(calculate(7, tmp_path), empty_summary(7, tmp_path))
    assert set(result) == set(empty_insights(7, tmp_path)) == KEYS | {"profiles"}
    assert result["contract"] == "1" and result["errors"] == [] and result["warming"] is False
    facts = result["facts"]
    assert (
        facts["columns"] == COLUMNS
        and facts["models"] == ["acme-big", "unpriced-xyz"]
        and facts["projects"] == ["atelier"]
    )
    rows = [dict(zip(COLUMNS, row)) for row in facts["rows"]]
    assert sum(r["input"] for r in rows) == 5_000_042 and sum(r["sessions"] for r in rows) == 5
    assert sum(r["cost"] or 0 for r in rows) == 80 and sum(r["cost_cache_write"] or 0 for r in rows) == 10
    assert [(r["cost"], r["cost_cache_write"]) for r in rows if r["model"] == 1] == [(None, None)]
    (root,) = result["sessions"]
    assert root["session_id"] == "root" and root["subagents"] == 2
    assert (root["own_cost_usd"], root["subagents_cost_usd"], root["total_cost_usd"], root["tokens"]) == (
        40,
        30,
        70,
        7_000_000,
    )
    assert set(root) == {
        "session_id",
        "title",
        "profile",
        "source",
        "model",
        "project",
        "started_at",
        "own_cost_usd",
        "subagents_cost_usd",
        "subagents",
        "total_cost_usd",
        "tokens",
    }


def test_facts_cover_370_local_days(tmp_path, monkeypatch):
    monkeypatch.setenv("HERMES_TIMEZONE", "Pacific/Auckland")
    zone = ZoneInfo("Pacific/Auckland")
    now = 1_797_940_000
    monkeypatch.setattr(time, "time", lambda: now)
    first = dt.datetime.fromtimestamp(now, zone).date() - dt.timedelta(days=370)
    midnight = dt.datetime.combine(first, dt.time(), zone).timestamp()
    state = make_state(tmp_path / "state.db")
    for sid, at, count in [("now", now - 100, 10), ("old", midnight + 3600, 30), ("outside", midnight - 3600, 40)]:
        spend(state, sid, "acme-big", now - at, input=count)
    result = calculate(7, tmp_path)
    rows = result["facts"]["rows"]
    assert result["timezone"] == "Pacific/Auckland" and sum(r[4] for r in rows) == 40
    assert rows[0][:2] == [int(midnight), 1]
    assert result["sessions"] == []


def test_cache_project_and_subagent_leads(tmp_path):
    state = make_state(tmp_path / "state.db")
    spend(state, "root", "acme-big", input=1_000_000, cache_write=10_000_000)
    spend(state, "child", "acme-big", 90, parent="root", source="subagent", input=20_000_000)
    found = leads(calculate(1, tmp_path))
    assert found["cache-writes"]["filter"] == {"model": "acme-big"}
    assert (
        found["cache-writes"]["text"]
        == "Saving context to the cache cost $100, 32% of the total. acme-big spends the most on it."
    )
    assert (
        found["cache-reuse"]["text"] == "acme-big re-reads only 0% of its context from the cache; the rest costs more."
    )
    assert {k: v for k, v in found["dominant-project"].items() if k != "fr"} == {
        "id": "dominant-project",
        "key": "dominant-project:atelier",
        "text": "atelier takes 100% of the cost: $310.",
        "gain_usd": None,
        "action": "Open its most expensive tasks first: this is where a change saves the most.",
        "filter": {"project": "atelier"},
    }
    assert found["subagents"]["filter"] == {"kind": "subagent"}
    assert (
        found["subagents"]["text"] == "1 session spent more on sub-agents than on the main agent: $200 in sub-agents."
    )
    assert "cost-per-million" not in found


def test_lead_key_is_stable_across_figures_and_filter_insertion_order():
    first = insights.lead(1, "simple-on-expensive-model", "a", "b", {"model": "acme-big", "level": "simple"})[1]
    second = insights.lead(9, "simple-on-expensive-model", "c", "d", {"level": "simple", "model": "acme-big"})[1]
    assert first["key"] == second["key"] == "simple-on-expensive-model:acme-big:simple"


def test_no_lead_without_a_reason(tmp_path):
    state = make_state(tmp_path / "state.db")
    for i in range(5):
        spend(state, str(i), "acme-big", cwd=f"/fiction/{i}", input=100_000, cache_read=10_000_000)
    assert leads(calculate(7, tmp_path)) == {}


def test_cost_per_million_rise(tmp_path):
    state = make_state(tmp_path / "state.db")
    add_session(state, "early", time.time() - 6 * 86400, usage={"model": "tiered", "input_tokens": 1_000_000})
    add_session(state, "late", time.time() - 100, usage={"model": "tiered", "output_tokens": 1_000_000})
    found = leads(calculate(7, tmp_path))
    assert (
        found["cost-per-million"]["text"]
        == "tiered costs 100% more per million tokens over the last third of the period."
    )
    assert "cost-per-million" not in leads(calculate(1, tmp_path))


def test_simple_tasks_lead_comes_from_the_summary_at_response_time(tmp_path):
    state = make_state(tmp_path / "state.db")
    spend(state, "big", "acme-big", input=10_000_000)
    for i, model in enumerate(("acme-mid", "acme-small", "acme-close", "other-cheap")):
        spend(state, model, model, 86400 * (30 + i), input=1)
    value = calculate(7, tmp_path)
    columns = summary.TASK_COLUMNS
    row = lambda model, level, cost: [{"model": model, "level": level, "cost_usd": cost}.get(c) for c in columns]
    tasks = {
        "task_columns": columns,
        "tasks": [
            row("acme-big", "simple", 30),
            row("acme-big", "simple", 10),
            row("acme-big", "hard", 500),
            row("acme-mid", "simple", None),
        ],
    }
    found = next(x for x in insights.present(value, tasks)["leads"] if x["id"] == "simple-on-expensive-model")
    # acme-mid is the most expensive model of the family at 60% of the cost or less (acme-close is 80%).
    assert {k: v for k, v in found.items() if k not in ("fr", "alternative")} == {
        "id": "simple-on-expensive-model",
        "key": "simple-on-expensive-model:acme-big:simple",
        "gain_usd": 20,
        "filter": {"model": "acme-big", "level": "simple"},
        "text": "2 simple tasks ran on acme-big and cost $40.00.",
        "action": "Run this kind of task on acme-mid: the same work would cost about $20.00.",
    }
    cheap = {"task_columns": columns, "tasks": [row("acme-big", "simple", 1.5)]}
    assert not any(x["id"] == "simple-on-expensive-model" for x in insights.present(value, cheap)["leads"])


def test_five_leads_prioritize_positive_estimated_savings_over_spend():
    value = {
        "_leads": [
            insights.lead(1000, "observation", "text", "action", {}),
            insights.lead(3, "small", "text", "action", {}, 3),
            insights.lead(1, "large", "text", "action", {}, 12),
            *[insights.lead(i, f"other-{i}", "text", "action", {}) for i in range(4)],
        ]
    }
    result = insights.present(value, {"task_columns": [], "tasks": []})["leads"]
    assert [x["id"] for x in result] == ["large", "small", "observation", "other-3", "other-2"]


def test_more_than_five_quantified_savings_fill_every_slot():
    value = {
        "_leads": [
            insights.lead(999, "observation", "text", "action", {}, None),
            insights.lead(998, "zero", "text", "action", {}, 0),
            *[insights.lead(1, str(i), "text", "action", {}, i) for i in range(1, 8)],
        ]
    }
    result = insights.present(value, {"task_columns": [], "tasks": []})["leads"]
    assert [x["id"] for x in result] == ["7", "6", "5", "4", "3"]


def test_cache_write_is_an_observation_not_an_unsupported_reduction(tmp_path):
    state = make_state(tmp_path / "state.db")
    spend(state, "root", "acme-big", cache_write=1_000_000)
    item = leads(calculate(1, tmp_path))["cache-writes"]
    assert item["gain_usd"] is None
    assert (
        item["action"]
        == "Look for sessions restarted often or left idle until their cache expired: each one pays to save its context again."
    )


def test_cold_start_keeps_the_simple_tasks_lead(tmp_path):
    state = make_state(tmp_path / "state.db")
    add_session(
        state,
        "big",
        time.time() - 100,
        source="subagent",
        model="acme-big",
        ended_at=time.time() - 90,
        usage={"model": "acme-big", "input_tokens": 1_000_000},
    )
    spend(state, "old", "acme-small", 86400 * 40, input=1)
    deadline = time.time() + 10
    result = insights.get_cached(7)
    assert result["warming"] is True and result["leads"] == []
    while result["warming"] and time.time() < deadline:
        time.sleep(0.02)
        result = insights.get_cached(7)
    assert result["warming"] is False and result["failure"] is None
    assert "simple-on-expensive-model" in {x["id"] for x in result["leads"]}


def test_insights_stay_warming_while_the_summary_is_calculated(tmp_path, monkeypatch):
    summary.store_summary(7, tmp_path, calculate(7, tmp_path), table="insights")
    monkeypatch.setattr(summary, "get_cached", lambda days, home=None, selected=None: empty_summary(days, tmp_path))
    assert insights.get_cached(7)["warming"] is True


def test_unreadable_database_and_price_table_are_reported(tmp_path, monkeypatch):
    (tmp_path / "state.db").write_text("not a database" * 100)
    spend(make_state(tmp_path / "profiles/builder/state.db"), "a", "acme-big", input=4)
    count_also(tmp_path, "builder")
    monkeypatch.setattr(hm_core, "_PRICES", {})
    monkeypatch.setattr(hm_core, "_pricing_table", lambda: (_ for _ in ()).throw(ImportError("hermes_yaml")))
    result = calculate(7, tmp_path)
    assert result["errors"] == ["Unreadable session database: " + str(tmp_path / "state.db"), summary.PRICING_ERROR]
    assert result["sessions"] == []
    assert result["facts"]["rows"][0][4] == 4 and result["facts"]["rows"][0][8] is None


def test_insights_persist_restart_and_hold(tmp_path, monkeypatch):
    value = empty_insights(7, tmp_path)
    value.update(warming=False, _leads=[insights.lead(10, "a", "text", "action", {})], _cheaper={"big": ("small", 0.5)})
    summary.store_summary(7, tmp_path, value, table="insights")
    broken = dict(value, errors=["failure"])
    summary.store_summary(7, tmp_path, broken, table="insights")
    cached, fresh = summary.stored_summary(7, tmp_path, summary.selected_profiles(tmp_path), table="insights")
    assert fresh and not cached["errors"]
    assert cached["_cheaper"]["big"] == ["small", 0.5]
    summary.store_summary(7, tmp_path, broken, table="insights")
    assert summary.stored_summary(7, tmp_path, summary.selected_profiles(tmp_path), table="insights")[0]["errors"] == [
        "failure"
    ]
    summary.store_summary(7, tmp_path, value, table="insights")
    with summary.cache(tmp_path) as db:
        db.execute("UPDATE insights SET ts=?", (time.time() - summary.STALE_S - 1,))
    monkeypatch.setattr(summary, "refresh", lambda *args: None)
    monkeypatch.setattr(
        summary, "get_cached", lambda days, home=None, selected=None: dict(empty_summary(days, tmp_path), warming=False)
    )
    result = insights.get_cached(7)
    assert result["warming"] and result["leads"][0]["id"] == "a"


def test_desktop_fixtures_follow_the_contract():
    folder = Path(__file__).parent / "fixtures"
    for name in ("insights.sample.json", "cold-insights.sample.json"):
        data = json.loads((folder / name).read_text())
        assert set(data) == KEYS and data["facts"]["columns"] == COLUMNS
