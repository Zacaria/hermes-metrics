import time

import pytest
from test_summary import (  # noqa: F401 (isolated is a fixture)
    add_session,
    count_also,
    insert,
    isolated,
    make_board,
    make_state,
    run_sql,
    tasks,
)

from dashboard import hm_core
from dashboard import hm_summary as summary


def calculate(days, home):
    return summary.calculate(days, home, summary.selected_profiles(home))


def make_projects(root, *projects, folders=()):
    """projects: (id, name, primary_path, archived)."""
    run_sql(
        root / "projects.db",
        "CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT, primary_path TEXT, archived INTEGER)",
        "CREATE TABLE project_folders (project_id TEXT, path TEXT)",
    )
    for pid, name, path, archived in projects:
        insert(root / "projects.db", "projects", id=pid, name=name, primary_path=path and str(path), archived=archived)
    for pid, path in folders:
        insert(root / "projects.db", "project_folders", project_id=pid, path=str(path))


@pytest.fixture
def world(tmp_path, monkeypatch):
    """A home with project folders, a symlink alias, cards and worktrees that are not on disk."""
    home = tmp_path / "home"
    root = home / ".hermes"
    code = home / "code"
    for folder in (root, code / "atelier", code / "atelier/deep/garden", code / "old"):
        folder.mkdir(parents=True, exist_ok=True)
    (code / "nickname").symlink_to(code / "atelier")
    monkeypatch.setattr("pathlib.Path.home", lambda: home)
    make_projects(
        root,
        ("a", "Atelier", code / "atelier", 0),
        ("g", "Garden", None, 0),
        ("h", "Home", home, 0),
        ("o", "Old", code / "old", 1),
        folders=[("g", code / "atelier/deep/garden")],
    )
    board = make_board(root / "kanban.db")
    for tid, path, kind, project in [
        ("1", "/elsewhere/card-folder", "dir", "g"),
        ("2", "/srv/trees/widget/fix-7", "worktree", None),
        ("3", "/srv/repo/gizmo/.worktrees/t_1", "worktree", None),
    ]:
        insert(board, "tasks", id=tid, title=tid, workspace_path=path, workspace_kind=kind, project_id=project)
    # A card names a folder's project only once a counted profile has run it.
    run_sql(board, "INSERT INTO task_runs(task_id,profile,started_at,ended_at) SELECT id,'default',0,0 FROM tasks")
    return root, code


def test_folder_rules(world):
    root, code = world
    index = hm_core.project_index(root, ["default"])
    name = lambda path: hm_core.project_name(str(path), index)
    # 2: the card's own folder carries the card's project
    assert name("/elsewhere/card-folder") == "Garden"
    # 3: longest project folder first; home and archived projects are ignored
    assert name(code / "atelier/src") == "Atelier"
    assert name(code / "atelier/deep/garden/bed") == "Garden"
    assert name(code / "old/x") == "x"
    assert name(root.parent / "notes") == "notes"
    # 4: a path segment naming a project folder, or a symlink to it, even when the folder is gone
    assert name("/gone/workspaces/atelier/some-card") == "Atelier"
    assert name("/gone/workspaces/nickname/some-card") == "Atelier"
    assert name("/gone/atelier/garden/x") == "Garden"
    # 5: a card's worktree is named after the folder holding it
    assert name("/srv/trees/widget/fix-7") == "widget"
    assert name("/srv/trees/widget/fix-7/src") == "widget"
    assert name("/srv/repo/gizmo/.worktrees/t_1") == "gizmo"
    # 6 and 7
    assert name(root / "kanban/boards/x/workspaces/t_9") == "Kanban scratch"
    assert name(root / "kanban/workspaces/t_9") == "Kanban scratch"
    assert name("/nowhere/special") == "special"
    assert hm_core.project_name(None, index) == "No folder"


def test_session_project_id_and_parent_chain(world):
    root, code = world
    sessions = {
        ("db", sid): row
        for sid, row in {
            "by_id": {"project_id": "g", "cwd": str(code / "atelier")},
            "unknown_id": {"project_id": "zzz", "cwd": str(code / "atelier")},
            "child": {"parent_session_id": "by_id"},
            "repo": {"git_repo_root": str(code / "atelier")},
            "orphan": {"parent_session_id": "missing"},
            "loop": {"parent_session_id": "loop"},
        }.items()
    }
    resolve = hm_core.session_project_resolver(sessions, hm_core.project_index(root, ["default"]))
    assert [resolve(("db", s)) for s in ("by_id", "unknown_id", "child", "repo", "orphan", "loop")] == [
        "Garden",
        "Atelier",
        "Garden",
        "Atelier",
        "No folder",
        "No folder",
    ]


def test_missing_or_unreadable_projects_db(tmp_path):
    assert hm_core.project_name("/a/thing", hm_core.project_index(tmp_path, ["default"])) == "thing"
    (tmp_path / "projects.db").write_text("garbage" * 100)
    assert hm_core.project_index(tmp_path, ["default"])["names"] == []


def test_projects_of_the_payload(world):
    root, code = world
    now = time.time()
    state = make_state(root / "state.db")
    add_session(state, "parent", now - 100, source="cron", cwd=str(code / "atelier"))
    add_session(
        state, "child", now - 80, source="subagent", parent_session_id="parent", usage={"input_tokens": 2_000_000}
    )
    add_session(
        state,
        "loose",
        now - 70,
        usage={"input_tokens": 1_000_000},
        messages=[("user", now - 69), ("assistant", now - 68)],
    )
    board = root / "kanban.db"
    insert(board, "tasks", id="c", title="Card", workspace_path="/gone/scratch", project_id="g")
    insert(
        board,
        "task_runs",
        task_id="c",
        profile="builder",
        status="done",
        outcome="completed",
        started_at=now - 50,
        ended_at=now - 10,
    )
    (root / "profiles/builder").mkdir(parents=True)
    count_also(root, "builder")
    result = calculate(7, root)
    projects = {p["name"]: p for p in result["projects"]}
    assert list(projects) == ["Atelier", "No folder", "Garden", "Home"]
    assert projects["Atelier"] == {
        "name": "Atelier",
        "hermes_project": True,
        "cost_usd": 2.0,
        "tokens": 2_000_000,
        "tasks": 1,
        "levels": {"simple": 1, "medium": 0, "hard": 0},
    }
    assert projects["No folder"]["hermes_project"] is False and projects["No folder"]["cost_usd"] == 1.0
    assert projects["Garden"]["tasks"] == 1 and projects["Garden"]["cost_usd"] == 0
    assert result["overview"]["cost_usd"] == sum(p["cost_usd"] for p in projects.values())
    assert {t["project"] for t in tasks(result)} == {"Atelier", "No folder", "Garden"}
