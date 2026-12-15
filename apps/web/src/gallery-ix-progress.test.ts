import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxProgress } from '@/src/gallery-ix-progress';

type DemoName = 'ix-progress-bar' | 'ix-reading-progress' | 'ix-task-steps' | 'ix-value-flash';

const route = (name: DemoName) =>
  Html.component({
    name: `GalleryIxProgressTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxProgress(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ix-progress-bar updates aria-valuenow and switches to indeterminate', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-progress-bar'), {});
      const bars = () => play.root.all(HtmlLocator.role('progressbar'));
      expect(bars()).toHaveLength(2);
      expect(bars()[0]?.attrs?.['aria-valuenow']).toBe('25');
      expect(bars()[0]?.attrs?.['aria-valuetext']).toBe('25%');
      expect(bars()[1]?.attrs?.['aria-valuenow']).toBe('60');

      yield* play.click(HtmlLocator.role('button', { name: '65%' }));
      expect(bars()[0]?.attrs?.['aria-valuenow']).toBe('65');
      expect(bars()[0]?.attrs?.['aria-valuetext']).toBe('65%');

      yield* play.click(HtmlLocator.role('button', { name: '100%' }));
      expect(bars()[0]?.attrs?.['aria-valuenow']).toBe('100');
      expect(bars()[0]?.attrs?.['data-state']).toBe('complete');

      yield* play.click(HtmlLocator.role('button', { name: 'Indeterminate' }));
      expect(bars()[0]?.attrs?.['aria-valuenow']).toBeUndefined();
      expect(bars()[0]?.attrs?.['data-state']).toBe('indeterminate');
    }),
  ));

test('web ix-reading-progress tracks reading steps and completes with finish summary', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-reading-progress'), {});
      const mainBar = () =>
        play.root.get(HtmlLocator.role('progressbar', { name: 'Reading progress' }));
      expect(mainBar().attrs?.['aria-valuemax']).toBe('24');
      expect(play.root.text()).toContain('2 min left');

      yield* play.click(HtmlLocator.role('button', { name: 'Halfway' }));
      expect(mainBar().attrs?.['aria-valuenow']).toBe('12');
      expect(mainBar().attrs?.['aria-valuetext']).toBe('50% read, 1 min left');

      yield* play.click(HtmlLocator.role('button', { name: 'Finish' }));
      expect(mainBar().attrs?.['aria-valuenow']).toBe('24');
      expect(mainBar().attrs?.['data-state']).toBe('complete');
      expect(play.root.text()).toContain('End · 2 min');
    }),
  ));

test('web ix-task-steps toggles step completion and handles advance, fail, and reset', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-task-steps'), {});
      const stepButton = (name: string) =>
        play.root.get(HtmlLocator.role('button', { name: new RegExp(`^${name}(?:\\s|$)`, 'u') }));
      expect(stepButton('Fetch the repository').attrs?.['aria-pressed']).toBe('true');
      expect(stepButton('Install dependencies').attrs?.['aria-pressed']).toBe('false');

      yield* play.click(HtmlLocator.role('button', { name: 'Install dependencies' }));
      expect(stepButton('Install dependencies').attrs?.['aria-pressed']).toBe('true');

      yield* play.click(HtmlLocator.role('button', { name: 'Fail' }));
      const errored = Locator.make('errored step', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-status'] === 'error'),
      );
      expect(play.root.all(errored)).toHaveLength(1);

      yield* play.click(HtmlLocator.role('button', { name: 'Reset' }));
      expect(stepButton('Fetch the repository').attrs?.['aria-pressed']).toBe('false');
    }),
  ));

test('web ix-value-flash flashes up and down with direction feedback', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-value-flash'), {});
      const flash = Locator.make('value flash', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-flash'] !== undefined),
      );
      expect(play.root.text()).toContain('1,284');
      expect(play.root.get(flash).attrs?.['data-flash']).toBe('idle');

      yield* play.click(HtmlLocator.role('button', { name: '+35' }));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('1,319');
      expect(play.root.get(flash).attrs?.['data-flash']).toBe('up');

      yield* play.click(HtmlLocator.role('button', { name: '-331' }));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('988');
      expect(play.root.get(flash).attrs?.['data-flash']).toBe('down');
    }),
  ));
