"""Hermes lifecycle integration. The hook records metadata, never prompts."""

from hermes_sdk import Plugin, model

try:
    from .dashboard import hm_context
    from .dashboard.hm_events import EventRecorder, home_path
except ImportError:
    from dashboard import hm_context
    from dashboard.hm_events import EventRecorder, home_path

plugin = Plugin()
recorders = {}


@plugin.setup
def setup(ctx):
    home = home_path(ctx.services.profile_home)
    recorder = EventRecorder(home)
    recorders[home] = recorder

    def cleanup():
        if recorders.get(home) is recorder:
            recorders.pop(home)
        recorder.close()

    ctx.on_cleanup(cleanup)


@plugin.on(model.request.finished)
def api(ctx, event):
    try:
        recorders[home_path(ctx.services.profile_home)].api_call(
            **{
                k: getattr(event, k)
                for k in ("session_id", "model", "provider", "ended_at", "api_duration", "finish_reason")
            },
            usage=event.usage,
            profile=ctx.services.profile,
        )
    except Exception:  # noqa: BLE001, S110 - metrics hooks and URL fallback must not interrupt the host
        pass


@plugin.command("usage-dashboard", "Open the Usage dashboard")
def command(ctx, args):
    try:
        config = hm_context.summary.read_config(home_path(ctx.services.profile_home))
        url = (config.get("webapp") or {}).get("public_url") or "http://127.0.0.1:9119"
        return str(url).rstrip("/") + "/usage"
    except Exception:  # noqa: BLE001 - metrics hooks and URL fallback must not interrupt the host
        return "http://127.0.0.1:9119/usage"


if hasattr(plugin, "idle_task"):

    @plugin.idle_task("context-alert", interval_hours=1, min_idle_hours=0)
    def context_alert(services, run):
        return hm_context.check_alert(home_path(services.profile_home))
