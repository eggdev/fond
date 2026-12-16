import { expect, test } from 'bun:test';

import { streamingCode } from '@repo/design-system/ui/web/streaming-code';
import { streamingText } from '@repo/design-system/ui/web/streaming-text';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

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
const make = (name: string, view: (h: Html.H<never>) => View.Content<never>) =>
  Html.component({ name, model: Schema.Null, message: UiSchema.TaggedEnum({}) }).make({
    init: () => null,
    update: {},
    view,
  });
const run = <A, E>(
  root: ReturnType<typeof make>,
  body: (play: Play) => Effect.Effect<A, E, TestHost.TestHost>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(root, {});
        return yield* body(play);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
type Play = HtmlPlay.HtmlPlay<null, never, never, globalThis.Record<never, never>>;
const attr = (name: string, value: string) =>
  Locator.make(`${name}=${value}`, (root) =>
    Locator.elements(root).filter((node) => node.attrs?.[name] === value),
  );
const has = (play: Play, name: string, value: string) =>
  play.root.all(attr(name, value)).length > 0;
const button = (name: string) => HtmlLocator.role('button', { name });

const Code = make('StreamingCodeTest', (h) =>
  streamingCode(h, { key: 'code', autoplay: false, reducedMotion: false, writeText }),
);
const CodeAuto = make('StreamingCodeAutoTest', (h) =>
  streamingCode(h, {
    key: 'auto',
    startMs: 15,
    lineMs: 15,
    holdMs: 15,
    loop: false,
    reducedMotion: false,
  }),
);
const CodeReduced = make('StreamingCodeReducedTest', (h) =>
  streamingCode(h, { key: 'reduced', reducedMotion: true, writeText }),
);
const Text = make('StreamingTextTest', (h) =>
  streamingText(h, {
    key: 'text',
    autoplay: false,
    reducedMotion: false,
    text: 'Pistachio is **fastest** growing in `retail` now.',
    citeAfterWord: 3,
    onFollowUp: record,
    writeText,
  }),
);
const TextReduced = make('StreamingTextReducedTest', (h) =>
  streamingText(h, {
    key: 'reduced',
    reducedMotion: true,
    text: 'One two three.',
    followUps: ['More'],
  }),
);
const Demo = make('GalleryStreamingTest', (h) => galleryStreaming(h)['streaming-code']());

test('streaming code steps a line at a time, then copies the raw code', async () => {
  await run(Code, (play) =>
    Effect.gen(function* () {
      expect(play.root.text()).toContain('Paused');
      expect(has(play, 'data-line', '1')).toBe(false);
      yield* play.click(button('Step'));
      yield* TestHost.settle;
      expect(has(play, 'data-line', '1')).toBe(true);
      expect(has(play, 'data-line', '2')).toBe(false);
      expect(has(play, 'data-cursor', 'true')).toBe(true);
      yield* play.click(button('Step'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('getFlavor');
      yield* play.click(button('Copy code'));
      yield* TestHost.settle;
      expect(written.at(-1)).toContain('export async function churnBatch() {');
      expect(written.at(-1)).toContain('return base.gallons;');
      expect(play.root.get(button('Copied'))).toBeDefined();
      yield* play.click(button('Replay'));
      yield* TestHost.settle;
      expect(has(play, 'data-line', '1')).toBe(false);
      expect(play.root.text()).toContain('Streaming');
    }),
  );
});

test('streaming code reveals every line by itself, then stops without a loop', async () => {
  await run(CodeAuto, (play) =>
    Effect.gen(function* () {
      yield* Effect.sleep(400);
      yield* TestHost.settle;
      expect(has(play, 'data-line', '6')).toBe(true);
      expect(has(play, 'data-cursor', 'true')).toBe(false);
      expect(play.root.text()).toContain('Complete');
    }),
  );
});

test('streaming code shows everything and no playback controls when motion is reduced', async () => {
  await run(CodeReduced, (play) =>
    Effect.sync(() => {
      expect(has(play, 'data-line', '6')).toBe(true);
      expect(has(play, 'data-cursor', 'true')).toBe(false);
      expect(play.root.all(button('Replay'))).toHaveLength(0);
      expect(play.root.all(button('Pause'))).toHaveLength(0);
      expect(play.root.all(button('Copy code'))).toHaveLength(1);
    }),
  );
});

test('streaming text reveals words with formatting, a citation and then actions', async () => {
  await run(Text, (play) =>
    Effect.gen(function* () {
      expect(play.root.all(button('Copy'))).toHaveLength(0);
      for (let i = 0; i < 3; i += 1) {
        yield* play.click(button('Step'));
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('Pistachio is fastest');
      expect(play.root.text()).not.toContain('growing');
      expect(play.root.text()).not.toContain('**');
      expect(has(play, 'data-cite', 'true')).toBe(true);
      for (let i = 0; i < 4; i += 1) {
        yield* play.click(button('Step'));
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('retail');
      expect(play.root.text()).not.toContain('`');
      expect(play.root.text()).toContain('Complete');
      yield* play.click(button('Copy'));
      yield* TestHost.settle;
      expect(written.at(-1)).toBe('Pistachio is fastest growing in retail now.');
      yield* play.click(button('Which flavors sell best in winter'));
      yield* TestHost.settle;
      expect(followed).toEqual(['Which flavors sell best in winter']);
      yield* play.click(button('10 sources'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('scoopdata.io');
    }),
  );
});

test('streaming text shows the whole answer at once when motion is reduced', async () => {
  await run(TextReduced, (play) =>
    Effect.sync(() => {
      expect(play.root.text()).toContain('One two three.');
      expect(play.root.all(button('Step'))).toHaveLength(0);
      expect(play.root.all(button('More'))).toHaveLength(1);
    }),
  );
});

test('the gallery demo mounts a streaming code block', async () => {
  await run(Demo, (play) =>
    Effect.sync(() => expect(play.root.all(button('Copy code'))).toHaveLength(1)),
  );
});
