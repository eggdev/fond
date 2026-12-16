import { expect, test } from 'bun:test';

import * as ScrambleTextState from '@repo/design-system/ui/scramble-text-state';
import * as ShimmeringTextOptions from '@repo/design-system/ui/shimmering-text-options';
import * as TextFlipState from '@repo/design-system/ui/text-flip-state';
import { scrambleText } from '@repo/design-system/ui/web/scramble-text';
import { textFlip } from '@repo/design-system/ui/web/text-flip';
import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryTextEffects, initialCode } from '@/src/gallery-text-effects';

type Name = 'scramble-text' | 'shimmering-text' | 'text-flip';

const Root = (name: Name) =>
  Html.component({ name: `TextEffects-${name}`, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => galleryTextEffects(h)[name](),
  });

const hidden = Locator.make('aria-hidden text', (root) =>
  Locator.elements(root).filter(
    (node) => node.tag === 'span' && node.attrs?.['aria-hidden'] === 'true',
  ),
);
const live = Locator.make('live text', (root) =>
  Locator.elements(root).filter((node) => node.attrs?.['aria-live'] === 'polite'),
);

const { textOf } = Locator;
const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(TestHost.layer())));

test('web gallery exposes the three text effect routes', () => {
  const Probe = Html.component({
    name: 'TextEffectsKeys',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => h.div.children(Object.keys(galleryTextEffects(h)).join(',')),
  });
  return run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Probe, {});
      expect(play.root.text()).toBe('scramble-text,shimmering-text,text-flip');
    }),
  );
});

test('scramble frame locks one more character per step and settles on the text', () => {
  const text = 'AB-12';
  expect(ScrambleTextState.scrambleFrame(text, 0)).toHaveLength(5);
  expect(ScrambleTextState.scrambleFrame(text, 0)).not.toBe(text);
  expect(ScrambleTextState.scrambleFrame(text, 2).startsWith('AB')).toBe(true);
  expect(ScrambleTextState.scrambleFrame(text, ScrambleTextState.settleStep(text))).toBe(text);
  expect(ScrambleTextState.scrambleFrame(text, 3)).toBe(ScrambleTextState.scrambleFrame(text, 3));
});

test('web scramble text starts as noise, keeps its text for a screen reader and settles', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('scramble-text'), {});
      const shown = () => textOf(play.root.get(hidden));
      expect(textOf(play.root.get(live))).toBe(initialCode);
      expect(play.root.get(live).attrs?.['aria-atomic']).toBe('true');
      expect(shown()).toHaveLength(initialCode.length);
      expect(shown()).not.toBe(initialCode);
      yield* Effect.sleep(900);
      expect(shown()).toBe(initialCode);
    }),
  ));

test('web scramble text replays when Regenerate gives it a new code', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('scramble-text'), {});
      yield* Effect.sleep(900);
      yield* play.click(HtmlLocator.role('button', { name: 'Regenerate' }));
      const next = textOf(play.root.get(live));
      expect(next).not.toBe(initialCode);
      yield* Effect.sleep(120);
      const shown = textOf(play.root.get(hidden));
      expect(shown).toHaveLength(next.length);
      expect(shown).not.toBe(next);
      yield* Effect.sleep(900);
      expect(textOf(play.root.get(hidden))).toBe(next);
    }),
  ));

test('web scramble text under reduced motion shows its text at once', () => {
  const Still = Html.component({
    name: 'ScrambleStill',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => scrambleText(h, { key: 'still', text: 'STILL-1234', reducedMotion: true }),
  });
  return run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Still, {});
      expect(textOf(play.root.get(hidden))).toBe('STILL-1234');
    }),
  );
});

test('web shimmering text keeps real text for a screen reader and hides the painted copy', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('shimmering-text'), {});
      const letters = play.root.get(hidden);
      expect(textOf(letters)).toBe('Shimmering Text');
      expect(play.root.text()).toBe('Shimmering TextShimmering Text');
      expect(ShimmeringTextOptions.shimmerCycle(15)).toBeCloseTo(14 * 0.0626 + 0.66 + 0.18, 6);
      expect(letters.attrs?.['style']).toContain(`${ShimmeringTextOptions.shimmerCycle(15)}s`);
    }),
  ));

test('flip phases rest, leave, stage the next word, then rest so one swap follows the last by the interval', () => {
  const start = { index: 3, phase: 'resting' } as const;
  const leaving = TextFlipState.flipAdvance(start, 4, start);
  expect(leaving).toEqual({ index: 3, phase: 'leaving' });
  const staged = TextFlipState.flipAdvance(leaving, 4, leaving);
  expect(staged).toEqual({ index: 0, phase: 'staged' });
  expect(TextFlipState.flipAdvance(staged, 4, staged)).toEqual({ index: 0, phase: 'resting' });
  expect(TextFlipState.flipAdvance(start, 4, { index: 2, phase: 'resting' })).toBe(start);
  expect(
    TextFlipState.flipDuration('resting', 2000) +
      TextFlipState.flipDuration('leaving', 2000) +
      TextFlipState.flipDuration('staged', 2000),
  ).toBe(2000);
});

test('web text flip reads its words as one sentence and hides the visible phrase', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('text-flip'), {});
      expect(play.root.text()).toContain('I am a Designer, Creator, Builder, Developer');
      expect(play.root.all(hidden).map(textOf)).toEqual(['I am a', 'Designer']);
    }),
  ));

const Flip = (reducedMotion: boolean) =>
  Html.component({ name: `Flip-${reducedMotion}`, model: Schema.Null, message: Schema.Never }).make(
    {
      init: () => null,
      update: {},
      view: (h) =>
        textFlip(h, {
          key: 'flip',
          prefix: 'I am a',
          words: ['Ann', 'Bo'],
          interval: 400,
          reducedMotion,
        }),
    },
  );
const word = Locator.make('flip word', (root) =>
  Locator.elements(root).filter((node) => node.attrs?.['data-flip-phase'] !== undefined),
);

test('web text flip moves through its words and wraps, and stays put with reduced motion', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Flip(false), {});
      expect(textOf(play.root.get(word))).toBe('Ann');
      expect(play.root.get(word).attrs?.['data-flip-phase']).toBe('resting');
      const seen = new Set<string>();
      for (let i = 0; i < 40 && !seen.has('Bo'); i++) {
        yield* Effect.sleep(50);
        seen.add(textOf(play.root.get(word)));
      }
      expect(seen.has('Bo')).toBe(true);
      const still = yield* HtmlPlay.make(Flip(true), {});
      yield* Effect.sleep(700);
      expect(textOf(still.root.get(word))).toBe('Ann');
    }),
  ));
