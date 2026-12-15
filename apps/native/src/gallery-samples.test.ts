import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { gallerySamples } from '@/src/gallery-samples';

const Message = UiSchema.TaggedEnum({ Pressed: {}, Changed: { value: Schema.Boolean } });
const Sample = Native.component({
  name: 'GalleryInteractionTest',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ pressed: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ pressed: false }),
  update: { Pressed: ($) => $.model, Changed: ($, { value }) => $.evolve({ pressed: value }) },
  view: (h, { pressed }) => {
    const samples = gallerySamples(h, Message.Pressed(), pressed, (value) =>
      Message.Changed({ value }),
    );
    return h.scroll.children(
      samples.empty(),
      samples.typography(),
      samples.toggle(),
      samples.alert(),
      samples['input-group'](),
    );
  },
});
const Root = Native.component({
  name: 'GalleryInteractionTestRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Sample(h, {}) }),
});
const byLabel = (name: string) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === name),
  );
test('native gallery renders source examples and toggles controlled and uncontrolled values', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('The Great Gatsby')).toExist();
      yield* play.expect(Locator.text('No results')).toExist();
      yield* play.expect(Locator.text('Heads up')).toExist();
      yield* play.expect(Locator.text('https://')).toExist();
      yield* play.expect(byLabel('Handle')).toExist();
      yield* play.expect(byLabel('Disabled')).toExist();
      const control = byLabel('Toggle controlled');
      yield* play.fire(control, 'press');
      yield* play.expect(Locator.text('Controlled: on')).toExist();
      const bold = byLabel('Toggle bold');
      yield* play.fire(bold, 'press');
      yield* TestHost.settle;
      expect(play.root.get(bold).props?.['accessibilityState']).toMatchObject({ checked: true });
      expect(play.root.get(byLabel('Toggle disabled')).props?.['accessibilityState']).toMatchObject(
        { disabled: true },
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
