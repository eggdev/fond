import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryVariantsA } from '@/src/gallery-variants-a';

type Route =
  | 'accordion-bordered'
  | 'accordion-flush'
  | 'alert-with-icons'
  | 'badge-with-dots'
  | 'progress-sizes'
  | 'input-with-icons';

const demo = (route: Route) => {
  const Inner = Native.component({
    name: `NativeVariantsA${route}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryVariantsA(h)[route]() });
  return Native.component({
    name: `NativeVariantsARoot${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );
const byRole = (role: string) =>
  Locator.make(role, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityRole'] === role),
  );
const byTag = (tag: string) =>
  Locator.make(tag, (root) => Locator.elements(root).filter((n) => n.tag === tag));

type A11yProps = {
  readonly accessibilityLabel?: string;
  readonly accessibilityState?: { readonly expanded?: boolean };
  readonly accessibilityValue?: { readonly now?: number };
};
const propsOf = (node: { readonly props?: unknown }) => (node.props ?? {}) as A11yProps;

const layers = Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'));

test('native bordered accordion opens on press, closes the open item and collapses on a second press', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('accordion-bordered'), {});
      const expanded = (label: string) =>
        propsOf(play.root.get(byLabel(label))).accessibilityState?.expanded;
      expect(expanded('Free shipping?')).toBe(true);
      expect(expanded('Return policy?')).toBe(false);
      yield* play.fire(byLabel('Return policy?'), 'press');
      yield* TestHost.settle;
      expect(expanded('Return policy?')).toBe(true);
      expect(expanded('Free shipping?')).toBe(false);
      yield* play.fire(byLabel('Return policy?'), 'press');
      yield* TestHost.settle;
      expect(expanded('Return policy?')).toBe(false);
      expect(expanded('Free shipping?')).toBe(false);
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  );
});

test('native flush accordion opens and closes its items on press', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('accordion-flush'), {});
      const expanded = (label: string) =>
        propsOf(play.root.get(byLabel(label))).accessibilityState?.expanded;
      expect(expanded("What's included?")).toBe(true);
      yield* play.fire(byLabel('Cancel anytime?'), 'press');
      yield* TestHost.settle;
      expect(expanded('Cancel anytime?')).toBe(true);
      expect(expanded("What's included?")).toBe(false);
      yield* play.fire(byLabel('Cancel anytime?'), 'press');
      yield* TestHost.settle;
      expect(expanded('Cancel anytime?')).toBe(false);
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  );
});

test('native alerts render two alert regions, a leading icon in each and the warning copy', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('alert-with-icons'), {});
      expect(play.root.all(byRole('alert')).length).toBe(2);
      expect(play.root.all(byTag('iconSvg')).length).toBe(2);
      expect(play.root.all(byRole('header')).length).toBe(2);
      yield* play.expect(Locator.text('Disk usage is at 92% capacity.')).toExist();
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  );
});

test('native badges with dots render each label', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('badge-with-dots'), {});
      for (const label of ['Active', 'Pending', 'Error']) {
        expect(play.root.all(Locator.text(label)).length).toBe(1);
      }
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  );
});

test('native progress sizes render three labelled bars at their values', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('progress-sizes'), {});
      const bars = play.root.all(byRole('progressbar'));
      expect(
        bars.map((n) => [propsOf(n).accessibilityLabel, propsOf(n).accessibilityValue?.now]),
      ).toEqual([
        ['Thin', 72],
        ['Default', 55],
        ['Thick', 40],
      ]);
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  );
});

test('native inputs with icons pair each field with a leading icon', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('input-with-icons'), {});
      expect(play.root.all(byTag('iconSvg')).length).toBe(2);
      expect(play.root.get(byLabel('Search')).props?.['placeholder']).toBe('Search...');
      expect(play.root.get(byLabel('Email address')).props?.['keyboardType']).toBe('email-address');
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  );
});
