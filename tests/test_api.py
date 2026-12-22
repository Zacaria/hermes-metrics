from pathlib import Path
import json
import importlib


def test_remount_reloads_local_aggregation(tmp_path, monkeypatch):
    import importlib.util
    import sys
    from pathlib import Path

    source = Path(__file__).parents[1] / 'dashboard' / 'plugin_api.py'
    (tmp_path / 'plugin_api.py').write_text(source.read_text())
    summary = tmp_path / 'hm_summary.py'
    summary.write_text("def get_cached(days): return {'revision': 'first'}\n")
    activity = tmp_path / 'hm_activity.py'
    activity.write_text("def get_cached(days): return {'revision': 'first'}\n")
    (tmp_path / 'hm_insights.py').write_text("def get_cached(days): return {}\n")
    (tmp_path / 'hm_routing.py').write_text("def get_cached(days, project=None): return {}\n")
    monkeypatch.syspath_prepend(str(tmp_path))

    def mount():
        spec = importlib.util.spec_from_file_location('hermes_dashboard_plugin_hermes-metrics_test', tmp_path / 'plugin_api.py')
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    previous = {name: sys.modules.pop(name, None) for name in ('hm_summary', 'hm_activity')}
    try:
        mounted = mount()
        assert mounted.get_summary(7)['revision'] == 'first'
        assert mounted.activity.get_cached(7)['revision'] == 'first'
        summary.write_text("def get_cached(days): return {'revision': 'second version'}\n")
        activity.write_text("def get_cached(days): return {'revision': 'second version'}\n")
        mounted = mount()
        assert mounted.get_summary(7)['revision'] == 'second version'
        assert mounted.activity.get_cached(7)['revision'] == 'second version'
    finally:
        for name, module in previous.items():
            sys.modules.pop(name, None)
            if module is not None:
                sys.modules[name] = module


def test_summary_contract_and_missing_data(tmp_path, monkeypatch):
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    api = importlib.import_module('dashboard.plugin_api')
    result = api.get_summary(days=7)
    assert set(result) == {'contract', 'generated_at', 'warming', 'failure', 'period', 'thresholds', 'overview', 'series', 'models', 'levels', 'levels_total', 'projects', 'units', 'waiting', 'errors'}
    assert result['contract'] == '0.7.0'
    assert result['overview']['sans_toi']['pct'] is None
    assert result['waiting']['median_response_s'] is None
    assert result['warming'] is True


def test_http_validation_and_health(tmp_path, monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
    from dashboard.plugin_api import router
    app = FastAPI()
    app.include_router(router, prefix='/api/plugins/hermes-metrics')
    with TestClient(app) as client:
        assert client.get('/api/plugins/hermes-metrics/health').json() == {'ok': True, 'version': json.loads((Path(__file__).resolve().parents[1] / 'dashboard/manifest.json').read_text())['version']}
        assert client.get('/api/plugins/hermes-metrics/summary?days=2').status_code == 422
        assert client.get('/api/plugins/hermes-metrics/summary?days=7').status_code == 200
        assert client.get('/api/plugins/hermes-metrics/routing?days=2').status_code == 422
        assert client.get('/api/plugins/hermes-metrics/routing?days=7&project=fiction-boreale').status_code == 200


def test_registration_hooks_record_metadata(tmp_path, monkeypatch):
    import importlib.util
    import sqlite3
    import time
    from pathlib import Path
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    spec = importlib.util.spec_from_file_location('metrics_plugin_test', Path(__file__).parents[1] / '__init__.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    class Context:
        def __init__(self): self.hooks = {}; self.unload = None
        def register_hook(self, name, fn): self.hooks[name] = fn
        def register_command(self, name, fn, description): self.command = fn
        def on_unload(self, fn): self.unload = fn
    ctx = Context(); module.register(ctx)
    ctx.hooks['post_api_request'](usage={'input_tokens': 2}, session_id='s', model='claude-opus-5-5', provider='anthropic')
    ctx.hooks['post_api_request'](usage=object())
    ctx.hooks['on_human_input_request'](request_id='x', kind='clarify', session_id='s', platform='desktop', prompt='secret')
    ctx.hooks['on_human_input_resolved'](request_id='x', outcome='answered')
    ctx.unload()
    with sqlite3.connect(tmp_path/'plugin-data/hermes-metrics/events.db') as db:
        assert db.execute('select input_tokens from calls').fetchone()[0] == 2
        assert db.execute('select platform,outcome from waits').fetchone() == ('desktop','answered')
    assert ctx.command('') == 'http://127.0.0.1:9119/consommation'


def test_kpi_script_ships_with_the_plugin():
    from dashboard import hm_summary
    # Pilotage 3.17.1 removed its copy: Consommation must call the one in its own package.
    assert hm_summary.KPI_SCRIPT.is_file()
    assert 'plugins/pilotage/scripts' not in hm_summary.KPI_SCRIPT.as_posix()
