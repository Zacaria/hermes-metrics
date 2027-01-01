from dashboard import hm_core
from dashboard.hm_core import (
    complexity,
    extract_turns,
    link_kanban_session,
    price_usage,
    subagent_title,
)


def test_worktree_index_prefers_deepest_and_first_truthy_name(tmp_path):
    index = hm_core.project_index(tmp_path, ["default"])
    index["worktrees"] = {"/nested": "outer", "/nested/deep": "inner", "/nested/deep/empty": ""}
    assert hm_core.project_name("/nested/deep/empty/child", index) == "inner"
    assert hm_core.project_name("/nested/other", index) == "outer"


def test_kanban_link_requires_profile_title_workspace_and_run_window():
    run = {"profile": "builder", "title": "Fix", "cwd": "/repo", "started_at": 100, "ended_at": 200}
    sessions = [
        {"id": "other", "profile": "builder", "source": "kanban", "title": "Fix", "cwd": "/repo", "started_at": 90},
        {"id": "match", "profile": "builder", "source": "kanban", "title": "Fix", "cwd": "/repo", "started_at": 110},
        {"id": "wrong", "profile": "other", "source": "kanban", "title": "Fix", "cwd": "/repo", "started_at": 115},
    ]
    assert link_kanban_session(run, sessions)["id"] == "match"
    sessions.append({**sessions[1], "id": "ambiguous"})
    assert link_kanban_session(run, sessions) is None


def test_turns_split_on_requests_and_ignore_long_gaps():
    turns = extract_turns(
        [
            ("assistant", 90),
            ("user", 100),
            ("assistant", 110),
            ("tool", 120),
            ("user", 130),
            ("assistant", 150),
            ("assistant", 900),
        ]
    )
    assert turns == [
        {"started_at": 100, "ended_at": 120, "active_s": 20, "model_calls": 1, "tool_calls": 1, "wake": False},
        {"started_at": 130, "ended_at": 900, "active_s": 20, "model_calls": 2, "tool_calls": 0, "wake": False},
    ]


def test_complexity_boundaries_and_threshold_overrides():
    assert complexity(14, 4.99, 19) == "simple"
    assert complexity(15, 5, 20) == "medium"
    assert complexity(60, 20, 80) == "hard"
    assert complexity(None, None, None) == "simple"
    assert complexity(15, 5, 20, {"tools": [100, 200], "minutes": [100, 200], "calls": [100, 200]}) == "simple"


def test_subagent_title_extracts_the_task_and_falls_back():
    assert (
        subagent_title("Subagent: CONTEXT: #123", "CONTEXT: made up\nTASK: Build a lantern. Then test.")
        == "Build a lantern."
    )
    assert subagent_title("Subagent: Build a lantern #12", "") == "Build a lantern"
    assert subagent_title(None, None) == "Sub-agent"


def test_subscription_cost_is_recomputed_at_api_rate():
    result = price_usage("claude-opus-5-5[1m]", "claude-subscription-directsdk-experimental", {"input_tokens": 1000000})
    assert result["billing"] == "included"
    assert result["cost_usd"] > 0


def test_provider_mapping_billing_and_base_url(monkeypatch):
    seen = []

    def lookup(model, provider=None, base_url=None):
        seen.append((model, provider, base_url))

    monkeypatch.setattr(hm_core, "_PRICES", {})
    monkeypatch.setattr(hm_core, "_pricing_table", lambda: lookup)
    url = {"billing_base_url": "http://example.test/v1"}
    assert price_usage("claude-x", "somewhere", url) == {"billing": "billed", "cost_usd": None}
    assert price_usage("gpt-x", "openai-codex", url)["billing"] == "included"
    assert price_usage("other-x", "custom", url)["billing"] == "billed"
    assert price_usage("other-y", "", {})["billing"] == "unknown"
    assert price_usage("other-z", "custom", {"cost_status": "included"})["billing"] == "included"
    assert seen[:4] == [
        ("claude-x", "anthropic", None),
        ("gpt-x", "openai", None),
        ("other-x", "custom", "http://example.test/v1"),
        ("other-y", None, None),
    ]


def test_missing_price_table_leaves_cost_unmeasured(monkeypatch):
    import builtins

    real_import = builtins.__import__

    def no_pricing(name, *args, **kwargs):
        if name == "agent.usage_pricing":
            raise ImportError(name)
        return real_import(name, *args, **kwargs)

    monkeypatch.setattr(hm_core, "_PRICES", {})
    monkeypatch.setattr(hm_core, "PRICING_ERRORS", set())
    monkeypatch.setattr(builtins, "__import__", no_pricing)
    assert price_usage("claude-opus-5-5", "anthropic", {"input_tokens": 10})["cost_usd"] is None
    assert hm_core.PRICING_ERRORS == {"ImportError"}
