import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { streamingCode } from '@repo/design-system/ui/native/streaming-code';
import { streamingText } from '@repo/design-system/ui/native/streaming-text';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryStreaming } from '@/src/gallery-streaming';

const written: string[] = [];
const followed: string[] = [];
const record = (item: string): undefined => {
  followed.push(item);
};
const writeText = (value: string) => {
  written.push(value);
  return Promise.resolve();
};
const Inner = (name: string, view: (h: ThemedH<never>) => unknown) =>
  Native.component({
    name: `${name}Inner`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => view(h as ThemedH<never>) as never });
const Root = (name: string, view: (h: ThemedH<never>) => unknown) => {
  const inner = Inner(name, view);
  return Native.component({ name, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => inner(h, {}) }),
  });
};
const accessible = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const withId = (id: string) =>
  Locator.make(id, (root) =>
    Locator.elements(root).filter((node) => node.props?.['testID'] === id),
  );
const layer = Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'));
type Played = {
  readonly root: {
    all: (l: Locator.Locator) => ReadonlyArray<unknown>;
    text: () => string;
    get: (l: Locator.Locator) => unknown;
  };
  readonly fire: (
    l: Locator.Locator,
    event: 'press',
    payload: object,
  ) => Effect.Effect<void, unknown>;
};
const run = (
  component: ReturnType<typeof Root>,
  body: (play: Played) => Effect.Effect<void, unknown, Layer.Success<typeof layer>>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(component, {});
      yield* body(play as Played);
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
const press = (play: Played, label: string) =>
  Effect.gen(function* () {
    yield* play.fire(accessible(label), 'press', {});
    yield* TestHost.settle;
  });

const Code = Root('NativeStreamingCode', (h) =>
  streamingCode(h, { key: 'code', autoplay: false, reducedMotion: false, writeText }),
);
const CodeAuto = Root('NativeStreamingCodeAuto', (h) =>
  streamingCode(h, { key: 'auto', startMs: 15, lineMs: 15, holdMs: 15, loop: false }),
);
const CodeReduced = Root('NativeStreamingCodeReduced', (h) =>
  streamingCode(h, { key: 'reduced', reducedMotion: true, writeText }),
);
const Text = Root('NativeStreamingText', (h) =>
  streamingText(h, {
    key: 'text',
    autoplay: false,
    text: 'Pistachio is **fastest** growing in `retail` now.',
    citeAfterWord: 3,
    onFollowUp: record,
    writeText,
  }),
);
const Demo = Root('NativeGalleryStreaming', (h) => galleryStreaming(h)['streaming-text']());

test('native streaming code steps a line at a time, then copies the raw code', async () => {
  await run(Code, (play) =>
    Effect.gen(function* () {
      expect(play.root.text()).toContain('Paused');
      expect(play.root.text()).not.toContain('export async function');
      yield* press(play, 'Step');
      expect(play.root.text()).toContain('export async function');
      expect(play.root.all(withId('streaming-cursor'))).toHaveLength(1);
      expect(play.root.text()).not.toContain('getFlavor');
      yield* press(play, 'Step');
      expect(play.root.text()).toContain('getFlavor');
      yield* press(play, 'Copy code');
      expect(written.at(-1)).toContain('return base.gallons;');
      expect(play.root.get(accessible('Copied'))).toBeDefined();
      yield* press(play, 'Replay');
      expect(play.root.text()).not.toContain('export async function');
    }),
  );
});

test('native streaming code reveals every line by itself, then stops without a loop', async () => {
  await run(CodeAuto, (play) =>
    Effect.gen(function* () {
      yield* Effect.sleep(400);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('return base.gallons;');
      expect(play.root.all(withId('streaming-cursor'))).toHaveLength(0);
      expect(play.root.text()).toContain('Complete');
    }),
  );
});

test('native streaming code shows every line and no playback controls when motion is reduced', async () => {
  await run(CodeReduced, (play) =>
    Effect.sync(() => {
      expect(play.root.text()).toContain('return base.gallons;');
      expect(play.root.all(accessible('Replay'))).toHaveLength(0);
      expect(play.root.all(accessible('Copy code'))).toHaveLength(1);
    }),
  );
});

test('native streaming text reveals formatted words, then actions and follow-ups', async () => {
  await run(Text, (play) =>
    Effect.gen(function* () {
      expect(play.root.all(accessible('Copy'))).toHaveLength(0);
      for (let i = 0; i < 3; i += 1) {
        yield* press(play, 'Step');
      }
      expect(play.root.text()).toContain('fastest');
      expect(play.root.text()).not.toContain('growing');
      expect(play.root.text()).not.toContain('**');
      expect(play.root.all(accessible('Source: Scoop Data'))).toHaveLength(1);
      for (let i = 0; i < 4; i += 1) {
        yield* press(play, 'Step');
      }
      expect(play.root.text()).toContain('retail');
      expect(play.root.text()).toContain('Complete');
      yield* press(play, 'Copy');
      expect(written.at(-1)).toBe('Pistachio is fastest growing in retail now.');
      yield* press(play, 'Which flavors sell best in winter');
      expect(followed).toEqual(['Which flavors sell best in winter']);
      yield* press(play, '10 sources');
      expect(play.root.text()).toContain('scoopdata.io');
    }),
  );
});

test('the native gallery demo mounts a streaming answer', async () => {
  await run(Demo, (play) =>
    Effect.sync(() => expect(play.root.all(accessible('Replay'))).toHaveLength(1)),
  );
});
