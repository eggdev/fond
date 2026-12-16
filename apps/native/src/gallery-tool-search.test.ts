import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { AppRoute } from '@repo/application/ui/routes';
import * as Theme from '@repo/design-system/ui/native/theme';
import { webSearch } from '@repo/design-system/ui/native/web-search';
import { Effect, Layer, Schema } from 'effect';
import { Router } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryToolSearch } from '@/src/gallery-tool-search';

function root(name: 'tool-chips' | 'web-search' | 'settled') {
  const sample = Native.component({
    name: `Sample-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) =>
      name === 'settled' ? webSearch(h, { autoplay: false }) : galleryToolSearch(h)[name](),
  });
  return Native.component({
    name: `ToolSearch-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => sample(h, {}) }),
  });
}

const env = Layer.mergeAll(
  TestHost.layer(),
  TestDevice.layer('ios'),
  Router.memory({ routes: AppRoute, url: AppRoute.Home.href() }),
);
const byLabel = (label: string) =>
  Locator.make(label, (tree) =>
    Locator.elements(tree).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native tool rows preserve their detail selection when the summary is closed', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(root('tool-chips'), {});
        yield* TestHost.settle;
        const row = byLabel('Thinking, Planning the churn schedule');
        const summary = byLabel('4 tool calls, 2 messages');
        const detail = 'Weekend demand carries pistachio';
        expect(play.root.get(row).props?.['accessibilityState']).toEqual({ expanded: false });
        yield* play.fire(row, 'press');
        expect(play.root.text()).toContain(detail);
        expect(play.root.text()).toContain('+74');
        expect(play.root.text()).toContain('-41');
        yield* play.fire(summary, 'press');
        expect(play.root.text()).not.toContain(detail);
        yield* play.fire(summary, 'press');
        expect(play.root.get(row).props?.['accessibilityState']).toEqual({ expanded: true });
        expect(play.root.text()).toContain(detail);
        yield* play.fire(row, 'press');
        expect(play.root.text()).not.toContain(detail);
        for (const label of [
          'search_docs, done, 120ms',
          'edit_file, running',
          'read_file, failed',
          'run_tests',
        ]) {
          yield* play.expect(byLabel(label)).toExist();
        }
      }),
    ).pipe(Effect.provide(env)),
  ));

test('native search removes collapsed sources and restores their link roles', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(root('web-search'), {});
        yield* TestHost.settle;
        const toggle = byLabel('Toggle results');
        const first = byLabel(
          'JWT verification best practices, auth0.com/blog/jwt-security-best-practices, waiting',
        );
        expect(play.root.get(first).props?.['accessibilityRole']).toBe('link');
        yield* play.fire(toggle, 'press');
        expect(play.root.all(first)).toHaveLength(0);
        expect(play.root.get(toggle).props?.['accessibilityState']).toEqual({ expanded: false });
        expect(play.root.text()).toContain('JWT auth vulnerabilities');
        yield* play.fire(toggle, 'press');
        yield* play.expect(first).toExist();
      }),
    ).pipe(Effect.provide(env)),
  ));

test('native settled search announces every read source', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(root('settled'), {});
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Searched');
        const read = Locator.make('read sources', (tree) =>
          Locator.elements(tree).filter((node) =>
            String(node.props?.['accessibilityLabel']).endsWith(', read'),
          ),
        );
        expect(play.root.all(read)).toHaveLength(3);
      }),
    ).pipe(Effect.provide(env)),
  ));
