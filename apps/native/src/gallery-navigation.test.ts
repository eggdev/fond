import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { navigationMenu } from '@repo/design-system/ui/native/navigation-menu';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as NavigationMenuNodes from '@repo/design-system/ui/navigation-menu-nodes';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryNavigation } from '@/src/gallery-navigation';

type Route = keyof ReturnType<typeof galleryNavigation>;

const sample = (route: Route) => {
  const Sample = Native.component({
    name: `NavigationSample-${route}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryNavigation(h)[route]() });
  return Native.component({
    name: `NavigationRoot-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Sample(h, {}) }),
  });
};

const Recorded = UiSchema.TaggedEnum({
  Pressed: { name: Schema.String },
  Changed: { value: Schema.String },
});
/** A menu whose link declares a press, and whose changes the owner records. */
const LinkSample = Native.component({
  name: 'NavigationLinkSample',
  model: Schema.Struct({ pressed: Schema.String, changes: Schema.Array(Schema.String) }),
  message: Recorded,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ pressed: 'none', changes: [] }),
  update: {
    Pressed: ($, { name }) => $.evolve({ pressed: name }),
    Changed: ($, { value }) => $.evolve({ changes: [...$.model.changes, value || 'none'] }),
  },
  view: (h, model) =>
    h.view.children(
      h.text.children(`pressed: ${model.pressed}`),
      h.text.children(`changes: ${model.changes.join(' ')}`),
      navigationMenu<typeof Recorded.Type, never>(h, {
        key: 'fixture',
        onValueChange: (value) => Recorded.Changed({ value }),
        items: [
          NavigationMenuNodes.navigationPanel('one', 'One', (parts) =>
            parts
              .link({ href: '#alpha', active: true, onPress: Recorded.Pressed({ name: 'alpha' }) })
              .children(h.text.children('Alpha')),
          ),
          NavigationMenuNodes.navigationPanel(
            'two',
            'Two',
            (): Native.NoTextInput<typeof Recorded.Type> =>
              h.view.children(h.text.children('Second panel')),
          ),
        ],
      }),
    ),
});
const LinkRoot = Native.component({
  name: 'NavigationLinkRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => LinkSample(h, {}) }),
});

const by = (name: string, role: string) =>
  Locator.make(`${role} ${name}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === role && node.props['accessibilityLabel'] === name,
    ),
  );
const trigger = (name: string) => by(name, 'button');
const linkWith = (text: string) =>
  Locator.make(`link ${text}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === 'link' &&
        Locator.elements(node).some((child) => Locator.textOf(child) === text),
    ),
  );
const modal = Locator.tag('modal');

const run = <A, E>(
  effect: Effect.Effect<A, E, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('a trigger opens its panel in a modal, another swaps it and the back request closes it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(sample('navigation-menu'), {});
      const expanded = (name: string) => play.root.get(trigger(name)).props?.['accessibilityState'];

      expect(modal.all(play.root.container)).toHaveLength(0);
      yield* play.fire(trigger('Getting started'), 'press');
      yield* play.expect(Locator.text('Introduction')).toExist();
      yield* play.expect(Locator.text('shadcn/ui')).toExist();
      expect(expanded('Getting started')).toMatchObject({ expanded: true });

      yield* play.fire(trigger('Components'), 'press');
      yield* play.expect(Locator.text('Alert Dialog')).toExist();
      expect(() => play.root.get(Locator.text('Introduction'))).toThrow();
      expect(expanded('Getting started')).toMatchObject({ expanded: false });
      expect(expanded('Components')).toMatchObject({ expanded: true });
      expect(modal.all(play.root.container)).toHaveLength(1);

      yield* play.fire(modal, 'requestClose');
      expect(modal.all(play.root.container)).toHaveLength(0);
      expect(expanded('Components')).toMatchObject({ expanded: false });
    }),
  ));

test('a backdrop tap closes the panel and a press on the open trigger closes it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(sample('navigation-menu'), {});

      yield* play.fire(trigger('Components'), 'press');
      yield* play.fire(by('Close menu', 'button'), 'press');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(0);

      yield* play.fire(trigger('Components'), 'press');
      yield* play.fire(trigger('Components'), 'press');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(0);
    }),
  ));

test('a press on a panel link closes the menu and sends its press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(LinkRoot, {});

      yield* play.fire(trigger('One'), 'press');
      const link = play.root.get(linkWith('Alpha'));
      expect(link.props?.['accessibilityState']).toMatchObject({ selected: true });
      expect(link.props?.['accessibilityLabel']).toBeUndefined();
      yield* play.fire(linkWith('Alpha'), 'press');
      yield* play.expect(Locator.text('pressed: alpha')).toExist();
      yield* play.expect(Locator.text('changes: one none')).toExist();
      expect(modal.all(play.root.container)).toHaveLength(0);
    }),
  ));

test('a sub menu row opens its panel in place and its link closes the root menu', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(sample('navigation-menu-variants'), {});

      yield* play.fire(trigger('Products'), 'press');
      yield* play.expect(Locator.text('Sensors')).toExist();
      expect(play.root.get(trigger('Hardware')).props?.['accessibilityState']).toMatchObject({
        expanded: true,
      });

      yield* play.fire(trigger('Software'), 'press');
      yield* play.expect(Locator.text('Dashboard')).toExist();
      expect(() => play.root.get(Locator.text('Sensors'))).toThrow();
      // `disableToggle`: a second press on the open row keeps it open.
      yield* play.fire(trigger('Software'), 'press');
      yield* play.expect(Locator.text('Dashboard')).toExist();

      yield* play.fire(linkWith('Dashboard'), 'press');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(0);
      expect(play.root.get(trigger('Products')).props?.['accessibilityState']).toMatchObject({
        expanded: false,
      });
    }),
  ));

test('a controlled menu follows its value and reports each change', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(sample('navigation-menu-variants'), {});

      yield* play.fire(by('Open guides', 'button'), 'press');
      yield* play.expect(Locator.text('value: guides')).toExist();
      yield* play.expect(Locator.text('Quick start')).toExist();

      yield* play.fire(trigger('Reference'), 'press');
      yield* play.expect(Locator.text('value: reference')).toExist();
      yield* play.expect(Locator.text('Hooks')).toExist();

      yield* play.fire(modal, 'requestClose');
      yield* play.expect(Locator.text('value: none')).toExist();
      expect(modal.all(play.root.container)).toHaveLength(0);
    }),
  ));

test('a mega menu trigger toggles its panel beneath the bar and another switches it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(sample('mega-menu'), {});
      const expanded = (name: string) => play.root.get(trigger(name)).props?.['accessibilityState'];

      yield* play.fire(trigger('Products'), 'press');
      yield* play.expect(Locator.text('Templates')).toExist();
      expect(expanded('Products')).toMatchObject({ expanded: true });
      expect(modal.all(play.root.container)).toHaveLength(0);

      yield* play.fire(trigger('Solutions'), 'press');
      yield* play.expect(Locator.text('Retail')).toExist();
      expect(() => play.root.get(Locator.text('Templates'))).toThrow();
      expect(expanded('Products')).toMatchObject({ expanded: false });
      expect(expanded('Solutions')).toMatchObject({ expanded: true });

      yield* play.fire(trigger('Solutions'), 'press');
      yield* TestHost.settle;
      expect(() => play.root.get(Locator.text('Retail'))).toThrow();

      yield* play.fire(trigger('Resources'), 'press');
      yield* play.fire(linkWith('Careers'), 'press');
      yield* TestHost.settle;
      expect(() => play.root.get(Locator.text('Careers'))).toThrow();
      expect(expanded('Resources')).toMatchObject({ expanded: false });
    }),
  ));
