import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryTabsVariants } from '@/src/gallery-tabs-variants';

const demo = (route: 'tabs-subtle' | 'tabs-underline') => {
  const Inner = Native.component({
    name: `NativeTabsVariantsInner-${route}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryTabsVariants(h)[route]() });
  return Native.component({
    name: `NativeTabsVariantsTest-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};
const tab = (name: string) =>
  Locator.make(`tab ${name}`, (root) =>
    Locator.elements(root).filter(
      (n) => n.props?.['accessibilityRole'] === 'tab' && Locator.textOf(n).includes(name),
    ),
  );
const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
const selected = (root: Locator.Node, names: ReadonlyArray<string>) =>
  names.filter((name) => {
    const state = Locator.elements(root).find(
      (n) => n.props?.['accessibilityRole'] === 'tab' && Locator.textOf(n).includes(name),
    )?.props?.['accessibilityState'] as { selected?: boolean } | undefined;
    return state?.selected === true;
  });

test('native underline tabs switch on press and show the matching panel', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('tabs-underline'), {});
      const names = ['Overview', 'Analytics', 'Reports'];
      expect(selected(play.root.container, names)).toEqual(['Overview']);
      expect(Locator.textOf(play.root.container)).toContain('Overview content here.');
      yield* play.fire(tab('Reports'), 'press');
      yield* TestHost.settle;
      expect(selected(play.root.container, names)).toEqual(['Reports']);
      const text = Locator.textOf(play.root.container);
      expect(text).toContain('Reports content here.');
      expect(text).not.toContain('Overview content here.');
    }),
  );
});

test('native subtle tabs switch on press, with an icon before each label', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('tabs-subtle'), {});
      const names = ['Overview', 'Members', 'Settings'];
      expect(selected(play.root.container, names)).toEqual(['Overview']);
      expect(Locator.textOf(play.root.container)).toContain('Overview of recent activity');
      yield* play.fire(tab('Settings'), 'press');
      yield* TestHost.settle;
      expect(selected(play.root.container, names)).toEqual(['Settings']);
      const text = Locator.textOf(play.root.container);
      expect(text).toContain('Rename the workspace, manage billing and notifications.');
      expect(text).not.toContain('Overview of recent activity');
      expect(Locator.elements(play.root.container).filter((n) => n.tag === 'iconSvg')).toHaveLength(
        3,
      );
    }),
  );
});
