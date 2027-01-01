"""Make `dashboard` importable when pytest is run as a script, without `python -m`."""

import importlib.util
import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
# Hermes itself (hermes_constants, hermes_cli): importable already in its own venv, else from a standard install.
if importlib.util.find_spec("hermes_sdk") is None:
    sys.path.append(str(Path.home() / ".hermes/hermes-agent"))

from dashboard import hm_context, hm_core, hm_events, hm_fix
from dashboard.plugin_api import wire

wire(hm_events, hm_core, hm_fix, hm_context)


@pytest.fixture(autouse=True)
def isolate_kanban_environment(tmp_path, monkeypatch):
    for key in list(os.environ):
        if key.startswith("HERMES_KANBAN_"):
            monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("HERMES_KANBAN_HOME", str(tmp_path))
    monkeypatch.setenv("HERMES_METRICS_HOME", str(tmp_path))
    monkeypatch.setenv("HERMES_METRICS_CACHE_DIR", str(tmp_path / "cache"))
