import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { blockAiComposer } from '@repo/design-system/ui/native/block-ai-composer';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const copied: string[] = [];

const Inner = Native.component({
  name: 'NativeComposerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockAiComposer(h, {
      key: 'composer',
      writeText: (value) => {
        copied.push(value);
        return Promise.resolve();
      },
    }),
});
const Root = Native.component({
  name: 'NativeComposerTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const exact = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );
const startsWith = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

const layers = Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'));

test('native composer offers commands as you type and takes a tap on one', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('What should Fern help with today?');
      const box = exact('Message Fern');
      yield* play.fire(box, 'input', { value: '/re' });
      expect(play.root.text()).toContain('Find a new time for a booking');
      yield* play.fire(startsWith('/reschedule'), 'press');
      expect(play.root.text()).not.toContain('Find a new time for a booking');

      yield* play.fire(box, 'input', { value: 'Ask @pri' });
      yield* play.fire(startsWith('Priya Nair'), 'press');
      expect(play.root.text()).not.toContain('Patient since 2023');
    }).pipe(Effect.scoped, Effect.provide(layers)),
  );
});

test('native composer streams a reply, stops it, then finishes one and copies it', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const box = exact('Message Fern');
      yield* play.fire(box, 'input', { value: 'Which rooms are free on Wednesday?' });
      yield* play.fire(box, 'submit');
      expect(play.root.text()).toContain('You asked Which rooms are free on Wednesday?');
      yield* TestClock.adjust('1 second');
      yield* TestHost.settle;
      yield* play.fire(exact('Stop the reply'), 'press');
      expect(play.root.text()).toContain('Stopped.');

      yield* play.fire(exact('New request'), 'press');
      yield* play.fire(box, 'input', { value: 'Draft a running-late message' });
      yield* play.fire(box, 'submit');
      yield* TestClock.adjust('10 seconds');
      yield* TestHost.settle;
      yield* play.fire(exact('Copy reply'), 'press');
      yield* TestHost.settle;
      expect(copied.at(-1)).toContain('Dr. Osei is running about 20 minutes late today.');

      yield* play.fire(exact('Dictate'), 'press');
      yield* play.fire(exact('Stop dictating'), 'press');
    }).pipe(Effect.scoped, Effect.provide(layers)),
  );
});
