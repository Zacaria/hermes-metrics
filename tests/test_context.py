import sqlite3
import time

from dashboard import hm_context


def test_parser_splits_prompt_and_tools():
    prompt = (
        'Instructions\n[IMPORTANT: The "alpha" skill is auto-loaded via config (skills.auto_load).\n'
        "[Skill directory: /fiction/alpha]\nUse this skill using the absolute path.\n"
        "## Skills\nBefore replying\n<available_skills>\nalpha\n</available_skills>\n"
        "# Fiction Memory\nA memory\nActive Hermes profile: fiction"
    )
    tools = [
        {"function": {"name": "mcp__fiction__search", "description": "search"}},
        {
            "function": {
                "name": "tool_search",
                "description": "- mcp__other__find: Find things\nthird tools (2):\nmcp__third__a, mcp__third__b",
            }
        },
    ]
    parts = hm_context.parse(prompt, tools, "hello", "hello extra", "")
    assert {(p["kind"], p["label"]) for p in parts} >= {
        ("skill", "alpha"),
        ("catalog", "Skills"),
        ("memory", "Memory"),
        ("mcp", "fiction"),
        ("mcp", "other"),
        ("mcp", "third"),
        ("message", "Message"),
        ("injected", "Injected"),
    }
    assert next(p["path"] for p in parts if p["kind"] == "skill") == "/fiction/alpha/SKILL.md"
    project = "# Project Context\n\nThe following project context files apply:\n## sub/AGENTS.md\nRules\n## SOUL.md\nSoul\n## Skills\nBefore replying\n<available_skills></available_skills>"
    found = hm_context.parse(project, [], "", "", "Soul")
    assert {p["label"] for p in found if p["kind"] == "file"} == {"sub/AGENTS.md", "SOUL.md"}


def test_parser_names_no_memory_provider_and_splits_plugin_sections():
    catalog = (
        "## Skills\nBefore replying\n<available_skills>\nalpha\n</available_skills>\n\n"
        "Only proceed without loading a skill if genuinely none are relevant to the task."
    )
    tail = "\n\nActive Hermes profile: fiction"
    body = "Route with care.\n## Memory of the router"
    sections = (
        "<!-- hermes-plugin-sections:start -->\n## Plugin Context: fiction_router\n"
        f"<!-- hermes-plugin-section-chars:{len(body)} -->\n\n{body}\n<!-- hermes-plugin-sections:end -->"
    )

    def found(prompt):
        return {p["kind"] + ":" + p["label"]: p["tokens"] for p in hm_context.parse(prompt, [], "", "", "")}

    # an external provider alone, under a heading that does not even say "memory"
    external = found(f"You help.\n\n{catalog}\n\n# Recall service\nAlways recall before answering.{tail}")
    assert external["memory:Memory"] > 0
    both = found(f"You help.\n\n{catalog}\n\n# Recall service\nAlways recall.\n\n{sections}{tail}")
    assert both["plugin:fiction_router"] > 0 and both["memory:Memory"] < external["memory:Memory"]
    bare = found(f"You help.\n\n{catalog}{tail}")
    assert set(bare) == {"catalog:Skills", "instructions:Instructions"}
    # no skill tools: only the heading can tell, and plugin prose stays with its plugin
    assert "memory:Memory" in found(f"You help.\n\n# Acme Memory\nRecall.{tail}")
    assert set(found(f"You help.\n\n{sections}{tail}")) == {"plugin:fiction_router", "instructions:Instructions"}


def test_context_api_validates_period():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from dashboard.plugin_api import router

    app = FastAPI()
    app.include_router(router)
    with TestClient(app) as client:
        assert client.get("/context?days=5").status_code == 422
        response = client.get("/context?days=7")
        assert response.status_code == 200 and response.json()["contract"] == "1"


def fixtures(root, now):
    with sqlite3.connect(root / "state.db") as db:
        db.executescript("""CREATE TABLE sessions (id TEXT PRIMARY KEY, source TEXT, parent_session_id TEXT, end_reason TEXT, started_at REAL, title TEXT, cwd TEXT, system_prompt TEXT, system_prompt_hash TEXT, tool_names TEXT);
        CREATE TABLE messages (id INTEGER PRIMARY KEY, session_id TEXT, role TEXT, content TEXT, api_content TEXT, timestamp REAL);
        CREATE TABLE system_prompts (hash TEXT, prompt TEXT);
        CREATE TABLE session_model_usage (session_id TEXT, task TEXT, api_call_count INTEGER);""")
        rows = [
            (
                "root",
                "kanban",
                None,
                "compression",
                now - 200,
                "Fiction card",
                "/fiction",
                "Fake instructions",
                None,
                None,
            ),
            ("child", "kanban", "root", None, now - 100, "Fiction card", "/fiction", "Fake instructions", None, None),
            ("mid", "chat", None, None, now - 100, "Middle", "/fiction", "Fake", None, None),
        ]
        db.executemany("INSERT INTO sessions VALUES (?,?,?,?,?,?,?,?,?,?)", rows)
        db.executemany(
            "INSERT INTO messages(session_id,role,content,api_content,timestamp) VALUES (?,?,?,?,?)",
            [
                ("root", "user", "task t_ab12", "task t_ab12", now - 210),
                ("child", "user", "continue", "continue", now - 110),
                ("mid", "user", "hello", "hello", now - 200),
                ("mid", "assistant", "old", "old", now - 150),
            ],
        )
        db.executemany(
            "INSERT INTO session_model_usage VALUES (?,?,?)", [("root", "compression", 2), ("child", "compression", 1)]
        )
    events = root / "plugin-data/hermes-metrics/events.db"
    events.parent.mkdir(parents=True)
    with sqlite3.connect(events) as db:
        db.execute(
            "CREATE TABLE calls (ts REAL, session_id TEXT, profile TEXT, duration REAL, input_tokens INTEGER, cache_read_tokens INTEGER, cache_write_tokens INTEGER)"
        )
        db.executemany(
            "INSERT INTO calls VALUES (?,?,?,?,?,?,?)",
            [
                (now - 190, "root", "default", 1, 100, 20, 5),
                (now - 90, "child", "default", 1, 100, 20, 5),
                (now - 90, "mid", "default", 1, 100, 20, 5),
            ],
        )


def test_calculate_excludes_continuations_and_partial_sessions_and_groups_compactions(tmp_path):
    now = time.time()
    fixtures(tmp_path, now)
    result = hm_context.calculate(7, tmp_path, {"default": tmp_path}, now)
    assert result["errors"] == []
    agent = result["agents"][0]
    assert agent["sessions"] == 1 and agent["average"] == 125 and agent["compactions"] == 3
    row = agent["types"][0]
    assert sum(c["tokens"] for c in row["causes"]) + row["unattributed"] == row["average"]
    assert result["compactions"]["cards"][0]["card_id"] == "t_ab12"
    assert result["compactions"]["cards"][0]["count"] == 3
    assert result["compactions"]["cards"][0]["sessions"] == 1


def test_alert_creates_only_one_real_card(tmp_path, monkeypatch):
    import pytest
    from agent.delegation_context import kanban_path_is_fenced
    from hermes_cli.kanban_db_connect import connect_closing

    if kanban_path_is_fenced(tmp_path):
        pytest.skip("Kanban writes fenced")
    monkeypatch.setenv("HERMES_DISABLE_LAZY_INSTALLS", "1")
    with connect_closing(db_path=tmp_path / "kanban.db", board="default"):
        pass
    now = time.time()
    fixtures(tmp_path, now)
    with (
        sqlite3.connect(tmp_path / "state.db") as db,
        sqlite3.connect(tmp_path / "plugin-data/hermes-metrics/events.db") as events,
    ):
        for i in range(10):
            ts = now - (3600 if i < 5 else 2 * 86400) - i
            sid = f"fiction{i}"
            db.execute(
                "INSERT INTO sessions VALUES (?,?,?,?,?,?,?,?,?,?)",
                (sid, "chat", None, None, ts, "Fiction", "/fiction", "Instructions", None, None),
            )
            db.execute(
                "INSERT INTO messages(session_id,role,content,timestamp) VALUES (?,?,?,?)",
                (sid, "user", "fiction", ts - 5),
            )
            events.execute(
                "INSERT INTO calls VALUES (?,?,?,?,?,?,?)", (ts, sid, "default", 1, 200 if i < 5 else 100, 0, 0)
            )
    assert "disabled" in hm_context.check_alert(tmp_path, now)
    (tmp_path / "config.yaml").write_text("plugins: {entries: {hermes-metrics: {settings: {context_alert: true}}}}")
    assert "1 card" in hm_context.check_alert(tmp_path, now)
    assert "0 card" in hm_context.check_alert(tmp_path, now)
    with sqlite3.connect(tmp_path / "kanban.db") as db:
        rows = db.execute("SELECT status,workspace_kind,idempotency_key FROM tasks").fetchall()
    assert len(rows) == 1 and rows[0][0:2] == ("blocked", "scratch") and rows[0][2].startswith("usage-context:default:")
