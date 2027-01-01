import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def test_desktop_bundle_is_in_sync():
    result = subprocess.run(
        [sys.executable, str(ROOT / "scripts/build_desktop.py"), "--check"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr


def test_desktop_deep_link():
    result = subprocess.run(
        ["node", "--test", str(ROOT / "tests/ui/deep-link.mjs")], cwd=ROOT, capture_output=True, text=True, check=False
    )
    assert result.returncode == 0, result.stdout + result.stderr


def test_desktop_bundle_inserts_its_style():
    if not (ROOT / "tests/ui/node_modules").exists():
        pytest.skip("browser tests need `npm install` in tests/ui")
    result = subprocess.run(
        ["node", str(ROOT / "tests/ui/desktop.mjs")], cwd=ROOT, capture_output=True, text=True, check=False
    )
    assert result.returncode == 0, result.stderr


def test_desktop_localization():
    if not (ROOT / "tests/ui/node_modules").exists():
        pytest.skip("browser tests need `npm install` in tests/ui")
    result = subprocess.run(
        ["node", str(ROOT / "tests/ui/localization.mjs")], cwd=ROOT, capture_output=True, text=True, check=False
    )
    assert result.returncode == 0, result.stdout + result.stderr


def test_bundle_version_matches_manifest_and_plugin_yaml():
    import json

    bundle = (ROOT / "dashboard/dist/index.js").read_text()
    shown = re.search(r"const VERSION = '([^']+)';", bundle).group(1)
    assert shown == json.loads((ROOT / "dashboard/manifest.json").read_text())["version"]
    assert re.search(r"^version: " + re.escape(shown) + r"$", (ROOT / "plugin.yaml").read_text(), re.MULTILINE)
    assert (
        "'v' + VERSION" in bundle
        and (ROOT / "desktop/plugin.js").read_text().count("const VERSION = '" + shown + "';") == 1
    )


def test_css_never_styles_hermes_itself():
    css = re.sub(r'/\*.*?\*/|url\("[^"]*"\)', "", (ROOT / "dashboard/dist/style.css").read_text(), flags=re.DOTALL)
    animations = re.findall(r"@keyframes ([\w-]+)", css)
    assert all(name.startswith("hm-") for name in animations), animations
    css = re.sub(r"@keyframes [\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}", "", css)
    selectors = [
        part.strip()
        for rule in re.findall(r"([^{}]+)\{", css)
        if not rule.strip().startswith("@")
        for part in re.split(r",(?![^(]*\))", rule)
    ]
    assert len(selectors) > 100
    assert [x for x in selectors if not re.match(r"\.hm-root(?![\w-])", x)] == []
