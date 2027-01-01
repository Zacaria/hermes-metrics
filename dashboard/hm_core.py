"""Calculations shared by the summary and the insights: levels, turns, prices, project names."""

import inspect
import logging
import os
import re
import sqlite3
from contextlib import closing
from decimal import Decimal
from pathlib import Path

logger = logging.getLogger(__name__)

BUCKETS = ("input", "output", "cache_read", "cache_write")
LEVELS = ("simple", "medium", "hard")
DEFAULT_THRESHOLDS = {"tools": [15, 60], "minutes": [5, 20], "calls": [20, 80]}


def open_ro(path, **options):
    """A read-only connection; the caller closes it."""
    db = sqlite3.connect(Path(path).resolve().as_uri() + "?mode=ro", uri=True, timeout=5, **options)
    db.row_factory = sqlite3.Row
    return db


def columns(db, table):
    return {row[1] for row in db.execute(f"PRAGMA table_info({table})")}


def clip_title(title, limit=90):
    """Cut a long title at a word, with an ellipsis; None stays None."""
    if not title or len(title) <= limit:
        return title
    return (title[:limit].rsplit(" ", 1)[0] or title[:limit]).rstrip(" ,;:.–—-(") + "…"


def subagent_title(title, message):
    """The sub-agent's own title, else the first sentence of the task it was given."""
    text = re.sub(r"^\s*Subagent:\s*", "", title or "", flags=re.IGNORECASE)
    text = re.sub(r"\s+#\d+\s*$", "", text).strip()
    if not text or re.match(r"^CONTEXT:", text, re.IGNORECASE):
        message = str(message or "")
        match = re.search(r"(?im)^\s*TASK:\s*", message)
        text = message[match.end() :] if match else message
        text = next(
            (
                line.strip()
                for line in text.splitlines()
                if line.strip() and not re.match(r"^\s*CONTEXT:", line, re.IGNORECASE)
            ),
            "",
        )
        text = re.split(r"(?<=[.!?])\s", text, maxsplit=1)[0]
    if len(text) > 60:
        text = text[:61].rsplit(" ", 1)[0] or text[:60]
    return text or "Sub-agent"


def complexity(tools, minutes, calls, thresholds=None):
    thresholds = thresholds or DEFAULT_THRESHOLDS
    values = {"tools": tools or 0, "minutes": minutes or 0, "calls": calls or 0}
    points = sum(int(value >= bound) for key, value in values.items() for bound in thresholds[key])
    return "simple" if points <= 1 else "medium" if points <= 4 else "hard"


def extract_turns(rows):
    """Split (role, timestamp) rows into one turn per user request. Gaps over 10 minutes are not active time."""
    turns = []
    current = None
    for row in rows:
        role, timestamp = row[:2]
        wake = row[2] if len(row) > 2 else False
        compact = row[3] if len(row) > 3 else False
        if role == "user":
            wake = current["wake"] if compact and current else bool(wake)
            current = {
                "started_at": timestamp,
                "ended_at": None,
                "active_s": 0,
                "model_calls": 0,
                "tool_calls": 0,
                "wake": wake,
            }
            turns.append(current)
        elif current is not None and role in ("assistant", "tool"):
            gap = max(0, timestamp - (current["ended_at"] or current["started_at"]))
            current["active_s"] += gap if gap <= 600 else 0
            current["ended_at"] = timestamp
            current["model_calls" if role == "assistant" else "tool_calls"] += 1
    return turns


def link_kanban_session(run, sessions):
    """Only link a uniquely identifiable session; ambiguous runs remain unmeasured."""
    matches = [
        session
        for session in sessions
        if session.get("source") == "kanban"
        and session.get("profile") == run.get("profile")
        and (
            (run.get("cwd") and session.get("cwd") == run.get("cwd"))
            or (run.get("title") and session.get("title") == run.get("title"))
        )
        and run["started_at"] <= session["started_at"] <= (run.get("ended_at") or float("inf"))
    ]
    return matches[0] if len(matches) == 1 else None


# ---------------------------------------------------------------------------
# Prices

_PRICES = {}
# Filled when the Hermes price table cannot be loaded: the payload then says so instead of passing off a missing cost.
PRICING_ERRORS = set()


def _pricing_table():
    raise ImportError("price table not provided")


def _pricing_entry(model, provider, base_url):
    # One lookup per route per process: the Hermes table reads config and models.dev on each call.
    key = (model, provider, base_url)
    if key not in _PRICES:
        # A missing price table leaves the cost unknown; it must not drop the tokens of the whole database.
        try:
            lookup = _pricing_table()
            extra = {"base_url": base_url} if base_url and "base_url" in inspect.signature(lookup).parameters else {}
            _PRICES[key] = lookup(model, provider=provider, **extra)
        except Exception as error:  # noqa: BLE001 - pricing lookup failures must not break metrics
            if not PRICING_ERRORS:
                logger.warning("hermes-metrics: price table unavailable: %r", error)
            PRICING_ERRORS.add(type(error).__name__)
            return None
    return _PRICES[key]


def price_usage(model, provider, usage):
    """{'billing': included|billed|unknown, 'cost_usd': API-equivalent cost or None} of a usage row."""
    model = re.sub(r"\[1m\]$", "", model or "", flags=re.IGNORECASE)
    provider = provider or None
    included = (
        provider == "openai-codex" or "subscription" in (provider or "") or usage.get("cost_status") == "included"
    )
    billing = "included" if included else "billed" if provider else "unknown"
    name = model.lower()
    mapped = "anthropic" if name.startswith("claude") else "openai" if name.startswith("gpt") else None
    # The recorded base URL describes the recorded provider only, not the one a model name maps to.
    entry = _pricing_entry(model, mapped or provider, None if mapped else usage.get("billing_base_url") or None)
    total = Decimal(0) if entry else None
    for bucket in BUCKETS if entry else ():
        count = usage.get(bucket + "_tokens") or 0
        rate = getattr(entry, bucket + "_cost_per_million")
        if count and rate is None:
            total = None
            break
        total += Decimal(count) * (rate or 0) / Decimal(1000000)
    return {"billing": billing, "cost_usd": float(total) if total is not None else None}


# ---------------------------------------------------------------------------
# Kanban boards and project names


def kanban_boards(root):
    """(slug, path) of every board; the native default board lives beside the boards folder."""
    root = Path(root)
    boards = [("default", root / "kanban.db")] if (root / "kanban.db").exists() else []
    for path in sorted((root / "kanban/boards").glob("*/kanban.db")):
        slug = path.parent.name
        if not slug.startswith("_") and not (slug == "default" and boards):
            boards.append((slug, path))
    return boards


def _real(path):
    return os.path.realpath(os.path.expanduser(path))


def _inside(path, folder):
    return path == folder or path.startswith(folder.rstrip(os.sep) + os.sep)


def project_index(root, profiles):
    """Everything project_name() needs, read once per calculation from projects.db and all boards."""
    root = Path(root)
    index = {
        "root": str(root),
        "names": [],
        "by_id": {},
        "folders": [],
        "segments": {},
        "cards": {},
        "worktrees": {},
        "memo": {},
    }
    rows = []
    if (root / "projects.db").exists():
        try:
            with closing(open_ro(root / "projects.db")) as db:
                index["by_id"] = dict(db.execute("SELECT id,name FROM projects WHERE archived=0").fetchall())
                index["names"] = list(index["by_id"].values())
                rows = [
                    tuple(r)
                    for r in db.execute(
                        "SELECT f.path, p.name FROM project_folders f JOIN projects p ON p.id=f.project_id WHERE p.archived=0 "
                        "UNION SELECT primary_path, name FROM projects WHERE archived=0 AND primary_path IS NOT NULL"
                    )
                ]
        except sqlite3.Error as error:
            logger.warning("hermes-metrics: cannot read projects: %r", error)
    home = os.path.realpath(Path.home())
    folders = {}
    parents = set()
    for raw, name in sorted(rows, key=lambda r: (r[0], r[1])):
        stored, real = os.path.normpath(os.path.expanduser(raw)), _real(raw)
        if real == home:
            continue
        folders.setdefault(real, name)
        for path in (stored, real):
            index["segments"].setdefault(os.path.basename(path), name)
            parents.add(os.path.dirname(path))
    index["folders"] = sorted(folders.items(), key=lambda x: -len(x[0]))
    # A symlink beside the project folders is another name of the project it points to.
    for parent in sorted(parents):
        try:
            with os.scandir(parent) as entries:
                for entry in entries:
                    if entry.is_symlink() and (name := folders.get(os.path.realpath(entry.path))):
                        index["segments"].setdefault(entry.name, name)
        except OSError:
            pass
    index["segments"].pop("", None)
    for _, path in kanban_boards(root):
        try:
            with closing(open_ro(path)) as db:
                present = columns(db, "tasks")
                wanted = [c if c in present else "NULL" for c in ("workspace_path", "project_id", "workspace_kind")]
                for workspace, project_id, kind in db.execute(
                    f"SELECT {','.join('t.' + c if c != 'NULL' else c for c in wanted)} FROM tasks t WHERE EXISTS (SELECT 1 FROM task_runs r WHERE r.task_id=t.id AND r.profile IN ({','.join('?' for _ in profiles)}))",
                    tuple(profiles),
                ):
                    if not workspace:
                        continue
                    if project_id in index["by_id"]:
                        index["cards"][_real(workspace)] = index["by_id"][project_id]
                    if kind == "worktree":
                        holder = os.path.dirname(os.path.normpath(os.path.expanduser(workspace)))
                        if os.path.basename(holder) == ".worktrees":
                            holder = os.path.dirname(holder)
                        name = os.path.basename(holder)
                        if name:
                            index["worktrees"].setdefault(_real(workspace), name)
        except sqlite3.Error:
            pass  # the summary reports the unreadable board
    return index


def project_name(path, index):
    """The project of a folder, which may no longer exist on disk."""
    if not path:
        return "No folder"
    if path not in index["memo"]:
        index["memo"][path] = _project_name(os.path.normpath(os.path.expanduser(path)), index)
    return index["memo"][path]


def _project_name(path, index):
    real = os.path.realpath(path)
    if real in index["cards"]:
        return index["cards"][real]
    for folder, name in index["folders"]:
        if _inside(real, folder):
            return name
    for candidate in dict.fromkeys((path, real)):
        for segment in reversed(candidate.split(os.sep)):
            if segment in index["segments"]:
                return index["segments"][segment]
    workspace = real
    while True:
        name = index["worktrees"].get(workspace)
        if name:
            return name
        parent = os.path.dirname(workspace)
        if parent == workspace:
            break
        workspace = parent
    for base, candidate in ((os.path.normpath(index["root"]), path), (os.path.realpath(index["root"]), real)):
        kanban = os.path.join(base, "kanban")
        if _inside(candidate, kanban) and "workspaces" in candidate[len(kanban) :].split(os.sep):
            return "Kanban scratch"
    return os.path.basename(path) or path


def session_project_resolver(sessions, index):
    """sessions: {(db path, session id): row}. Sessions without a folder take their parent's project."""
    cache = {}

    def resolve(key):
        if key not in cache:
            seen = set()
            cursor = key
            name = "No folder"
            while cursor in sessions and cursor not in seen:
                seen.add(cursor)
                session = sessions[cursor]
                if session.get("project_id") in index["by_id"]:
                    name = index["by_id"][session["project_id"]]
                    break
                path = session.get("cwd") or session.get("git_repo_root")
                if path:
                    name = project_name(path, index)
                    break
                cursor = (cursor[0], session.get("parent_session_id"))
            cache[key] = name
        return cache[key]

    return resolve
