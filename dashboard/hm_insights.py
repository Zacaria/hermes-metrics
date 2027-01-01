"""Facts, sessions and savings leads (API contract "1"). Usage is assigned to the start of its session."""

import collections
import datetime as dt
import logging
import threading
import time
from pathlib import Path

try:
    from . import hm_core as core
    from . import hm_summary as summary
except ImportError:
    import hm_core as core
    import hm_summary as summary

LOCK = threading.Lock()
WORKING = set()
BUCKETS = summary.BUCKETS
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
logger = logging.getLogger(__name__)


def money(value):
    return f"${value:,.0f}" if abs(value) >= 100 else f"${value:,.2f}"


def money_fr(value):
    digits = 0 if abs(value) >= 100 else 2
    return f"{value:,.{digits}f}".replace(",", "\u202f").replace(".", ",") + " $ US"


def percent(value):
    return f"{round(value * 100)}%"


def plural(count, word):
    return f"{count:,} {word}" + ("" if count == 1 else "s")


def rounded(cost):
    return None if cost is None else round(cost, 4)


def add(total, amount):
    """Sum of two measures; an unmeasured one (None) is left out."""
    return summary.total_cost((total, amount))


def empty(days, home, selected):
    now, tz = time.time(), summary.zone(home)
    return {
        "contract": summary.CONTRACT,
        "profiles": list(selected),
        "timezone": tz.key,
        "period": {"days": days, "start": summary.period_start(days, now, tz), "end": now},
        "generated_at": now,
        "warming": True,
        "failure": None,
        "errors": [],
        "facts": {"columns": COLUMNS[:], "models": [], "projects": [], "rows": []},
        "sessions": [],
        "leads": [],
    }


def read_usage(selected, since, now, errors):
    """({(base, id): session}, [((base, id), usage row)]) of the sessions started since `since`."""
    sessions, usage = {}, []
    for profile, home in selected.items():
        path = home / "state.db"
        if not path.exists():
            continue
        try:
            rows, uses = summary.read_base(path, since, now)
        except Exception:
            logger.exception("hermes-metrics: cannot read %s", path)
            errors.append("Unreadable session database: " + str(path))
            continue
        sessions.update({(str(path), s["id"]): dict(s, profile=profile) for s in rows})
        usage += [((str(path), u["session_id"]), u) for u in uses]
    return sessions, usage


def session_list(sessions, spent, project_of):
    """One row per session with the cost of the sub-agents it started, the most expensive first."""
    groups = {}
    for key in sessions:
        top, seen = key, set()
        # Only sub-agents are folded into their parent: a continued or branched chat is a session of its own.
        while sessions[top].get("source") == "subagent" and top not in seen:
            seen.add(top)
            parent = (top[0], sessions[top].get("parent_session_id"))
            if parent not in sessions:
                break
            top = parent
        members = groups.setdefault(top, [])
        if key != top:
            members.append(key)
    result = []
    for key, members in groups.items():
        session = sessions[key]
        tokens, own = spent.get(key, (None, None))
        below = [spent.get(member, (None, None)) for member in members]
        subagents = summary.total_cost(cost for _, cost in below) if below else 0
        result.append(
            {
                "session_id": session["id"],
                "title": core.clip_title(session.get("title"), 60) or "Untitled session",
                "profile": session["profile"],
                "source": session.get("source"),
                "model": summary.model_name(session["model"]) if session.get("model") else None,
                "project": project_of(key),
                "started_at": session["started_at"],
                "own_cost_usd": rounded(own),
                "subagents_cost_usd": rounded(subagents),
                "subagents": len(members),
                "total_cost_usd": rounded(summary.total_cost([own] + [cost for _, cost in below])),
                "tokens": summary.total_cost([tokens] + [count for count, _ in below]),
            }
        )
    result.sort(key=lambda s: (-(s["total_cost_usd"] or 0), -s["started_at"]))
    return result


def lead(impact, id, text, action, filter, gain=None, fr=None):
    order = {"model": 0, "project": 1, "level": 2, "kind": 3}
    key = ":".join([id] + [str(filter[k]) for k in sorted(filter, key=lambda k: (order.get(k, 4), k))])
    item = {"id": id, "key": key, "text": text, "action": action, "gain_usd": gain, "filter": filter}
    if fr is not None:
        item["fr"] = fr
        if "alternative" in fr:
            item["alternative"] = fr["alternative"]
    return impact, item


def find_leads(days, start, now, models, projects, sessions):
    """(impact in dollars, lead) for the five rules that need no task."""
    found = []
    total = summary.total_cost(m["cost"] for m in models.values())
    if not total:
        return found
    writes = summary.total_cost(m["write"] for m in models.values())
    if writes and writes / total >= 0.2:
        top = max(models, key=lambda name: models[name]["write"] or 0)
        found.append(
            lead(
                writes,
                "cache-writes",
                f"Saving context to the cache cost {money(writes)}, {percent(writes / total)} of the total. {top} spends the most on it.",
                "Look for sessions restarted often or left idle until their cache expired: each one pays to save its context again.",
                {"model": top},
                fr={
                    "text": f"La mise en cache du contexte a coûté {money_fr(writes)}, soit {round(writes / total * 100)} % du total. {top} y consacre le plus.",
                    "action": "Recherchez les sessions souvent redémarrées ou laissées inactives jusqu’à expiration du cache : chacune paie à nouveau pour enregistrer son contexte.",
                },
            )
        )
    for name, m in models.items():
        cost = m["cost"]
        if cost is None:
            continue
        context = m["tokens"]["input"] + m["tokens"]["cache_read"] + m["tokens"]["cache_write"]
        reuse = m["tokens"]["cache_read"] / context if context else None
        if cost / total >= 0.05 and reuse is not None and reuse < 0.9:
            found.append(
                lead(
                    cost * (0.9 - reuse),
                    "cache-reuse",
                    f"{name} re-reads only {percent(reuse)} of its context from the cache; the rest costs more.",
                    "Keep related work in the same session, and avoid long pauses or changes at the start of the prompt.",
                    {"model": name},
                    fr={
                        "text": f"{name} ne relit que {round(reuse * 100)} % de son contexte depuis le cache ; le reste coûte plus cher.",
                        "action": "Gardez les travaux liés dans une même session et évitez les longues pauses ou les modifications au début du prompt.",
                    },
                )
            )
        if days >= 7:
            cut = start + (now - start) * 2 / 3
            priced = [
                (day, tokens, spent) for day, (tokens, spent) in m["daily"].items() if tokens and spent is not None
            ]
            early, late = [d for d in priced if d[0] < cut], [d for d in priced if d[0] >= cut]
            if early and late:
                first = sum(d[2] for d in early) / sum(d[1] for d in early)
                tokens = sum(d[1] for d in late)
                last = sum(d[2] for d in late) / tokens
                if first and last / first >= 1.2:
                    found.append(
                        lead(
                            (last - first) * tokens,
                            "cost-per-million",
                            f"{name} costs {percent(last / first - 1)} more per million tokens over the last third of the period.",
                            "Open its recent tasks, most expensive first, to find which ones raised the price.",
                            {"model": name},
                            fr={
                                "text": f"{name} coûte {round((last / first - 1) * 100)} % de plus par million de tokens sur le dernier tiers de la période.",
                                "action": "Ouvrez ses tâches récentes, des plus coûteuses aux moins coûteuses, pour trouver celles qui ont augmenté le prix.",
                            },
                        )
                    )
    if projects:
        name, cost = max(projects.items(), key=lambda p: p[1] or 0)
        if cost is not None and cost / total >= 0.3:
            found.append(
                lead(
                    cost,
                    "dominant-project",
                    f"{name} takes {percent(cost / total)} of the cost: {money(cost)}.",
                    "Open its most expensive tasks first: this is where a change saves the most.",
                    {"project": name},
                    fr={
                        "text": f"{name} représente {round(cost / total * 100)} % du coût : {money_fr(cost)}.",
                        "action": "Ouvrez d’abord ses tâches les plus coûteuses : c’est là qu’un changement économise le plus.",
                    },
                )
            )
    heavy = [
        s
        for s in sessions
        if s["subagents_cost_usd"] is not None
        and s["own_cost_usd"] is not None
        and s["subagents_cost_usd"] > s["own_cost_usd"]
    ]
    below = sum(s["subagents_cost_usd"] for s in heavy)
    if below / total >= 0.1:
        found.append(
            lead(
                below,
                "subagents",
                f"{plural(len(heavy), 'session')} spent more on sub-agents than on the main agent: {money(below)} in sub-agents.",
                "Check whether these sub-agents needed that model, or were needed at all.",
                {"kind": "subagent"},
                fr={
                    "text": f"{len(heavy):,}".replace(",", "\u202f")
                    + f" session{'s' if len(heavy) != 1 else ''} {'ont' if len(heavy) != 1 else 'a'} dépensé plus en sous-agents qu’en agent principal : {money_fr(below)} en sous-agents.",
                    "action": "Vérifiez si ces sous-agents avaient besoin de ce modèle, ou s’ils étaient nécessaires.",
                },
            )
        )
    return found


def cheaper_models(models, routes):
    """{model: (cheaper model of its family, its cost as a share of the model's cost for the same tokens)}."""
    result = {}
    for name, m in models.items():
        if not m["cost"]:
            continue
        candidates = []
        for other, (provider, base_url) in routes.items():
            if other == name or other.split("-")[0] != name.split("-")[0]:
                continue
            usage = dict({k + "_tokens": m["priced"][k] for k in BUCKETS}, billing_base_url=base_url)
            cost = core.price_usage(other, provider, usage)["cost_usd"]
            if cost is not None and cost <= 0.6 * m["cost"]:
                candidates.append((cost, other))
        if candidates:
            # The most expensive of the cheap enough ones is the smallest step down.
            cost, other = max(candidates)
            result[name] = (other, cost / m["cost"])
    return result


def calculate(days, home, selected):
    """The payload without the lead that needs the tasks of the summary; present() completes it."""
    home = Path(home)
    result = empty(days, home, selected)
    result["warming"] = False
    start, now = result["period"]["start"], result["period"]["end"]
    zone = summary.zone(home)
    first_day = dt.datetime.fromtimestamp(now, zone).date() - dt.timedelta(days=370)
    since = dt.datetime.combine(first_day, dt.time(), zone).timestamp()
    core.PRICING_ERRORS.clear()
    sessions, usage = read_usage(selected, since, now, result["errors"])
    project_of = core.session_project_resolver(sessions, core.project_index(summary.root_of(home), list(selected)))

    model_ids, project_ids, buckets, counted, routes = {}, {}, {}, set(), {}
    models, projects, spent = {}, {}, {}
    for key, u in usage:
        stamp = u["started_at"]
        when = dt.datetime.fromtimestamp(stamp, zone)
        day = int(dt.datetime.combine(when.date(), dt.time(), zone).timestamp())
        model = summary.model_name(u.get("model"))
        provider = u.get("billing_provider") or None
        project = project_of(key)
        counts = [int(u.get(k + "_tokens") or 0) for k in BUCKETS]
        cost = core.price_usage(model, provider, u)["cost_usd"]
        write = None
        if cost is not None:
            write = core.price_usage(model, provider, dict(u, input_tokens=0, output_tokens=0, cache_read_tokens=0))[
                "cost_usd"
            ]
        if model not in routes or (provider and not routes[model][0]):
            routes[model] = (provider, u.get("billing_base_url"))

        ids = (model_ids.setdefault(model, len(model_ids)), project_ids.setdefault(project, len(project_ids)))
        row = buckets.setdefault((day, when.hour, *ids), [day, when.hour, *ids, 0, 0, 0, 0, None, None, 0])
        for column, count in enumerate(counts, 4):
            row[column] += count
        row[8], row[9] = add(row[8], cost), add(row[9], write)
        if key not in counted:
            row[10] += 1
            counted.add(key)

        if stamp < start:
            continue
        m = models.setdefault(
            model,
            {
                "tokens": collections.Counter(),
                "priced": collections.Counter(),
                "cost": None,
                "write": None,
                "daily": {},
            },
        )
        named = dict(zip(BUCKETS, counts))
        m["tokens"].update(named)
        if cost is not None:
            m["priced"].update(named)
        m["cost"], m["write"] = add(m["cost"], cost), add(m["write"], write)
        daily = m["daily"].setdefault(day, [0, None])
        daily[0], daily[1] = daily[0] + sum(counts), add(daily[1], cost)
        projects[project] = add(projects.get(project), cost)
        tokens, known = spent.get(key, (0, None))
        spent[key] = (tokens + sum(counts), add(known, cost))

    rows = sorted(buckets.values(), key=lambda r: tuple(r[:4]))
    for row in rows:
        row[8], row[9] = rounded(row[8]), rounded(row[9])
    result["facts"].update(models=list(model_ids), projects=list(project_ids), rows=rows)
    sessions = session_list({k: s for k, s in sessions.items() if s["started_at"] >= start}, spent, project_of)
    result["_leads"] = find_leads(days, start, now, models, projects, sessions)
    result["sessions"] = [s for s in sessions if s["subagents"] > 0]
    result["_cheaper"] = cheaper_models(models, routes)
    if core.PRICING_ERRORS:
        result["errors"].append(summary.PRICING_ERROR)
    return result


def present(value, tasks):
    """Add the task lead; prioritize quantified savings, then observations by money at stake."""
    result = {k: v for k, v in value.items() if not k.startswith("_")}
    cheaper = value.get("_cheaper", {})
    simple = {}
    for row in tasks["tasks"]:
        task = dict(zip(tasks["task_columns"], row))
        if task["level"] == "simple" and task["model"] in cheaper:
            known = simple.setdefault(task["model"], [0, 0])
            known[0] += 1
            known[1] += task["cost_usd"] or 0
    found = list(value.get("_leads", []))
    for model, (count, cost) in simple.items():
        other, ratio = cheaper[model]
        saving = cost * (1 - ratio)
        if saving >= 1:
            found.append(
                lead(
                    saving,
                    "simple-on-expensive-model",
                    f"{plural(count, 'simple task')} ran on {model} and cost {money(cost)}.",
                    f"Run this kind of task on {other}: the same work would cost about {money(cost - saving)}.",
                    {"model": model, "level": "simple"},
                    round(saving, 2),
                    fr={
                        "text": f"{count:,}".replace(",", "\u202f")
                        + f" tâche{'s' if count != 1 else ''} simple{'s' if count != 1 else ''} {'ont' if count != 1 else 'a'} utilisé {model} pour {money_fr(cost)}.",
                        "action": f"Exécutez ce type de tâche sur {other} : le même travail coûterait environ {money_fr(cost - saving)}.",
                        "alternative": other,
                    },
                )
            )

    def rank(entry):
        impact, item = entry
        gain = item["gain_usd"]
        return (0, -gain) if gain is not None and gain > 0 else (1, -impact)

    result["leads"] = [item for _, item in sorted(found, key=rank)[:5]]
    return result


def get_cached(days, home=None, selected=None):
    """A request passes neither; a caller that already read the selection passes its snapshot."""
    home = Path(home or summary.home_path())
    selected = summary.selected_profiles(home) if selected is None else selected
    key = (str(home), str(summary.cache_path(home)), days, tuple(selected))
    cached, fresh = summary.stored_summary(days, home, selected, table="insights")
    if cached and any("fr" not in item for _, item in cached.get("_leads", [])):
        fresh = False
    if not fresh:
        summary.refresh(
            WORKING,
            LOCK,
            "insights",
            key,
            "metrics-insights",
            lambda: summary.store_summary(days, home, calculate(days, home, selected), table="insights"),
        )
    # This also starts the summary calculation when needed: one lead comes from its tasks.
    tasks = summary.get_cached(days, home, selected)
    value = dict(cached, warming=not fresh or tasks["warming"]) if cached else empty(days, home, selected)
    return summary.response(present(value, tasks), "insights", key, LOCK)
