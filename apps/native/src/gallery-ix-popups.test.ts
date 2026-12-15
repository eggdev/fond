import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxPopups } from '@/src/gallery-ix-popups';

type Route = 'ix-popover' | 'ix-tooltip-group' | 'ix-dropdown';

const makeRoot = (route: Route) => {
  const Inner = Native.component({
    name: `NativeIxPopupsInner_${route}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxPopups(h)[route](),
  });
  return Native.component({
    name: `NativeIxPopupsRoot_${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const byLabel = (label: string) =>
  Locator.make(`label:${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const byLabelPrefix = (prefix: string) =>
  Locator.make(`labelPrefix:${prefix}`, (root) =>
    Locator.elements(root).filter((node) => {
      const value = node.props?.['accessibilityLabel'];
      return typeof value === 'string' && value.startsWith(prefix);
    }),
  );

const run = (
  body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native ix-popover renders defaultOpen modal, opens on press, and dismisses on back', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(makeRoot('ix-popover'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Open daily, 10am to 5pm.');
      const modal = Locator.make('modal', (root) =>
        Locator.elements(root).filter((node) => node.tag === 'modal'),
      );
      yield* play.fire(modal, 'requestClose', {});
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Open daily, 10am to 5pm.');
      const unitTrigger = byLabel('Unit 204');
      yield* play.fire(unitTrigger, 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Two bedrooms, 940 sq ft');
      yield* play.fire(modal, 'requestClose', {});
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Two bedrooms, 940 sq ft');
    }),
  ));

test('native ix-tooltip-group opens tooltip on press/long-press and dismisses on back', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(makeRoot('ix-tooltip-group'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('warm false');
      const italic = byLabel('Italic text style');
      yield* play.fire(italic, 'longPress', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Italic text style');
      expect(play.root.text()).toContain('warm true');
      const modal = Locator.make('modal', (root) =>
        Locator.elements(root).filter((node) => node.tag === 'modal'),
      );
      yield* play.fire(modal, 'requestClose', {});
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Italic text style');
    }),
  ));

test('native ix-dropdown opens on press, selects an option, and updates state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(makeRoot('ix-dropdown'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('plan one, parking none');
      const trigger = byLabelPrefix('Floor plan:');
      yield* play.fire(trigger, 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Two bedroom');
      const loftOption = byLabel('Loft');
      yield* play.fire(loftOption, 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('plan loft, parking none');
    }),
  ));
