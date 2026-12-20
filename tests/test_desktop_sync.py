import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def test_desktop_bundle_is_in_sync():
    result = subprocess.run([sys.executable, str(ROOT / 'scripts/build_desktop.py'), '--check'], cwd=ROOT, capture_output=True, text=True)
    assert result.returncode == 0, result.stderr


def test_desktop_bundle_inserts_its_style():
    result = subprocess.run(['node', str(ROOT / 'tests/ui/desktop.mjs')], cwd=ROOT, capture_output=True, text=True)
    assert result.returncode == 0, result.stderr
