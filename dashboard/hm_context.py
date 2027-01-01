"""Start-of-conversation context, estimated causes and opt-in alerts."""

import collections
import contextlib
import datetime as dt
import json
import re
import statistics
import threading
import time
from pathlib import Path

try:
    from . import hm_core as core
    from . import hm_fix as fix
    from . import hm_summary as summary
except ImportError:
    import hm_core as core
    import hm_fix as fix
    import hm_summary as summary

estimate = lambda text: (len(text.encode()) + 3) // 4
compression_defaults = {}
# Every scheduled job, one-shot and sub-agent has its own prompt: their median moves with the mix, not with the setup.
COMPARED = ("card", "chat")
SECTIONS_START, SECTIONS_END = "<!-- hermes-plugin-sections:start -->", "<!-- hermes-plugin-sections:end -->"
SECTION_FRAME = re.compile(
    r"(?m)^## Plugin Context: ([a-z0-9][a-z0-9._-]*)\n<!-- hermes-plugin-section-chars:([0-9]{1,9}) -->\n\n"
)
MEMORY_END = re.compile(
    r"\n(?:<!-- hermes-plugin-sections:start -->|Active Hermes profile:|Conversation started:|Timezone: |# Hermes runtime environment|# Project Context\n)"
)
LOCK = threading.Lock()
WORKING = set()


def parse(prompt, tools, first_message_content, first_message_api_content, soul_text):
    prompt = prompt or ""
    parts, spans = [], []

    def add(kind, label, text, path=None, span=None):
        tokens = estimate(text)
        if tokens:
            parts.append({"key": kind + ":" + label, "kind": kind, "label": label, "tokens": tokens, "path": path})
        if span:
            spans.append(span)

    # Hermes frames each plugin's prompt section by its length; the last container is the canonical one.
    head, end = prompt.rfind(SECTIONS_START), -1
    if head >= 0:
        end = prompt.find(SECTIONS_END, head)
    if end >= 0:
        for frame in SECTION_FRAME.finditer(prompt, head, end):
            stop = frame.end() + int(frame.group(2))
            add("plugin", frame.group(1), prompt[frame.start() : stop], span=(frame.start(), stop))
    catalog = re.search(
        r"(?:## Skills\nBefore replying|<available_skills>).*?</available_skills>(?:\s*Only proceed without loading[^\n]*)?(?:\n\((?:Categories marked|A copy of)[^\n]*)*",
        prompt,
        re.DOTALL,
    )
    if catalog:
        add("catalog", "Skills", catalog.group(), span=catalog.span())
    limit = catalog.start() if catalog else len(prompt)
    markers = list(
        re.finditer(
            r'^\[IMPORTANT: The "([^"\n]+)" skill is auto-loaded via config \(skills\.auto_load\)\.',
            prompt[:limit],
            re.MULTILINE,
        )
    )
    for i, marker in enumerate(markers):
        end = markers[i + 1].start() if i + 1 < len(markers) else limit
        if i + 1 == len(markers):
            endings = list(
                re.finditer(r"using the absolute path\.|/scripts/foo\.js`\)\.", prompt[marker.start() : end])
            )
            if endings:
                end = marker.start() + endings[-1].end()
        block = prompt[marker.start() : end]
        directory = re.search(r"\[Skill directory: (.+?)\]", block)
        add(
            "skill",
            marker.group(1),
            block,
            str(Path(directory.group(1)) / "SKILL.md") if directory else None,
            (marker.start(), end),
        )
    section = re.search(r"# Project Context\n\nThe following project context files", prompt)
    if section:
        ending = re.search(
            r"(?m)^(?:## Skills\nBefore replying|═{20,}|<!-- hermes-plugin-sections:start -->|Active Hermes profile:|Conversation started:)",
            prompt[section.end() :],
        )
        stop = section.end() + ending.start() if ending else len(prompt)
        headings = list(
            re.finditer(
                r"(?m)^## ([^\n]*?(?:AGENTS\.md|AGENTS\.override\.md|agents\.md|CLAUDE\.md|claude\.md|HERMES\.md|\.hermes\.md|SOUL\.md|\.cursorrules|\.mdc))[ \t]*$",
                prompt[section.end() : stop],
            )
        )
        for i, heading in enumerate(headings):
            start = section.end() + heading.start()
            end = section.end() + headings[i + 1].start() if i + 1 < len(headings) else stop
            add("file", heading.group(1), prompt[start:end], span=(start, end))
    soul = (soul_text or "").strip()
    if soul:
        at = prompt.find(soul)
        if at >= 0 and not any(a <= at < b for a, b in spans):
            add("file", "SOUL.md", soul, span=(at, at + len(soul)))
    # Hermes writes the built-in memory, then the external provider's block, right after the skill catalog:
    # position finds any provider. Without a catalog, only a memory rule or heading can tell.
    if catalog:
        start = catalog.end()
    else:
        outside = lambda m: not any(a <= m.start() < b for a, b in spans)
        rules = [m for m in re.finditer(r"(?m)^═{20,}", prompt) if outside(m)]
        titles = [m for m in re.finditer(r"(?mi)^#{1,3} [^\n]*\bmemory\b[^\n]*$", prompt) if outside(m)]
        start = rules[0].start() if rules else titles[-1].start() if titles else None
    if start is not None:
        ending = MEMORY_END.search(prompt, start)
        stop = ending.start() if ending else len(prompt)
        if prompt[start:stop].strip():
            add("memory", "Memory", prompt[start:stop], span=(start, stop))
    prompt_tokens = sum(p["tokens"] for p in parts)
    remaining = max(0, estimate(prompt) - prompt_tokens)
    if remaining:
        parts.append(
            {
                "key": "instructions:Instructions",
                "kind": "instructions",
                "label": "Instructions",
                "tokens": remaining,
                "path": None,
            }
        )
    mcp = collections.Counter()
    builtin = 0
    for tool in tools or []:
        if not isinstance(tool, dict):
            continue
        fn = tool.get("function") if isinstance(tool.get("function"), dict) else tool
        name = str(fn.get("name") or "")
        match = re.match(r"mcp__(.+?)__", name) or re.match(r"mcp_([^_]+)", name)
        size = estimate(json.dumps(tool, ensure_ascii=False))
        if match:
            mcp[match.group(1)] += size
        else:
            if name == "tool_search":
                for line in str(fn.get("description") or "").splitlines():
                    server = re.match(
                        r"^(?:- )?mcp__(.+?)__", line
                    )  # one tool per line, or a server's names on one line
                    if server:
                        n = estimate(line)
                        mcp[server.group(1)] += n
                        size -= n
            builtin += max(0, size)
    for server, tokens in mcp.items():
        parts.append({"key": "mcp:" + server, "kind": "mcp", "label": server, "tokens": tokens, "path": None})
    if builtin:
        parts.append({"key": "tools:Tools", "kind": "tools", "label": "Tools", "tokens": builtin, "path": None})
    content, api = first_message_content or "", first_message_api_content or ""
    add("message", "Message", content)
    if len(api) > len(content):
        tokens = max(0, estimate(api) - estimate(content))
        if tokens:
            parts.append(
                {"key": "injected:Injected", "kind": "injected", "label": "Injected", "tokens": tokens, "path": None}
            )
    return parts


def kind(source):
    return {"kanban": "card", "subagent": "subagent", "cron": "scheduled", "oneshot": "oneshot", "tool": "oneshot"}.get(
        source, "chat"
    )


def alert_settings(home):
    values = summary.settings(home)
    pct, count = values.get("context_alert_percent", 10), values.get("context_alert_min_sessions", 5)
    return {
        "enabled": values.get("context_alert") is True,
        "percent": pct if type(pct) is int and pct >= 0 else 10,
        "min_sessions": count if type(count) is int and count > 0 else 5,
    }


def threshold(home):
    try:
        config = summary.read_config(home).get("compression") or {}
    except Exception:  # noqa: BLE001 - report unavailable context instead of failing the dashboard
        config = {}
    values = dict(compression_defaults, **config) if isinstance(config, dict) else dict(compression_defaults)
    value = values.get("threshold")
    return {
        "enabled": bool(values.get("enabled", False)),
        "percent": round(value * 100) if isinstance(value, (int, float)) and not isinstance(value, bool) else None,
        "tokens": values.get("threshold_tokens"),
    }


def empty(days, home, selected, now=None):
    now = time.time() if now is None else now
    tz = summary.zone(home)
    return {
        "contract": "1",
        "profiles": list(selected),
        "generated_at": now,
        "warming": True,
        "failure": None,
        "errors": [],
        "timezone": tz.key,
        "period": {"days": days, "start": summary.period_start(days, now, tz), "end": now},
        "since": None,
        "alert": alert_settings(home),
        "agents": [],
        "compactions": {"cards": [], "conversations": []},
    }


def aggregate(rows):
    if not rows:
        return {"sessions": 0, "average": None, "cached_share": None, "causes": [], "unattributed": 0}
    count = len(rows)
    avg = round(sum(r["size"] for r in rows) / count)
    total = sum(r["size"] for r in rows)
    causes = {}
    for row in sorted(rows, key=lambda x: x["ts"]):
        for part in row["parts"]:
            item = causes.setdefault(part["key"], dict(part, tokens=0, paths=set()))
            item["tokens"] += part["tokens"]
            item["paths"].add(part["path"])
            item["path"] = part["path"]
    for part in causes.values():
        if len(part.pop("paths")) > 1 and part["kind"] == "file" and part["label"] != "SOUL.md":
            part["path"] = None
        part["tokens"] = round(part["tokens"] / count)
    ranked = sorted((p for p in causes.values() if p["tokens"]), key=lambda p: (-p["tokens"], p["key"]))
    return {
        "sessions": count,
        "average": avg,
        "cached_share": sum(r["cached"] for r in rows) / total if total else None,
        "causes": ranked,
        "unattributed": avg - sum(p["tokens"] for p in ranked),
    }


def change(rows, now, alert, source):
    current = [r for r in rows if now - 86400 <= r["ts"] < now]
    previous = [r for r in rows if now - 8 * 86400 <= r["ts"] < now - 86400]
    if min(len(current), len(previous)) < alert["min_sessions"]:
        return None
    cur, prev = (
        round(statistics.median(r["size"] for r in current)),
        round(statistics.median(r["size"] for r in previous)),
    )
    if not prev:
        return None
    old = {p["key"]: p["tokens"] for p in aggregate(previous)["causes"]}
    increased = [(p["tokens"] - old.get(p["key"], 0), p) for p in aggregate(current)["causes"]]
    top = max(increased, key=lambda x: x[0], default=(0, None))
    cause = {"kind": top[1]["kind"], "label": top[1]["label"], "tokens": top[0]} if top[0] > 0 else None
    pct = (cur - prev) / prev * 100
    return {
        "type": source,
        "current": cur,
        "previous": prev,
        "percent": pct,
        "sessions": len(current),
        "previous_sessions": len(previous),
        "rise": pct >= alert["percent"],
        "cause": cause,
    }


def calculate(days, home, selected, now=None):
    home = Path(home)
    result = empty(days, home, selected, now)
    result["warming"] = False
    now, start = result["period"]["end"], result["period"]["start"]
    calls = {}
    for source in selected.values():
        path = source / "plugin-data/hermes-metrics/events.db"
        if not path.exists():
            continue
        try:
            with summary.ro(path) as db:
                names = ",".join("?" for _ in selected)
                since = db.execute(f"SELECT min(ts) FROM calls WHERE profile IN ({names})", tuple(selected)).fetchone()[
                    0
                ]
                if since is not None:
                    result["since"] = min(result["since"], since) if result["since"] is not None else since
                for row in db.execute(
                    f"SELECT *,min(ts) AS first_ts FROM calls WHERE profile IN ({names}) GROUP BY profile,session_id HAVING first_ts>=? AND first_ts<?",
                    (*selected, min(start, now - 8 * 86400), now),
                ):
                    row = dict(row)
                    key = (row["profile"], row["session_id"])
                    if key not in calls or row["ts"] < calls[key]["ts"]:
                        calls[key] = row
        except Exception:  # noqa: BLE001 - report unavailable context instead of failing the dashboard
            result["errors"].append("Unreadable events database: " + str(path))
    groups = collections.defaultdict(list)
    conversations = {}
    with contextlib.closing(summary.cache(home)) as cache:
        for profile, folder in selected.items():
            path = folder / "state.db"
            if not path.exists():
                continue
            try:
                with summary.ro(path) as db:
                    cols = core.columns(db, "sessions")
                    wanted = (
                        "id",
                        "source",
                        "parent_session_id",
                        "end_reason",
                        "started_at",
                        "title",
                        "cwd",
                        "system_prompt",
                        "system_prompt_hash",
                        "tool_names",
                    )
                    fields = ",".join(c if c in cols else "NULL AS " + c for c in wanted)

                    def session(sid, fields=fields):
                        row = db.execute(f"SELECT {fields} FROM sessions WHERE id=?", (sid,)).fetchone()
                        return dict(row) if row else None

                    mc = core.columns(db, "messages")
                    content = "content" if "content" in mc else "''"
                    api = "api_content" if "api_content" in mc else "''"

                    def first(sid, content=content, api=api):
                        row = db.execute(
                            f"SELECT {content},{api} FROM messages WHERE session_id=? AND role='user' ORDER BY timestamp,id LIMIT 1",
                            (sid,),
                        ).fetchone()
                        return tuple(row) if row else ("", "")

                    def prompt(hash_value):
                        if not hash_value or not core.columns(db, "system_prompts"):
                            return None
                        row = db.execute("SELECT prompt FROM system_prompts WHERE hash=?", (hash_value,)).fetchone()
                        return row[0] if row else None

                    try:
                        soul = (folder / "SOUL.md").read_text()
                    except OSError:
                        soul = ""
                    for (name, sid), call in calls.items():
                        if name != profile or not sid:
                            continue
                        size = sum(
                            call.get(k) or 0 for k in ("input_tokens", "cache_read_tokens", "cache_write_tokens")
                        )
                        if not size:
                            continue
                        s = session(sid)
                        if not s:
                            continue
                        parent = session(s["parent_session_id"]) if s["parent_session_id"] else None
                        if parent and parent["end_reason"] == "compression":
                            continue
                        if db.execute(
                            "SELECT 1 FROM messages WHERE session_id=? AND role='assistant' AND timestamp<? LIMIT 1",
                            (sid, call["ts"] - (call.get("duration") or 0) - 5),
                        ).fetchone():
                            continue
                        cached = cache.execute(
                            "SELECT data FROM starts_v3 WHERE path=? AND sid=?", (str(path), sid)
                        ).fetchone()
                        if cached:
                            parts = json.loads(cached[0])
                        else:
                            tool_data = prompt(s["tool_names"])
                            try:
                                tools = json.loads(tool_data).get("tools", []) if tool_data else []
                            except (ValueError, AttributeError, TypeError):
                                tools = []
                            parts = parse(
                                prompt(s["system_prompt_hash"]) or s["system_prompt"] or "", tools, *first(sid), soul
                            )
                            for part in parts:
                                if part["kind"] == "file":
                                    base = folder if part["label"] == "SOUL.md" else s["cwd"]
                                    part["path"] = str(Path(base) / part["label"]) if base else None
                            cache.execute(
                                "INSERT OR REPLACE INTO starts_v3 VALUES (?,?,?)", (str(path), sid, json.dumps(parts))
                            )
                        groups[(profile, kind(s["source"]))].append(
                            {
                                "ts": s["started_at"] if s["started_at"] is not None else call["ts"],
                                "size": size,
                                "cached": call.get("cache_read_tokens") or 0,
                                "parts": parts,
                            }
                        )
                    if core.columns(db, "session_model_usage"):
                        query = "SELECT session_id,sum(api_call_count) AS n FROM session_model_usage WHERE task='compression' AND session_id IN (SELECT id FROM sessions WHERE started_at>=? AND started_at<?) GROUP BY session_id"
                        for row in db.execute(query, (start, now)):
                            s = session(row["session_id"])
                            seen = set()
                            while s and s["parent_session_id"] and s["id"] not in seen:
                                seen.add(s["id"])
                                parent = session(s["parent_session_id"])
                                if not parent or parent["end_reason"] != "compression":
                                    break
                                s = parent
                            if not s:
                                continue
                            key = (profile, s["id"])
                            if key not in conversations:
                                match = (
                                    re.search(r"t_[0-9a-f]+", first(s["id"])[0] or "")
                                    if kind(s["source"]) == "card"
                                    else None
                                )
                                conversations[key] = {
                                    "profile": profile,
                                    "session_id": s["id"],
                                    "title": s["title"],
                                    "type": kind(s["source"]),
                                    "card_id": match.group() if match else None,
                                    "count": 0,
                                }
                            conversations[key]["count"] += row["n"] or 0
            except Exception:  # noqa: BLE001 - report unavailable context instead of failing the dashboard
                result["errors"].append("Unreadable session database: " + str(path))
    conv = sorted((x for x in conversations.values() if x["count"]), key=lambda x: -x["count"])
    cards = {}
    for row in conv:
        if row["card_id"]:
            card = cards.setdefault(
                (row["profile"], row["card_id"]),
                {
                    "profile": row["profile"],
                    "card_id": row["card_id"],
                    "title": row["title"],
                    "count": 0,
                    "sessions": 0,
                },
            )
            card["count"] += row["count"]
            card["sessions"] += 1
    result["compactions"] = {
        "conversations": conv[:50],
        "cards": sorted(cards.values(), key=lambda x: -x["count"])[:50],
    }
    tz = summary.zone(home)
    for profile, folder in selected.items():
        types, all_rows = [], []
        for (name, source), rows in groups.items():
            if name != profile:
                continue
            period = [r for r in rows if start <= r["ts"] < now]
            all_rows.extend(period)
            if not period:
                continue
            stats = aggregate(period)
            days_map = collections.defaultdict(list)
            for row in period:
                days_map[dt.datetime.fromtimestamp(row["ts"], tz).date().isoformat()].append(row)
            daily = []
            for day, entries in sorted(days_map.items(), reverse=True):
                a = aggregate(entries)
                daily.append({k: a[k] for k in ("sessions", "average", "cached_share")} | {"day": day})
            types.append(
                {
                    "type": source,
                    **stats,
                    "change": change(rows, now, result["alert"], source) if source in COMPARED else None,
                    "days": daily,
                }
            )
        count = sum(x["count"] for x in conv if x["profile"] == profile)
        if not all_rows and not count:
            continue
        a = aggregate(all_rows)
        changes = [t["change"] for t in types if t["change"]]
        result["agents"].append(
            {
                "profile": profile,
                "threshold": threshold(folder),
                "sessions": a["sessions"],
                "average": a["average"],
                "cached_share": a["cached_share"],
                "compactions": count,
                "change": max(changes, key=lambda x: x["percent"]) if changes else None,
                "types": sorted(types, key=lambda x: -x["sessions"]),
            }
        )
    result["agents"].sort(key=lambda x: -(x["average"] or 0))
    return result


def get_cached(days, home=None, selected=None):
    home = Path(home or summary.home_path())
    selected = summary.selected_profiles(home) if selected is None else selected
    key = (str(home), str(summary.cache_path(home)), days, tuple(selected))
    cached, fresh = summary.stored_summary(days, home, selected, table="context")
    if not fresh:
        summary.refresh(
            WORKING,
            LOCK,
            "context",
            key,
            "metrics-context",
            lambda: summary.store_summary(days, home, calculate(days, home, selected), table="context"),
        )
    return summary.response(
        dict(cached, warming=not fresh) if cached else empty(days, home, selected), "context", key, LOCK
    )


TYPE_NAMES = {
    "card": "card",
    "chat": "chat",
    "subagent": "sub-agent",
    "scheduled": "scheduled job",
    "oneshot": "one-shot",
}
CAUSE_NAMES = {
    "skill": "skill {}",
    "catalog": "the skill catalog",
    "memory": "memory and user profile",
    "file": "file {}",
    "instructions": "Hermes instructions",
    "tools": "Hermes and plugin tools",
    "mcp": "MCP server {}",
    "plugin": "plugin {}",
    "message": "the first request",
    "injected": "text added to the first request",
}


def cause_name(cause):
    return CAUSE_NAMES[cause["kind"]].format(cause["label"])


def check_alert(home, now=None):
    home = Path(home).resolve()
    if not alert_settings(home)["enabled"]:
        return "Context alert disabled"
    now = time.time() if now is None else now
    result = calculate(8, home, summary.selected_profiles(home), now)
    if result["errors"]:
        return "Context alert unavailable: data could not be read"
    created = 0
    root = summary.root_of(home)
    boards = core.kanban_boards(root)
    if not boards:
        return "Context alert unavailable: no board"
    with fix.LOCK:
        for agent in result["agents"]:
            change_data = agent["change"]
            if not change_data or not change_data["rise"]:
                continue
            profile = agent["profile"]
            blocked = False
            for _, path in boards:
                try:
                    with summary.ro(path) as db:
                        rows = db.execute(
                            "SELECT status,created_at FROM tasks WHERE idempotency_key LIKE ? AND status != 'archived'",
                            ("usage-context:" + profile + ":%",),
                        )
                        if any(row["status"] != "done" or (row["created_at"] or 0) >= now - 7 * 86400 for row in rows):
                            blocked = True
                            break
                except Exception:  # noqa: BLE001 - report unavailable context instead of failing the dashboard
                    return "Context alert unavailable: board could not be read"
            if blocked:
                continue
            pct = round(change_data["percent"])
            cause = change_data["cause"]
            cause_text = (
                f"{cause_name(cause)} (+{cause['tokens']:,} tokens, estimated)"
                if cause
                else "none among the estimated parts"
            )
            row = next(t for t in agent["types"] if t["type"] == change_data["type"])
            body = "\n\n".join(
                [
                    f"**Next action:** Should the extra context of {profile} be cut, kept, or investigated?",
                    f"**Outcome:** A new {TYPE_NAMES[row['type']]} conversation of {profile} now starts at {change_data['current']:,} tokens, {pct}% more than the 7 days before ({change_data['previous']:,}). Biggest increase: {cause_text}.",
                    f"Detail: Usage > Context, profile {profile}. Largest parts today (estimated):",
                    "\n".join(f"- {cause_name(p)}: {p['tokens']:,} tokens" for p in row["causes"][:5]),
                    "**Needs the owner's yes:** any change to skills, MCP servers, memory, files or configuration.",
                    "**When unblocked:** apply the owner's answer, nothing else.",
                ]
            )
            date = dt.datetime.fromtimestamp(now, summary.zone(home)).date().isoformat()
            args = [
                "create",
                f"Starting context of {profile} grew {pct}%: cut it or keep it?",
                "--assignee",
                profile,
                "--body-file",
                "-",
                "--workspace",
                "scratch",
                "--created-by",
                "usage",
                "--initial-status",
                "blocked",
                "--project",
                "hermes-metrics",
                "--idempotency-key",
                f"usage-context:{profile}:{date}",
                "--json",
            ]
            fix.run_kanban(home, args, body)
            created += 1
    return f"Context alert: {created} card(s) created"
