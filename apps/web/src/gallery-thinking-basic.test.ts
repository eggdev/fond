import { expect, test } from 'bun:test';

import * as ThinkingReasoningState from '@repo/design-system/ui/thinking-reasoning-state';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryThinkingBasic } from '@/src/gallery-thinking-basic';

const demo = (route: 'thinking-indicator' | 'thinking-state' | 'thinking-reasoning') =>
  Html.component({
    name: `Thinking${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryThinkingBasic(h)[route](),
  });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer())),
    ) as Effect.Effect<void, unknown, never>,
  );

test('thinking indicator renders default and custom status indicators', () =>
  run(
    Effect.gen(function* () {
      const p = yield* HtmlPlay.make(demo('thinking-indicator'), {});
      expect(p.root.all(HtmlLocator.role('status')).length).toBe(2);
      expect(p.root.text()).toContain('Thinking');
      expect(p.root.text()).toContain('Searching');
    }),
  ));

test('thinking indicator rotates words on its interval', () =>
  run(
    Effect.gen(function* () {
      const p = yield* HtmlPlay.make(demo('thinking-indicator'), {});
      expect(p.root.text()).toContain('Thinking');
      expect(p.root.text()).toContain('Searching');
      yield* TestClock.adjust('2600 millis');
      expect(p.root.text()).not.toContain('Searching');
      expect(p.root.text()).toContain('Thinking');
      yield* TestClock.adjust('1500 millis');
      expect(p.root.text()).toContain('Planning');
      expect(p.root.text()).not.toContain('Thinking');
      yield* TestClock.adjust('1000 millis');
      expect(p.root.text()).toContain('Writing');
    }),
  ));

test('thinking state renders a thinking label', () =>
  run(
    Effect.gen(function* () {
      const p = yield* HtmlPlay.make(demo('thinking-state'), {});
      expect(p.root.text()).toContain('Thinking');
    }),
  ));

test('thinking reasoning reveals six sentences on schedule, collapses, and toggles', () =>
  run(
    Effect.gen(function* () {
      const p = yield* HtmlPlay.make(demo('thinking-reasoning'), {});
      const toggle = HtmlLocator.role('button', { name: /^Thought for \d+s$/u });
      const firstSentence = ThinkingReasoningState.sampleSentences[0] ?? '';
      expect(p.root.text()).toContain('Thinking…');
      expect(p.root.text()).not.toContain(firstSentence);

      const delays = [700, 900, 800, 850, 800, 900];
      for (const [index, ms] of delays.entries()) {
        yield* TestClock.adjust(`${ms} millis`);
        expect(p.root.text()).toContain(ThinkingReasoningState.sampleSentences[index] ?? '');
      }
      expect(p.root.text()).toContain('Thinking…');

      yield* TestClock.adjust('360 millis');
      expect(p.root.text()).toContain('Thought for 5s');
      expect(p.root.text()).not.toContain(firstSentence);

      yield* p.click(toggle);
      for (const sentence of ThinkingReasoningState.sampleSentences) {
        expect(p.root.text()).toContain(sentence);
      }

      yield* p.click(toggle);
      expect(p.root.text()).not.toContain(firstSentence);
    }),
  ));
