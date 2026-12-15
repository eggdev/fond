import { expect, test } from 'bun:test';

import { animatedSignature } from '@repo/design-system/ui/web/animated-signature';
import { appleHello } from '@repo/design-system/ui/web/apple-hello';
import { logoTraceLoader } from '@repo/design-system/ui/web/logo-trace-loader';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { gallerySvgTraces } from '@/src/gallery-svg-traces';

const some = <T>(value: T | undefined): T => {
  if (value === undefined) {
    throw new Error('Expected a value');
  }
  return value;
};

type Route = 'animated-signature' | 'apple-hello' | 'logo-trace-loader';

const route = (name: Route) =>
  Html.component({
    name: `GallerySvgTracesTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => gallerySvgTraces(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const paths = Locator.make('trace path', (root) =>
  Locator.elements(root).filter((node) => node.tag === 'path'),
);

const style = (node: { readonly attrs?: globalThis.Record<string, unknown> | undefined }) =>
  String(node.attrs?.['style']);

test('web animated signature is a named image with one stroke that draws from its start', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('animated-signature'), {});
      const drawing = play.root.get(HtmlLocator.role('img', { name: 'Animated signature' }));
      expect(drawing.attrs?.['viewBox']).toBe('0 0 1000 320');
      const stroke = play.root.get(paths);
      expect(stroke.attrs?.['pathLength']).toBe('1');
      expect(stroke.attrs?.['stroke']).toBe('currentColor');
      expect(stroke.attrs?.['stroke-linecap']).toBe('round');
      expect(style(stroke)).toContain('1.8s');
      expect(style(stroke)).toContain('cubic-bezier(0.2, 0.2, 0.8, 0.9)');
      yield* play.click(HtmlLocator.role('button', { name: 'Replay signature' }));
      expect(play.root.all(paths)).toHaveLength(1);
      expect(play.root.get(HtmlLocator.role('img', { name: 'Animated signature' }))).toBeDefined();
    }),
  ));

test('web animated signature spaces strokes by duration and gap and takes a label', () =>
  run(
    Effect.gen(function* () {
      const Page = Html.component({
        name: 'GallerySvgTracesTest-two-strokes',
        model: Schema.Null,
        message: UiSchema.TaggedEnum({}),
      }).make({
        init: () => null,
        update: {},
        view: (h) =>
          animatedSignature(h, {
            paths: ['M0 0L10 10', 'M10 0L0 10'],
            viewBox: '0 0 10 10',
            duration: 1,
            gap: 0.5,
            strokeWidth: 3,
            label: 'Two strokes',
            replay: 3,
          }),
      });
      const play = yield* HtmlPlay.make(Page, {});
      expect(play.root.get(HtmlLocator.role('img', { name: 'Two strokes' }))).toBeDefined();
      const [first, second] = play.root.all(paths);
      expect(style(some(first))).toContain('animation-delay:0s;');
      expect(style(some(second))).toContain('animation-delay:1.5s;');
      expect(some(second).attrs?.['stroke-width']).toBe('3');
    }),
  ));

test('web apple hello writes two strokes, the second starting at 80% of the first', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('apple-hello'), {});
      expect(play.root.get(HtmlLocator.role('img', { name: 'hello' })).attrs?.['viewBox']).toBe(
        '0 0 638 200',
      );
      const [swash, ello] = play.root.all(paths);
      expect(play.root.all(paths)).toHaveLength(2);
      expect(some(swash).attrs?.['pathLength']).toBe('1');
      expect(style(some(swash))).toContain('animation-duration:0.9s;');
      expect(style(some(ello))).toContain('animation-delay:0.72s;');
      expect(style(some(ello))).toContain('animation-duration:1.89s;');
      yield* play.click(HtmlLocator.role('button', { name: 'Replay hello' }));
      expect(play.root.all(paths)).toHaveLength(2);
    }),
  ));

test('web apple hello takes a label, a duration and a class', () =>
  run(
    Effect.gen(function* () {
      const Page = Html.component({
        name: 'GallerySvgTracesTest-hello-options',
        model: Schema.Null,
        message: UiSchema.TaggedEnum({}),
      }).make({
        init: () => null,
        update: {},
        view: (h) => appleHello(h, { label: 'Welcome', duration: 2, className: 'extra' }),
      });
      const play = yield* HtmlPlay.make(Page, {});
      const drawing = play.root.get(HtmlLocator.role('img', { name: 'Welcome' }));
      expect(String(drawing.attrs?.['class'])).toContain('extra');
      expect(style(some(play.root.all(paths)[1]))).toContain('animation-delay:1.6s;');
    }),
  ));

test('web logo trace loader runs while loading, closes on Finish and runs again on Replay', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('logo-trace-loader'), {});
      const status = HtmlLocator.role('status', { name: 'Loading' });
      expect(play.root.get(status).attrs?.['data-phase']).toBe('loop');
      expect(play.root.get(status).attrs?.['aria-live']).toBe('polite');
      const outline = some(play.root.all(paths)[0]);
      expect(outline.attrs?.['pathLength']).toBe('1');
      const loopClass = String(outline.attrs?.['class']);

      yield* play.click(HtmlLocator.role('button', { name: 'Finish loading' }));
      const done = HtmlLocator.role('status', { name: 'Loading complete' });
      expect(play.root.get(done).attrs?.['data-phase']).toBe('done');
      expect(String(some(play.root.all(paths)[0]).attrs?.['class'])).not.toBe(loopClass);
      expect(play.root.all(paths).length).toBeGreaterThan(3);

      yield* play.click(HtmlLocator.role('button', { name: 'Replay' }));
      expect(play.root.get(status).attrs?.['data-phase']).toBe('loop');
      expect(String(some(play.root.all(paths)[0]).attrs?.['class'])).toBe(loopClass);
    }),
  ));

test('web logo trace loader sizes its square and hides the drawing from assistive tech', () =>
  run(
    Effect.gen(function* () {
      const Page = Html.component({
        name: 'GallerySvgTracesTest-loader-size',
        model: Schema.Null,
        message: UiSchema.TaggedEnum({}),
      }).make({
        init: () => null,
        update: {},
        view: (h) => logoTraceLoader(h, { loading: true, size: 56 }),
      });
      const play = yield* HtmlPlay.make(Page, {});
      const status = play.root.get(HtmlLocator.role('status', { name: 'Loading' }));
      expect(style(status)).toContain('56px');
      const hidden = Locator.make('hidden svg', (root) =>
        Locator.elements(root).filter(
          (node) => node.tag === 'svg' && node.attrs?.['aria-hidden'] === 'true',
        ),
      );
      expect(play.root.all(hidden)).toHaveLength(1);
      expect(play.root.get(hidden).attrs?.['width']).toBe('56');
    }),
  ));
