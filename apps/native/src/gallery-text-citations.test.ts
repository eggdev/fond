import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryTextCitations } from '@/src/gallery-text-citations';

type Route = 'text-response' | 'inline-citations';
const root = (route: Route) => {
  const label: string = route;
  const Samples = Native.component({
    name: `TextCitations${label}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryTextCitations(h)[route](),
  });
  return Native.component({
    name: `TextCitations${label}Root`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
  });
};

const labelled = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
const run = (
  effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native text response renders markdown, states and a rating that gives way to thanks', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('text-response'), {});
      yield* TestHost.settle;
      const text = play.root.text();
      expect(text).toContain('legacy_id');
      expect(text).toContain('kept its original timestamps');
      expect(text).toContain('Rows copied');
      expect(text.indexOf('The migration is complete.')).toBeGreaterThan(
        text.indexOf('Rows skipped'),
      );
      expect(text).toContain('Stopped. The answer above is incomplete.');
      expect(text).toContain("I can't help with deleting audit logs.");
      expect(play.root.all(labelled('Rate this answer'))).toHaveLength(1);
      yield* play.fire(labelled('Helpful'), 'press');
      expect(play.root.text()).toContain('Thanks. Your rating was sent.');
      expect(play.root.all(labelled('Not helpful'))).toHaveLength(0);
    }),
  ));

test('native inline citations open a source card in a modal on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('inline-citations'), {});
      yield* TestHost.settle;
      const badge = labelled('Source 1: Attention Is All You Need');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
      expect(play.root.get(badge).props?.['accessibilityHint']).toBe('Shows the source');
      yield* play.fire(badge, 'press');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(1);
      yield* play.expect(Locator.text('relies entirely on attention')).toExist();
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
    }),
  ));
