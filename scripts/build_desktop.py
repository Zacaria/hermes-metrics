#!/usr/bin/env python3
"""Generate the desktop plugin from the dashboard's single UI source."""

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HEADER = """import * as sdk from '@hermes/plugin-sdk';
import * as React from 'react';
const {createElement: h, useState, useEffect, useRef} = React;
const {host, ROUTES_AREA, SIDEBAR_NAV_AREA} = sdk;
let rest, pluginContext;
const SDK = {React, fetchJSON: (url, options) => rest(url.slice('/api/plugins/hermes-metrics'.length), options ? {method: options.method, body: typeof options.body === 'string' ? JSON.parse(options.body) : options.body} : {})};
"""
FOOTER = """export default {id:'hermes-metrics',name:'Usage',register(ctx) {
  rest=ctx.rest; pluginContext=ctx;
  if (ctx.i18n) ctx.i18n.register(bundles);
  const style=document.createElement('style'); style.dataset.plugin='hermes-metrics';
  style.textContent=CSS;
  document.head.appendChild(style);
  ctx.onDispose(()=>style.remove());
  ctx.registerMany([{id:'page',area:ROUTES_AREA,title:'Usage',data:{path:'/usage'},render:()=>h(Page)}, {id:'nav',area:SIDEBAR_NAV_AREA,order:41,data:{codicon:'credit-card',label:'Usage',path:'/usage'}}]);
  const query = new URLSearchParams(location.search);
  if (query.has('usage')) {
    query.delete('usage');
    history.replaceState(history.state, '', location.pathname + (query.size ? '?' + query : '') + location.hash);
    setTimeout(() => host.navigate('/usage'), 0);
  }
}};
"""


def build():
    source = (ROOT / "dashboard/dist/index.js").read_text()
    start = source.index("  const API = ")
    end = source.index("  window.__HERMES_PLUGINS__.register(")
    body = source[start:end]
    if body.count("  const desktop = false;\n  const host = null;\n  const pluginContext = null;\n") != 1:
        raise ValueError("Dashboard desktop markers are missing or ambiguous")
    body = body.replace(
        "  const desktop = false;\n  const host = null;\n  const pluginContext = null;\n", "  const desktop = true;\n"
    )
    css = (ROOT / "dashboard/dist/style.css").read_text()
    return HEADER + body + FOOTER.replace("CSS;", json.dumps(css, ensure_ascii=True) + ";")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    target = ROOT / "desktop/plugin.js"
    generated = build()
    if args.check:
        if not target.exists() or target.read_text() != generated:
            parser.exit(1, "desktop/plugin.js is out of sync; run scripts/build_desktop.py\n")
    else:
        target.write_text(generated)


if __name__ == "__main__":
    main()
