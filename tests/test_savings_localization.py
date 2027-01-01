import pytest

from dashboard import hm_fix
from dashboard import hm_insights as insights


def test_generated_cache_insight_has_french_without_changing_english():
    models = {
        "acme-big": {"cost": 100, "write": 25, "tokens": {"input": 100, "cache_read": 0, "cache_write": 0}, "daily": {}}
    }
    found = {item["id"]: item for _, item in insights.find_leads(1, 0, 1, models, {}, [])}
    assert (
        found["cache-writes"]["text"]
        == "Saving context to the cache cost $25.00, 25% of the total. acme-big spends the most on it."
    )
    assert (
        found["cache-writes"]["fr"]["text"]
        == "La mise en cache du contexte a coûté 25,00 $ US, soit 25 % du total. acme-big y consacre le plus."
    )
    assert found["cache-writes"]["fr"]["action"]


def test_all_generated_findings_have_structured_french():
    models = {
        "model-X": {
            "cost": 100,
            "write": 25,
            "tokens": {"input": 100, "cache_read": 0, "cache_write": 0},
            "daily": {1: (100, 1), 9: (100, 3)},
        }
    }
    sessions = [{"own_cost_usd": 1, "subagents_cost_usd": 20}]
    found = {item["id"]: item for _, item in insights.find_leads(7, 0, 10, models, {"proj-X": 80}, sessions)}
    assert set(found) == {"cache-writes", "cache-reuse", "cost-per-million", "dominant-project", "subagents"}
    for item in found.values():
        assert item["fr"]["text"] != item["text"] and item["fr"]["action"] != item["action"]
    assert "model-X" in found["cache-reuse"]["fr"]["text"]
    assert "proj-X" in found["dominant-project"]["fr"]["text"]
    assert "1 session a dépensé" in found["subagents"]["fr"]["text"]
    tasks = {"task_columns": ["level", "model", "cost_usd"], "tasks": [["simple", "model-X", 40]]}
    lead = insights.present({"_cheaper": {"model-X": ("model-Y", 0.5)}}, tasks)["leads"][0]
    assert lead["alternative"] == "model-Y" and "model-Y" in lead["fr"]["action"]
    assert "1 tâche simple a utilisé model-X" in lead["fr"]["text"]


@pytest.mark.parametrize(
    "lead_id,filters",
    [
        ("simple-on-expensive-model", {"model": "model-X", "level": "simple"}),
        ("cache-writes", {"model": "model-X"}),
        ("cache-reuse", {"model": "model-X"}),
        ("cost-per-million", {"model": "model-X"}),
        ("dominant-project", {"project": "proj-X"}),
        ("subagents", {"kind": "subagent"}),
    ],
)
def test_french_preview_for_each_lead_is_the_submitted_card(tmp_path, monkeypatch, lead_id, filters):
    fr = {"text": "Constat français", "action": "Action française", "alternative": "model-Y"}
    item = insights.lead(10, lead_id, "English finding", "English action", filters, 12.5, fr)[1]
    monkeypatch.setattr(hm_fix, "state", lambda home: {"cards": {}})
    monkeypatch.setattr(hm_fix, "_target", lambda root: (None, "default", [{"slug": "default"}], "builder"))
    monkeypatch.setattr(hm_fix.summary, "selected_profiles", lambda home: {"default": home})
    monkeypatch.setattr(insights, "get_cached", lambda *args: {"leads": [item]})
    tasks = {
        "task_columns": ["model", "level", "project", "kind", "title", "cost_usd", "session_id"],
        "tasks": [["model-X", "simple", "proj-X", "subagent", "Titre DATA", 42.5, "id-123"]],
    }
    monkeypatch.setattr(hm_fix.summary, "get_cached", lambda *args: tasks)
    shown = hm_fix.preview(7, item["key"], tmp_path, "fr")
    assert shown["title"] == hm_fix.TITLES[lead_id].format(**filters)
    assert "English finding" in shown["body"]
    assert "Constat français" in shown["fr"]["body"] and "42,50 $ US" in shown["fr"]["body"]
    assert "Titre DATA" in shown["fr"]["body"] and "id-123" in shown["fr"]["body"]
    captured = {}
    monkeypatch.setattr(
        hm_fix,
        "run_kanban",
        lambda home, args, body: captured.update(args=args, body=body) or {"id": "id", "status": "ready"},
    )
    hm_fix.create(7, item["key"], shown["preview"], "default", tmp_path)
    assert captured["args"][3] == shown["fr"]["title"] and captured["body"] == shown["fr"]["body"]
