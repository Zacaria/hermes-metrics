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


def test_bundle_version_matches_manifest_and_plugin_yaml():
    import json, re
    bundle = (ROOT / 'dashboard/dist/index.js').read_text()
    shown = re.search(r"const VERSION = '([^']+)';", bundle).group(1)
    assert shown == json.loads((ROOT / 'dashboard/manifest.json').read_text())['version']
    assert re.search(r'^version: ' + re.escape(shown) + r'$', (ROOT / 'plugin.yaml').read_text(), re.M)
    assert "'v'+VERSION" in bundle and (ROOT / 'desktop/plugin.js').read_text().count("const VERSION = '" + shown + "';") == 1
