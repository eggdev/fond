import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { blockAiAnswer } from '@repo/design-system/ui/native/block-ai-answer';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const copies: string[] = [];

const Inner = Native.component({
  name: 'NativeAnswerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockAiAnswer(h, {
      key: 'answer',
      wordMs: 0,
      writeText: (value: string) => {
        copies.push(value);
        return Promise.resolve();
      },
    }),
});
const Root = Native.component({
  name: 'NativeAnswerTest',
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

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native answer shows the article, opens the sources and a citation lights its card', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const text = () => play.root.text();
      expect(text()).toContain('How should a small clinic handle late cancellations?');
      expect(text()).toContain('Pick a cut-off and a fee');
      expect(text()).toContain('cut_off_hours: 24');
      yield* play.fire(exact('6 sources'), 'press');
      expect(text()).toContain('Small clinic no-show study, 2025');
      yield* play.fire(exact('Thought for 1.2 s'), 'press');
      expect(text()).toContain('Late cancellations cost a clinic the slot.');
    }),
  ));

test('native answer streams a typed follow-up, then starts a new thread', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(exact('Ask a follow-up'), 'input', { value: 'Anything else to know?' });
      yield* play.fire(exact('Send follow-up'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Anything else to know?');
      expect(play.root.text()).toContain(
        'Start with the cut-off: 24 hours works for most small clinics',
      );
      expect(play.root.get(exact('Good answer'))).toBeDefined();

      yield* play.fire(exact('New thread'), 'press');
      expect(play.root.text()).toContain('Ask a question');
      yield* play.fire(exact('How fast does a waitlist refill a slot?'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('A slot offered to the waitlist at once');
    }),
  ));

test('native answer copies its text through the clipboard writer', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(exact('Copy answer'), 'press');
      yield* TestHost.settle;
      expect(copies.at(-1)?.startsWith('Set one clear cut-off')).toBe(true);
      expect(play.root.get(exact('Copied: Copy answer'))).toBeDefined();
    }),
  ));
