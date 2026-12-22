"""Hermes lifecycle integration. The hook records metadata, never prompts."""

try:
    from .dashboard.hm_events import EventRecorder, root_path
except ImportError:
    from dashboard.hm_events import EventRecorder, root_path


def register(ctx):
    root = root_path()
    recorder = EventRecorder(root)

    def api(**kw):
        try:
            response = kw.get('response') or {}
            if not isinstance(response, dict):
                response = {}
            recorder.api_call(**{k: kw.get(k) for k in ('session_id', 'model', 'provider', 'ended_at', 'api_duration', 'finish_reason')},
                              usage=kw.get('usage') or response.get('usage'))
        except Exception:
            pass

    def command(_args=''):
        try:
            import yaml
            config = yaml.safe_load((root / 'config.yaml').read_text()) or {}
            url = (config.get('webapp') or {}).get('public_url') or 'http://127.0.0.1:9119'
            return str(url).rstrip('/') + '/usage'
        except Exception:
            return 'http://127.0.0.1:9119/usage'

    ctx.register_hook('post_api_request', api)
    ctx.register_command('usage-dashboard', command, description='Open the Usage dashboard')
    if hasattr(ctx, 'on_unload'):
        ctx.on_unload(recorder.close)
