import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { blockAiChat } from '@repo/design-system/ui/native/block-ai-chat';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const copied: string[] = [];

const Inner = Native.component({
  name: 'NativeChatInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockAiChat(h, {
      key: 'chat',
      writeText: (value) => {
        copied.push(value);
        return Promise.resolve();
      },
    }),
});
const Root = Native.component({
  name: 'NativeChatTest',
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

/** The nth match of a locator, counted from zero. */
const nth = (locator: Locator.Locator, n: number) =>
  Locator.make(`match ${n}`, (root) => {
    const found = Locator.all(root, locator)[n];
    return found === undefined ? [] : [found];
  });

test('native chat streams a reply, stops it, then finishes another and copies it', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('How do we cut Monday no-shows at Harbour Street?');

      const box = exact('Message Fern');
      yield* play.fire(box, 'input', { value: 'Which rooms are free on Wednesday?' });
      yield* play.fire(box, 'submit');
      expect(play.root.text()).toContain('Fern is thinking');

      yield* TestClock.adjust('1100 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Fern is replying');
      yield* play.fire(exact('Stop the reply'), 'press');
      expect(play.root.text()).toContain('Stopped');

      yield* play.fire(nth(exact('Poor reply'), 1), 'press');
      yield* play.fire(box, 'input', { value: 'Write a running-late text for patients' });
      yield* play.fire(box, 'submit');
      yield* TestClock.adjust('20 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Reply 1 to keep it or 2 to pick another time.');

      yield* play.fire(exact('Copy text message'), 'press');
      yield* TestHost.settle;
      expect(copied.at(-1)).toContain('Hi Priya, Dr. Osei is running late');
    }).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
      Effect.scoped,
    ),
  );
});

test('native chat opens sources from a citation and edits a question', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).not.toContain('No-shows in October');
      yield* play.fire(nth(exact('Source 2: No-shows in October'), 0), 'press');
      expect(play.root.text()).toContain('Reports, Visits');

      yield* play.fire(exact('Edit message'), 'press');
      const edit = exact('Edit your message');
      yield* play.fire(edit, 'input', { value: 'Which rooms are free on Wednesday?' });
      yield* play.fire(exact('Send the edited message'), 'press');
      yield* TestClock.adjust('20 seconds');
      yield* TestHost.settle;
      const text = play.root.text();
      expect(text).toContain('Three rooms sit empty on Wednesday afternoons');
      expect(text).not.toContain('How do we cut Monday no-shows');
    }).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
      Effect.scoped,
    ),
  );
});
