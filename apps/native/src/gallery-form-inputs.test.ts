import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryFormInputs } from '@/src/gallery-form-inputs';

type Route = keyof ReturnType<typeof galleryFormInputs>;
const rootOf = (route: Route) => {
  const Samples = Native.component({
    name: `FormInputsSamples-${route}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryFormInputs(h)[route]() });
  return Native.component({
    name: `FormInputsRoot-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
  });
};
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));

const labelled = (label: string, nth = 0) =>
  Locator.make(label, (root) =>
    Locator.elements(root)
      .filter((el) => el.props?.['accessibilityLabel'] === label)
      .slice(nth, nth + 1),
  );
const zone = (nth: number) =>
  Locator.make(`zone ${nth}`, (root) =>
    Locator.elements(root)
      .filter((el) => el.props?.['accessibilityLabel'] === 'Tap to upload')
      .slice(nth, nth + 1),
  );
const input = Locator.make('input', (root) =>
  Locator.elements(root).filter((el) => el.tag === 'input'),
);
const phoneField = Locator.make('phone', (root) =>
  Locator.elements(root)
    .filter((el) => el.tag === 'input' && el.props?.['keyboardType'] === 'phone-pad')
    .slice(0, 1),
);
const countLabelled = (play: { readonly root: { readonly container: unknown } }, label: string) =>
  Locator.elements(play.root.container as Parameters<typeof Locator.elements>[0]).filter(
    (el) => el.props?.['accessibilityLabel'] === label,
  ).length;

test('native file input picks sample files, leaves out the one over the limit and removes on a press', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(rootOf('file-input'), {});
      expect(play.root.text()).toContain('Files: 0');
      yield* play.fire(zone(0), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Files: 2');
      expect(play.root.text()).toContain('floor-plan.png');
      expect(play.root.text()).toContain('240.0 KB');
      expect(play.root.text()).not.toContain('aerial-scan.png');
      yield* play.fire(labelled('Remove floor-plan.png'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Files: 1');
      expect(countLabelled(play, 'Remove floor-plan.png')).toBe(0);
    }).pipe(Effect.scoped, provide),
  );
});

test('native single file input replaces its list and the disabled zone ignores a press', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(rootOf('file-input'), {});
      yield* play.fire(zone(1), 'press');
      yield* play.fire(zone(1), 'press');
      yield* TestHost.settle;
      expect(countLabelled(play, 'Remove floor-plan.png')).toBe(1);
      expect(zone(2)).toBeDefined();
      const disabled = Locator.get(play.root.container, zone(2));
      expect(disabled.props?.['accessibilityState']).toEqual({ disabled: true });
    }).pipe(Effect.scoped, provide),
  );
});

test('native phone input opens its country list as a modal, picks a country and reports the number', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(rootOf('phone-input'), {});
      expect(countLabelled(play, 'Japan +81')).toBe(0);
      yield* play.fire(labelled('Country code +1'), 'press');
      yield* TestHost.settle;
      expect(countLabelled(play, 'Japan +81')).toBe(1);
      yield* play.fire(labelled('Japan +81'), 'press');
      yield* TestHost.settle;
      expect(countLabelled(play, 'Japan +81')).toBe(0);
      expect(countLabelled(play, 'Country code +81')).toBe(1);
      yield* play.fire(phoneField, 'input', { value: '5551234' });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Number: 5551234');
      yield* play.fire(labelled('Country code +81'), 'press');
      yield* play.fire(labelled('Close country list'), 'press');
      yield* TestHost.settle;
      expect(countLabelled(play, 'Japan +81')).toBe(0);
    }).pipe(Effect.scoped, provide),
  );
});

test('native inline edit confirms with the return key, cancels with the cross and stays shut when disabled', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(rootOf('inline-edit'), {});
      yield* play.fire(labelled('Quarterly report'), 'press');
      yield* TestHost.settle;
      yield* play.fire(input, 'input', { value: 'Quarterly report v2' });
      yield* play.fire(input, 'submit', { value: 'Quarterly report v2' });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Last: confirmed Quarterly report v2');
      yield* play.fire(labelled('Quarterly report v2'), 'press');
      yield* play.fire(input, 'input', { value: 'XYZ' });
      yield* play.fire(labelled('Cancel'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Last: cancelled');
      expect(countLabelled(play, 'Quarterly report v2')).toBe(1);
      yield* play.fire(labelled('Add a subtitle'), 'press');
      yield* play.fire(input, 'input', { value: 'Draft' });
      yield* play.fire(labelled('Confirm'), 'press');
      yield* TestHost.settle;
      expect(countLabelled(play, 'Draft')).toBe(1);
      const locked = Locator.get(play.root.container, labelled('Locked title'));
      expect(locked.props?.['accessibilityState']).toEqual({ disabled: true });
    }).pipe(Effect.scoped, provide),
  );
});
