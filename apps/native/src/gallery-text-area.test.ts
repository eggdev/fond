import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as GalleryTextArea from '@repo/application/ui/gallery-text-area';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryTextArea } from '@/src/gallery-text-area';

const Samples = Native.component({
  name: 'TextAreaSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({ init: () => null, update: {}, view: (h) => galleryTextArea(h)['text-area']() });
const Root = Native.component({
  name: 'TextAreaRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

const byLabel = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
const box = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter(
      (el) => el.tag === 'input' && el.props?.['accessibilityLabel'] === label,
    ),
  );
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));

test('native text-area names the box by its label and reads the description and the count', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const reply = () =>
        Locator.get(play.root.container, box(GalleryTextArea.textAreaSampleCopy.label)).props;
      expect(reply()?.['maxLength']).toBe(280);
      expect(reply()?.['multiline']).toBe(true);
      expect(reply()?.['submitBehavior']).toBe('newline');
      expect(reply()?.['accessibilityHint']).toBe(
        `Required. ${GalleryTextArea.textAreaSampleCopy.description}. 0/280`,
      );
      expect(Locator.all(play.root.container, Locator.text('0/280'))).toHaveLength(1);
      yield* play.fire(box(GalleryTextArea.textAreaSampleCopy.label), 'input', { value: 'Hello' });
      yield* TestHost.settle;
      expect(Locator.all(play.root.container, Locator.text('5/280'))).toHaveLength(1);
      const note = Locator.get(
        play.root.container,
        box(GalleryTextArea.textAreaSampleCopy.noteLabel),
      ).props;
      expect(note?.['editable']).toBe(false);
      expect(note?.['submitBehavior']).toBe('newline');
    }).pipe(Effect.scoped, provide),
  );
});

test('native text-area shows the error, keeps return for new lines and sends from the button', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(byLabel(GalleryTextArea.textAreaSampleCopy.send), 'press');
      yield* TestHost.settle;
      expect(
        Locator.all(play.root.container, Locator.text(GalleryTextArea.textAreaSampleCopy.empty)),
      ).toHaveLength(1);
      yield* play.fire(box(GalleryTextArea.textAreaSampleCopy.label), 'input', {
        value: 'On its way',
      });
      yield* TestHost.settle;
      expect(
        Locator.all(play.root.container, Locator.text(GalleryTextArea.textAreaSampleCopy.empty)),
      ).toHaveLength(0);
      yield* play.fire(byLabel(GalleryTextArea.textAreaSampleCopy.send), 'press');
      yield* TestHost.settle;
      expect(Locator.all(play.root.container, Locator.text('1 reply sent'))).toHaveLength(1);
    }).pipe(Effect.scoped, provide),
  );
});

test('native text-area mono draws code in the mono face with no autocorrect', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const env = Locator.get(
        play.root.container,
        box(GalleryTextArea.textAreaSampleCopy.envLabel),
      ).props;
      const note = Locator.get(
        play.root.container,
        box(GalleryTextArea.textAreaSampleCopy.noteLabel),
      ).props;
      expect(env?.['fontFamily']).toBe('Geist Mono');
      expect(note?.['fontFamily']).not.toBe('Geist Mono');
      expect(env?.['autoCorrect']).toBe(false);
      expect(env?.['autoCapitalize']).toBe('none');
    }).pipe(Effect.scoped, provide),
  );
});
