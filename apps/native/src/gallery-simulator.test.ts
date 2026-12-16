import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { simulator } from '@repo/application/ui/gallery-simulator';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Intent = UiSchema.TaggedEnum({ Saved: { text: Schema.String } });

/** A server that saves a note in 600 ms, mounted on native as a gallery page mounts it. */
const notes = simulator({
  name: 'NativeGallerySimulatorTest',
  data: Schema.Struct({ notes: Schema.Array(Schema.String) }),
  intent: Intent,
  delayMs: 600,
  answer: (data, { text }) => ({ data: { notes: [...data.notes, text] } }),
});

const Page = Native.component({ ...notes.spec, reads: Theme.nativeThemeReads }).make({
  ...notes.state,
  view: (h, model) =>
    h.view.children(
      button(h, {
        label: 'Save',
        variant: 'secondary',
        loading: notes.pending(model, () => true),
        onPress: notes.ask(Intent.Saved({ text: 'Note' })),
      }),
      h.text.children(`Notes: ${model.data.notes.length}`),
    ),
});
const Root = Native.component({
  name: 'NativeGallerySimulatorRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, { view: () => Page(h, { props: { initial: { notes: [] } } }) }),
});

const save = Locator.make('Save', (root) =>
  Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === 'Save'),
);

test('a native gallery page answers an intent after the simulated delay', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(save, 'press');
      expect(play.root.text()).toContain('Notes: 0');
      expect(play.root.get(save).props?.['accessibilityState']).toMatchObject({ busy: true });

      yield* TestClock.adjust('600 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Notes: 1');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
