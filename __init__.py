"""Hermes lifecycle integration. Hooks only enqueue metadata, never prompts."""
import os
from pathlib import Path

try:
    from .dashboard.hm_events import EventRecorder
except ImportError:
    from dashboard.hm_events import EventRecorder


def register(ctx):
    root = Path(os.environ.get('HERMES_METRICS_ROOT') or Path.home() / '.hermes')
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

    def request(**kw):
        try:
            recorder.request(**{k: kw.get(k) for k in ('request_id', 'kind', 'session_id', 'platform')})
        except Exception:
            pass

    def resolve(**kw):
        try:
            recorder.resolve(**{k: kw.get(k) for k in ('request_id', 'outcome')})
        except Exception:
            pass

    def approval(**kw):
        try:
            recorder.approval(**{k: kw.get(k) for k in ('session_id', 'pattern_key', 'description', 'choice')})
        except Exception:
            pass

    def command(_args=''):
        try:
            import yaml
            config = yaml.safe_load((root / 'config.yaml').read_text()) or {}
            url = (config.get('webapp') or {}).get('public_url') or 'http://127.0.0.1:9119'
            return str(url).rstrip('/') + '/consommation'
        except Exception:
            return 'http://127.0.0.1:9119/consommation'

    ctx.register_hook('post_api_request', api)
    ctx.register_hook('on_human_input_request', request)
    ctx.register_hook('on_human_input_resolved', resolve)
    ctx.register_hook('post_approval_response', approval)
    ctx.register_command('usage-dashboard', command, description='Ouvrir l’onglet Consommation')
    if hasattr(ctx, 'on_unload'):
        ctx.on_unload(recorder.close)
