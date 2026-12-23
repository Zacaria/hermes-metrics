"""Make `dashboard` importable when pytest is run as a script, without `python -m`."""
import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
# Hermes itself (hermes_constants, hermes_cli): importable already in its own venv, else from a standard install.
sys.path.append(str(Path.home() / '.hermes/hermes-agent'))


@pytest.fixture(autouse=True)
def isolate_kanban_environment(tmp_path, monkeypatch):
    for key in list(os.environ):
        if key.startswith('HERMES_KANBAN_'):
            monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv('HERMES_KANBAN_HOME', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_ROOT', str(tmp_path))
    monkeypatch.setenv('HERMES_METRICS_CACHE_DIR', str(tmp_path / 'cache'))
