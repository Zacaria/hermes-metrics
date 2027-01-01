import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const source = readFileSync(new URL('../../desktop/plugin.js', import.meta.url), 'utf8')
  .replace("import * as sdk from '@hermes/plugin-sdk';", '')
  .replace("import * as React from 'react';", '')
  .replace('export default {', 'globalThis.plugin = {');

function register(address) {
  const url = new URL(address, 'https://desktop.test');
  const calls = [],
    timers = [],
    state = { host: 'state' };
  const context = {
    URLSearchParams,
    location: url,
    React: {},
    sdk: {
      host: { navigate: (path) => calls.push(['navigate', path]) },
      ROUTES_AREA: 'routes',
      SIDEBAR_NAV_AREA: 'nav',
    },
    document: { createElement: () => ({ dataset: {} }), head: { appendChild() {} } },
    history: {
      state,
      replaceState: (value, _unused, path) => calls.push(['replace', value, path]),
    },
    setTimeout: (fn) => timers.push(fn),
  };
  runInNewContext(source, context);
  context.plugin.register({
    rest() {},
    onDispose() {},
    registerMany: (items) =>
      calls.push(['register', items.map((item) => item.data.path).join(',')]),
  });
  return { calls, timers, state };
}

test('absence leaves address alone and does not navigate', () => {
  const { calls, timers } = register('/?other=1#/existing');
  assert.deepEqual(calls, [['register', '/usage,/usage']]);
  assert.equal(timers.length, 0);
});

test('usage is consumed before deferred cold navigation', () => {
  const { calls, timers, state } = register('/?usage');
  assert.deepEqual(calls, [
    ['register', '/usage,/usage'],
    ['replace', state, '/'],
  ]);
  assert.equal(timers.length, 1);
  timers[0]();
  assert.deepEqual(calls.at(-1), ['navigate', '/usage']);
});

test('other parameters, repeats and hash survive consumption', () => {
  const { calls, timers, state } = register('/?keep=one&usage=1&keep=two&usage=2#/existing?x=3');
  assert.deepEqual(calls[1], ['replace', state, '/?keep=one&keep=two#/existing?x=3']);
  timers[0]();
  assert.deepEqual(calls.at(-1), ['navigate', '/usage']);
});
