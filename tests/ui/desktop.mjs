// Loads the generated desktop bundle the way the Hermes app does (register(ctx)) and checks
// that its CSS reaches the page and goes away on dispose. Run: node tests/ui/desktop.mjs
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../../desktop/plugin.js', import.meta.url), 'utf8')
  .replace("import * as sdk from '@hermes/plugin-sdk';", 'const sdk = globalThis.__sdk;')
  .replace("import * as React from 'react';", 'const React = globalThis.__react;')
  .replace('export default {', 'globalThis.__Rack = Rack; globalThis.__plugin = {');
const head = [];
const document = {head: {appendChild: node => { head.push(node); node.remove = () => head.splice(head.indexOf(node), 1); }}, createElement: tag => ({tag, dataset: {}})};
const effects=[];
const context = {__sdk: {host: {}, ROUTES_AREA: 'routes', SIDEBAR_NAV_AREA: 'nav', KEYBINDS_AREA:'keybinds'}, __react: {createElement() {}, useState: v=>[v,()=>{}], useEffect: f=>effects.push(f), useRef:()=>({current:null})}, document, location: {hash: '', search: ''}, history: {}, URLSearchParams, Intl, Math, Number, console};
context.globalThis = context;
vm.runInNewContext(source, context);
const disposers = [], registered = [];
let keybind,removed=false;
context.__plugin.register({rest: async () => ({}), onDispose: f => disposers.push(f), registerMany: items => registered.push(...items),register: item=>{keybind=item;return ()=>{removed=true;};}});
context.__Rack({data:null,busy:true,selected:null,navigate:()=>{}});const unmount=effects[0]();assert.equal(keybind.area,'keybinds');assert.equal(keybind.order,-1);assert.equal(keybind.data.id,'hermes-metrics.search');unmount();assert.equal(removed,true);
assert.equal(head.length, 1, 'the plugin style must be inserted in document.head');
assert.equal(head[0].tag, 'style');
assert.match(head[0].textContent, /\.hm-root/);
assert.match(head[0].textContent, /\.hm-tabs/);
assert.match(head[0].textContent, /\.codicon-hm-dollar/);
assert.equal(registered.find(r => r.data.codicon)?.data.codicon, 'hm-dollar');
assert.match(source, /Évolution dans le temps/);
assert.match(source, /Réinitialiser le zoom/);
assert.match(source, /Métrique du graphique/);
assert.match(source, new RegExp("const VERSION = '" + JSON.parse(readFileSync(new URL('../../dashboard/manifest.json', import.meta.url))).version.replace(/\./g, '\\.') + "';"), 'desktop bundle carries the manifest version');
assert.deepEqual(registered.map(r => r.data.path), ['/consommation', '/consommation']);
disposers.forEach(f => f());
assert.equal(head.length, 0, 'dispose must remove the style');
console.log('PASS desktop bundle: style inserted, routes registered, style removed on dispose');
