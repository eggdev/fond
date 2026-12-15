import { expect, test } from 'bun:test';

import * as LintImports from '@tools/testing/lint-imports';

const diagnostic = 'apps/client/src/app.ts repo-effect/pure-component-callbacks';
const check = (source: string) =>
  LintImports.lint({ 'apps/client/src/app.ts': source }, ['repo-effect']);

const html = "import { Html } from 'effect/ui/html';";

test('Effect UI init, update, view and head cannot perform I/O', async () => {
  expect(
    await check(
      [
        html,
        "import { Effect } from 'effect';",
        'export const App = Html.component({}).make({',
        '  init: () => Effect.runSync(Effect.succeed(0)),',
        "  update: { Saved: () => localStorage.setItem('saved', '1') },",
        "  view: () => fetch('/data'),",
        '  head: () => setTimeout(() => {}, 1),',
        '});',
      ].join('\n'),
    ),
  ).toEqual([diagnostic, diagnostic, diagnostic, diagnostic]);
});

test('runner import aliases and computed runner members cannot bypass callback purity', async () => {
  expect(
    await check(
      [
        html,
        "import { Effect as Fx } from 'effect';",
        "import { runFork as launch } from 'effect/Effect';",
        'export const App = Html.component({}).make({',
        '  init: () => Fx.runPromise(Fx.succeed(0)),',
        "  update: { A: () => Fx['runSync'](Fx.succeed(0)) },",
        '  view: () => launch(Fx.succeed(0)),',
        '});',
      ].join('\n'),
    ),
  ).toEqual([diagnostic, diagnostic, diagnostic]);
});

test('shared component frame helpers reject async callbacks, storage and timers', async () => {
  expect(
    await check(
      [
        "import { Component } from 'effect/ui';",
        'const Def = Component.define({});',
        'export const init = Def.init(async () => 0);',
        "export const update = Def.update('A', () => localStorage.getItem('saved'));",
        'export const view = Def.view(() => requestAnimationFrame(() => {}));',
      ].join('\n'),
    ),
  ).toEqual([diagnostic, diagnostic, diagnostic]);
});

test('shared logic handlers typed with Update reject async callbacks, storage and timers', async () => {
  expect(
    await check(
      [
        "import { Component } from 'effect/ui';",
        "import type { Update } from '@repo/application/ui/update';",
        'const Def = Component.define({});',
        'export const logic = {',
        '  update: {',
        "    Saved: ($: Update<typeof Def>) => localStorage.setItem('saved', $.model),",
        '    Waited: async ($: Update<typeof Def>) => $.model,',
        '    Ticked: function ($: Update<typeof Def>) { setTimeout(() => {}, 1); return $.model; },',
        '    Plain: ($: Update<typeof Def>) => $.model,',
        '  },',
        '};',
      ].join('\n'),
    ),
  ).toEqual([diagnostic, diagnostic, diagnostic]);
});

test('named callbacks and native hosts retain the same purity boundary', async () => {
  expect(
    await check(
      [
        "import * as Native from '@effect/ui-native/Native';",
        'const view = () => globalThis.navigator.clipboard.writeText("saved");',
        'export const App = Native.component({}).make({ view, init: () => new WebSocket("wss://a") });',
      ].join('\n'),
    ),
  ).toEqual([diagnostic, diagnostic]);
});

test('declared Effects and subscriptions, command requests and mount execution are allowed', async () => {
  expect(
    await check(
      [
        html,
        "import { Effect, Layer } from 'effect';",
        "import { Command, Subscription } from 'effect/ui';",
        'class Load extends Command.Service() {}',
        "export const layer = Layer.succeed(Load, Effect.tryPromise(() => fetch('/data')));",
        'const Def = Html.component({});',
        'const view = Def.view((h) => h.p.children("ready"));',
        'export const App = Def.make({',
        '  init: ($) => $.set(0).run(Load.make()),',
        '  update: { Reload: ($) => $.run(Load.make()), Done: ($) => $.model },',
        '  view, head: () => [],',
        '  subscriptions: () => [Subscription.make("tick", Effect.sync(() => setTimeout(() => {}, 1)))],',
        '});',
        'Effect.runFork(Effect.void);',
      ].join('\n'),
    ),
  ).toEqual([]);
});

test('unrelated APIs and locally shadowed names are not treated as Effect or browser I/O', async () => {
  expect(
    await check(
      [
        html,
        "import { Effect } from 'effect';",
        "export const ordinary = unrelated.make({ view: () => fetch('/ordinary') });",
        'export const App = Html.component({}).make({',
        '  init: (Effect) => Effect.runSync(0),',
        '  view: (fetch) => fetch(),',
        '});',
      ].join('\n'),
    ),
  ).toEqual([]);
});

test('Effect and component namespace imports preserve callback scope', async () => {
  expect(
    await check(
      [
        "import * as UI from 'effect/ui';",
        "import * as E from 'effect/Effect';",
        "import * as Runtime from 'effect';",
        'const Def = UI.Component.define({});',
        'export const init = Def.init(() => E.runSync(E.succeed(0)));',
        'export const view = Def.view(() => Runtime.Effect.runFork(Runtime.Effect.void));',
      ].join('\n'),
    ),
  ).toEqual([diagnostic, diagnostic]);
});

test('component updates use per-tag handler objects rather than catch-all functions', async () => {
  expect(
    await check(
      [
        html,
        'const catchAll = ($, message) => $.model;',
        'function namedUpdate($, message) { return $.model; }',
        'export const A = Html.component({}).make({ update: ($, message) => $.model });',
        'export const B = Html.component({}).make({ update: catchAll });',
        'export const C = Html.component({}).make({ update: namedUpdate });',
      ].join('\n'),
    ),
  ).toEqual([diagnostic, diagnostic, diagnostic]);
  expect(
    await check(
      [
        html,
        'const Def = Html.component({});',
        "const handlers = { Changed: Def.update('Changed', ($) => $.model) };",
        'const logic = { init: Def.init(() => null), update: handlers };',
        'export const A = Def.make({ ...logic, view: (h) => h.p.children("ready") });',
        'export const B = Def.make({ update: handlers });',
        'export const C = Def.make({ update: logic.update });',
      ].join('\n'),
    ),
  ).toEqual([]);
});

test('local handler objects and aliases retain their component callback checks', async () => {
  expect(
    await check(
      [
        html,
        "const handlers = { Saved: () => fetch('/data') };",
        'const alias = handlers;',
        'export const App = Html.component({}).make({ update: alias });',
      ].join('\n'),
    ),
  ).toEqual([diagnostic]);
  expect(
    await check(
      [
        html,
        'const handlers = { Saved: ($) => $.model };',
        'function unrelated() { const handlers = { Saved: () => fetch("/other") }; return handlers; }',
        'export const App = Html.component({}).make({ update: handlers });',
      ].join('\n'),
    ),
  ).toEqual([]);
});

test('callback resolution follows lexical bindings rather than the last matching name', async () => {
  expect(
    await check(
      [
        html,
        "const view = () => fetch('/data');",
        'function other() { const view = () => 0; return view; }',
        'export const App = Html.component({}).make({ view });',
      ].join('\n'),
    ),
  ).toEqual([diagnostic]);
  expect(
    await check(
      [
        html,
        'const view = () => 0;',
        'function other() { const view = () => fetch("/other"); return view; }',
        'export const App = Html.component({}).make({ view });',
      ].join('\n'),
    ),
  ).toEqual([]);
});

test('shadowing a component frame does not turn an unrelated API into a component', async () => {
  expect(
    await check(
      [
        html,
        'const Def = Html.component({});',
        "function ordinary(Def) { return Def.make({ view: () => fetch('/ordinary') }); }",
        'export const App = Def.make({ view: (h) => h.p.children("ready") });',
      ].join('\n'),
    ),
  ).toEqual([]);
  expect(
    await check(
      [
        html,
        'const Def = unrelated;',
        "function component() { const Def = Html.component({}); return Def.make({ view: () => fetch('/data') }); }",
        "export const ordinary = Def.make({ view: () => fetch('/ordinary') });",
      ].join('\n'),
    ),
  ).toEqual([diagnostic]);
});

test('scoped function declarations keep callback identity in shared frame helpers', async () => {
  expect(
    await check(
      [
        "import { Component } from 'effect/ui';",
        'const Def = Component.define({});',
        'function view() { return fetch("/data"); }',
        'function other() { function view() { return 0; } return view; }',
        'export const render = Def.view(view);',
      ].join('\n'),
    ),
  ).toEqual([diagnostic]);
});
