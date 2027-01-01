"""Local subscription readings and conservative quota forecasts; no provider requests."""

import argparse
import calendar
import datetime as dt
import json
import math
import os
import re
import sqlite3
import tempfile
import time
from collections import Counter
from contextlib import closing
from pathlib import Path

try:
    from . import hm_core, hm_summary
except ImportError:
    import hm_core
    import hm_summary

PROVIDERS = {
    "claude": ["claude-subscription-directsdk-experimental", "anthropic"],
    "codex": ["openai-codex"],
    "gemini": ["google-ai-ultra"],
}
HISTORY_S = 40 * 86400  # longest window (a month) plus margin; also how long readings are kept


def number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def timestamp(value):
    if number(value):
        return value
    try:
        parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))  # noqa: FURB162 - accepts Z on Python versions before 3.11
        return parsed.timestamp() if parsed.tzinfo else None
    except (ValueError, TypeError, AttributeError, OverflowError):
        return None


def reading(home, errors):
    path = hm_summary.settings(home).get("quota_file")
    if not isinstance(path, str) or not path.strip():
        return False, None
    try:
        data = json.loads(Path(path).expanduser().read_text())
        if (
            not isinstance(data, dict)
            or not number(data.get("collected_at"))
            or not isinstance(data.get("providers"), list)
        ):
            raise ValueError("invalid reading")
        return True, data
    except (OSError, ValueError, TypeError) as error:
        errors.append("Quota reading unavailable: " + str(error))
        return True, None


def window_info(window):
    label = str(window.get("label") or "")
    name = label.strip().lower()
    reset = timestamp(window.get("resets_at"))
    scope = None
    length = window.get("window_s")
    if not number(length) or length <= 0:
        length = None
        if re.fullmatch(r"5\s*h(?:ours?)?|session", name):
            length = 18000
        elif re.fullmatch(r"week|weekly|current week|semaine", name):
            length = 604800
        elif re.fullmatch(r"month|monthly allowance|monthly|mois", name) and reset is not None:
            end = dt.datetime.fromtimestamp(reset, dt.timezone.utc)  # noqa: UP017 - retain compatibility with Python before 3.11
            month = end.month - 1 or 12
            year = end.year - (end.month == 1)
            start = end.replace(year=year, month=month, day=min(end.day, calendar.monthrange(year, month)[1]))
            length = reset - start.timestamp()
    match = re.fullmatch(r"(?:week|semaine)\s+(.+)|(.+)\s+week", name)
    if match and name != "current week":
        scope = match.group(1) or match.group(2)
        length = length or 604800
    return label, scope, reset, length


def sample(home, data, now, errors):
    if not data:
        return
    rows = []
    dates = data.get("_provider_collected_at") or {}
    if not isinstance(dates, dict):
        dates = {}
    for provider in data["providers"]:
        if not isinstance(provider, dict) or provider.get("status") != "ok" or not isinstance(provider.get("id"), str):
            continue
        at = dates.get(provider["id"], data["collected_at"])
        if not number(at) or not 0 <= now - at <= 900:
            continue
        for window in provider.get("windows", []) if isinstance(provider.get("windows"), list) else []:
            if not isinstance(window, dict):
                continue
            label, _, reset, _ = window_info(window)
            used = window.get("used_percent")
            if label and reset is not None and reset > now and number(used) and used >= 0:
                rows.append((at, provider["id"], label, used, reset))
    if not rows:
        return
    path = Path(home) / "plugin-data/hermes-metrics/events.db"
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(path, timeout=5)) as db, db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS quota_samples (ts REAL, subscription TEXT, window TEXT, used REAL, resets_at REAL, PRIMARY KEY(ts,subscription,window))"
            )
            db.executemany("INSERT OR IGNORE INTO quota_samples VALUES (?,?,?,?,?)", rows)
            db.execute("DELETE FROM quota_samples WHERE ts<?", (now - HISTORY_S,))
    except (OSError, sqlite3.Error) as error:
        errors.append("Quota samples unavailable: " + str(error))


def sample_readings(home):
    errors = []
    _, data = reading(home, errors)
    sample(home, data, time.time(), errors)
    return errors


def load_history(selected, now, errors):
    samples, calls = [], []
    since = now - HISTORY_S
    for home in selected.values():
        path = home / "plugin-data/hermes-metrics/events.db"
        if not path.exists():
            continue
        try:
            with hm_summary.ro(path) as db:
                if hm_core.columns(db, "quota_samples"):
                    samples.extend(
                        tuple(r) for r in db.execute("SELECT ts,subscription,window,used,resets_at FROM quota_samples")
                    )
                if hm_core.columns(db, "calls"):
                    placeholders = ",".join("?" for _ in selected)
                    calls.extend(
                        dict(r)
                        for r in db.execute(
                            f"SELECT ts,profile,provider,model,input_tokens,output_tokens,cache_write_tokens FROM calls WHERE ts>=? AND profile IN ({placeholders})",
                            (since, *selected),
                        )
                    )
        except sqlite3.Error as error:
            errors.append("Recorded quota history unavailable: " + str(error))
    return samples, calls


def card_history(home, selected, now, errors):
    cards, sessions = [], []
    for _, path in hm_core.kanban_boards(hm_summary.root_of(home)):
        try:
            with hm_summary.ro(path) as db:
                cols = hm_core.columns(db, "tasks")
                pin = "provider_override" if "provider_override" in cols else "NULL"
                cards.extend(
                    tuple(r) for r in db.execute(f"SELECT status,{pin} FROM tasks WHERE status IN ('running','ready')")
                )
        except sqlite3.Error as error:
            errors.append("Kanban unavailable: " + str(error))
    for selected_home in selected.values():
        path = selected_home / "state.db"
        if not path.exists():
            continue
        try:
            with hm_summary.ro(path) as db:
                rows = db.execute(
                    "SELECT s.id,u.billing_provider,u.model,u.input_tokens,u.output_tokens,u.cache_write_tokens FROM sessions s LEFT JOIN session_model_usage u ON u.session_id=s.id WHERE s.source='kanban' AND s.started_at>=? AND s.started_at<?",
                    (now - 7 * 86400, now),
                )
                grouped = {}
                for r in rows:
                    grouped.setdefault(r[0], []).append(tuple(r[1:]))
                sessions.extend(grouped.values())
        except sqlite3.Error as error:
            errors.append("Kanban usage unavailable: " + str(error))
    return cards, sessions


def weight(row):
    return sum(row.get(k + "_tokens") or 0 for k in ("input", "output", "cache_write"))


def hour_weights(start, end, zone, history):
    total = 0
    while start < end:
        step = min(3600 - start % 3600, end - start)
        local = dt.datetime.fromtimestamp(start, zone)
        total += history[local.weekday() * 24 + local.hour] * step / 3600
        start += step
    return total


def reserves(home, errors):
    path = Path(home) / "plugin-data/hermes-metrics/reserves.json"
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text())
        if not isinstance(data, dict):
            raise ValueError("invalid reserves")  # noqa: TRY004 - handled as invalid data with JSON decoding errors
        return {k: v for k, v in data.items() if type(v) is int and 0 <= v <= 100}
    except (OSError, ValueError) as error:
        errors.append("Reserves unavailable: " + str(error))
        return {}


class ReserveFileError(ValueError):
    """The saved reserves could not be read before an update."""


def set_reserve(home, ident, percent):
    if type(percent) is not int or not 0 <= percent <= 100:
        raise ValueError("invalid percent")
    errors = []
    _, data = reading(home, errors)
    if (
        ident not in PROVIDERS
        or not data
        or not any(isinstance(p, dict) and p.get("id") == ident for p in data["providers"])
    ):
        raise KeyError(ident)
    values = reserves(home, errors)
    if errors:
        raise ReserveFileError(errors[0])
    values[ident] = percent
    path = Path(home) / "plugin-data/hermes-metrics/reserves.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(dir=path.parent, prefix=".reserves-")
    try:
        with os.fdopen(fd, "w") as f:
            json.dump(values, f)
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)
    return calculate(home)


def _calculate(home):
    home = Path(home)
    now = time.time()
    errors = []
    configured, data = reading(home, errors)
    collected = data["collected_at"] if data else None
    fresh = collected is not None and 0 <= now - collected <= 900
    result = {
        "contract": "1",
        "generated_at": now,
        "collected_at": collected,
        "valid_until": collected + 900 if collected is not None else None,
        "configured": configured,
        "fresh": fresh,
        "errors": errors,
        "subscriptions": [],
    }
    if not data:
        return result
    sample(home, data, now, errors)
    selected = hm_summary.selected_profiles(home)
    samples, calls = load_history(selected, now, errors)
    cards, sessions = card_history(home, selected, now, errors)
    saved = reserves(home, errors)
    tz = hm_summary.zone(home)
    dates = data.get("_provider_collected_at") if isinstance(data.get("_provider_collected_at"), dict) else {}
    for p in data["providers"]:
        if not isinstance(p, dict) or not isinstance(p.get("id"), str):
            errors.append("Invalid subscription reading")
            continue
        ident = p["id"]
        providers = PROVIDERS.get(ident, [])
        view = not providers
        at = dates.get(ident, collected)
        status = p.get("status") if p.get("status") in ("ok", "login", "unavailable") else "unavailable"
        if not number(at) or not 0 <= now - at <= 900:
            status = "stale"
        sub = {
            "id": ident,
            "name": p.get("name") or ident,
            "hermes_providers": providers,
            "status": status,
            "state": "unknown",
            "mobilisable": False,
            "limiting_window": None,
            "reserve_percent": saved.get(ident, 10),
            "windows": [],
            "credits": status == "ok" and p.get("credits") is True,
        }
        for raw in p.get("windows", []) if isinstance(p.get("windows"), list) else []:
            if not isinstance(raw, dict):
                errors.append("Invalid quota window")
                continue
            label, scope, reset, length = window_info(raw)
            used = raw.get("used_percent")
            if status != "ok" or reset is None or reset <= now or not number(used) or used < 0:
                used = None
            estimates = dict.fromkeys(("linear", "recent", "habit", "committed"))
            uncertainty = []
            if used is not None and length and reset:
                start = reset - length
                elapsed = max(0, at - start)
                remaining = max(0, reset - at)
                if elapsed >= 0.05 * length:
                    estimates["linear"] = used * length / elapsed
                else:
                    uncertainty.append("early_window")
                lookback = min(length, max(3600, length / 7))
                baseline = sorted(
                    (
                        s
                        for s in samples
                        if s[1] == ident
                        and s[2] == label
                        and abs(s[4] - reset) < 600
                        and at - lookback <= s[0] <= at - lookback / 4
                    ),
                    key=lambda s: s[0],
                )
                if baseline and at > baseline[0][0]:
                    estimates["recent"] = used + max(0, (used - baseline[0][3]) / (at - baseline[0][0])) * remaining
                else:
                    uncertainty.append("no_recent_readings")
                relevant = [
                    c
                    for c in calls
                    if c["provider"] in providers and (not scope or scope in (c["model"] or "").lower())
                ]
                older = [c for c in relevant if at - 28 * 86400 <= c["ts"] <= at]
                history = Counter()
                for c in older:
                    local = dt.datetime.fromtimestamp(c["ts"], tz)
                    history[local.weekday() * 24 + local.hour] += weight(c)
                total_weight = hour_weights(start, reset, tz, history)
                elapsed_weight = hour_weights(start, min(at, reset), tz, history)
                if (
                    older
                    and min(c["ts"] for c in older) <= at - 7 * 86400
                    and elapsed >= 0.05 * length
                    and total_weight > 0
                    and elapsed_weight >= 0.05 * total_weight
                ):
                    estimates["habit"] = used * (1 + hour_weights(max(start, at), reset, tz, history) / elapsed_weight)
                else:
                    uncertainty.append("no_habit_history")
                tokens = sum(weight(c) for c in relevant if start <= c["ts"] <= at)
                covered = relevant and min(c["ts"] for c in relevant) <= start
                if covered and tokens > 0 and used > 0:
                    all_count = len(sessions)
                    matching = []
                    for rows in sessions:
                        matching.append(
                            sum(
                                (r[2] or 0) + (r[3] or 0) + (r[4] or 0)
                                for r in rows
                                if r[0] in providers and (not scope or scope in (r[1] or "").lower())
                            )
                        )
                    matching_count = sum(
                        1
                        for rows in sessions
                        if any(r[0] in providers and (not scope or scope in (r[1] or "").lower()) for r in rows)
                    )
                    total = sum(matching)
                    unpinned = sum(1 for state, pin in cards if (length >= 86400 or state == "running") and not pin)
                    pinned = sum(
                        1 for state, pin in cards if (length >= 86400 or state == "running") and pin in providers
                    )
                    estimates["committed"] = used + used / tokens * (
                        (total / all_count * unpinned if all_count else 0)
                        + (total / matching_count * pinned if matching_count else 0)
                    )
                else:
                    uncertainty.append("no_call_history")
            eligible = [k for k in ("linear", "recent", "habit") if estimates[k] is not None]
            basis = max((k for k, v in estimates.items() if v is not None), key=estimates.get) if eligible else None
            forecast = estimates[basis] if basis else None
            margin = 100 - sub["reserve_percent"] - forecast if forecast is not None else None
            state = (
                "view_only"
                if view
                else "unknown"
                if used is None
                else "exhausted"
                if used >= 100
                else "unknown"
                if margin is None
                else "at_risk"
                if margin <= 0
                else "ok"
            )
            sub["windows"].append(
                {
                    "label": label,
                    "scope": scope,
                    "resets_at": reset,
                    "length_s": length,
                    "used_percent": used,
                    "estimates": estimates,
                    "forecast_percent": forecast,
                    "basis": basis,
                    "margin_percent": margin,
                    "state": state,
                    "uncertainty": uncertainty,
                }
            )
        unscoped = [w for w in sub["windows"] if w["scope"] is None]
        if view:
            sub["state"] = "view_only"
        elif unscoped:
            worst = max(unscoped, key=lambda w: {"ok": 0, "unknown": 1, "at_risk": 2, "exhausted": 3}[w["state"]])
            sub["state"] = worst["state"]
            sub["limiting_window"] = worst["label"] if worst["state"] != "ok" else None
        sub["mobilisable"] = sub["state"] == "ok"
        result["subscriptions"].append(sub)
    return result


def calculate(home):
    try:
        return _calculate(home)
    except (OSError, sqlite3.Error, ValueError, TypeError, OverflowError) as error:
        return {
            "contract": "1",
            "generated_at": time.time(),
            "collected_at": None,
            "valid_until": None,
            "configured": bool(hm_summary.settings(home).get("quota_file")),
            "fresh": False,
            "errors": ["Quota calculation unavailable: " + str(error)],
            "subscriptions": [],
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--home", default=os.getenv("HERMES_HOME") or str(Path.home() / ".hermes"))
    print(json.dumps(calculate(Path(parser.parse_args().home).expanduser())))
