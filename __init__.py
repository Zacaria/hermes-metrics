"""Hermes lifecycle integration. The hook records metadata, never prompts."""
from hermes_sdk import Plugin, model

try:
    from .dashboard.hm_events import EventRecorder, root_path
except ImportError:
    from dashboard.hm_events import EventRecorder, root_path

plugin = Plugin()
recorder = None


@plugin.setup
def setup(ctx):
    global recorder
    recorder = EventRecorder(root_path(ctx.services.profile_home))
    ctx.on_cleanup(recorder.close)


@plugin.on(model.request.finished)
def api(ctx, event):
    try:
        recorder.api_call(**{k: getattr(event, k) for k in ('session_id', 'model', 'provider', 'ended_at', 'api_duration', 'finish_reason')},
                          usage=event.usage, profile=ctx.services.profile)
    except Exception:
        pass


@plugin.command('usage-dashboard', 'Open the Usage dashboard')
def command(ctx, args):
    try:
        import yaml
        config = yaml.safe_load((root_path(ctx.services.profile_home) / 'config.yaml').read_text()) or {}
        url = (config.get('webapp') or {}).get('public_url') or 'http://127.0.0.1:9119'
        return str(url).rstrip('/') + '/usage'
    except Exception:
        return 'http://127.0.0.1:9119/usage'
