import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryIxActions } from '@/src/gallery-ix-actions';

const route = (name: 'ix-signature-pad' | 'ix-loading-button' | 'ix-like-burst') =>
  Html.component({
    name: `GalleryIxActionsTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxActions(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ix-signature-pad draws strokes, switches color/width, and supports undo/redo/clear/save', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-signature-pad'), {});
      expect(play.root.text()).toContain('Sign here');
      expect(play.root.text()).toContain('Strokes: 0');

      const indigoBtn = HtmlLocator.role('button', { name: 'Indigo ink' });
      yield* play.click(indigoBtn);
      expect(play.root.get(indigoBtn).attrs?.['aria-pressed']).toBe('true');

      const boldBtn = HtmlLocator.role('button', { name: 'Stroke width: Bold' });
      yield* play.click(boldBtn);
      expect(play.root.get(boldBtn).attrs?.['aria-pressed']).toBe('true');

      const area = HtmlLocator.role('application', { name: 'Signature pad' });
      yield* play.fire(area, 'pointerdown', {
        clientX: 20,
        clientY: 40,
        pointerType: 'mouse',
        button: 0,
      });
      yield* play.fire(area, 'pointermove', { clientX: 90, clientY: 60, pointerType: 'mouse' });
      yield* play.fire(area, 'pointerup', { clientX: 90, clientY: 60, pointerType: 'mouse' });

      expect(play.root.text()).toContain('Strokes: 1');
      expect(play.root.text()).not.toContain('Sign here');

      yield* play.click(HtmlLocator.role('button', { name: 'Save signature' }));
      expect(play.root.get(HtmlLocator.role('img', { name: 'Signature preview' }))).toBeDefined();

      yield* play.click(HtmlLocator.role('button', { name: 'Undo' }));
      expect(play.root.text()).toContain('Strokes: 0');

      yield* play.click(HtmlLocator.role('button', { name: 'Redo' }));
      expect(play.root.text()).toContain('Strokes: 1');

      yield* play.click(HtmlLocator.role('button', { name: 'Clear signature' }));
      expect(play.root.text()).toContain('Strokes: 0');
    }),
  ));

test('web ix-loading-button disables while loading, prevents double submit, and transitions to success/error', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-loading-button'), {});

      const saveBtn = HtmlLocator.role('button', { name: 'Save changes' });
      yield* play.click(saveBtn);

      const loadingBtn = HtmlLocator.role('button', { name: 'Saving' });
      const loadingNode = play.root.get(loadingBtn);
      expect(loadingNode.attrs?.['aria-busy']).toBe('true');
      expect(loadingNode.attrs?.['disabled']).toBe('');

      // Second click while loading must be ignored.
      yield* play.fire(loadingBtn, 'click');
      yield* play.expectIgnored();
      yield* Effect.sleep(140);
      yield* TestHost.settle;

      expect(play.root.get(HtmlLocator.role('button', { name: 'Saved' }))).toBeDefined();
      expect(play.root.text()).toContain('Saved 1 · Errors 0');

      const publishBtn = HtmlLocator.role('button', { name: 'Publish' });
      yield* play.click(publishBtn);
      yield* Effect.sleep(140);
      yield* TestHost.settle;
      expect(play.root.get(HtmlLocator.role('button', { name: 'Try again' }))).toBeDefined();
      expect(play.root.text()).toContain('Saved 1 · Errors 1');

      const disabledBtn = play.root.get(HtmlLocator.role('button', { name: 'Disabled' }));
      expect(disabledBtn.attrs?.['disabled']).toBe('');
    }),
  ));

test('web ix-like-burst toggles heart, count, burst state, and respects disabled', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-like-burst'), {});

      const plainBtn = HtmlLocator.role('button', { name: /^(Like|Liked) 12[89]$/u });
      expect(play.root.get(plainBtn).attrs?.['aria-pressed']).toBe('false');
      expect(play.root.text()).toContain('128');

      yield* play.click(plainBtn);
      expect(play.root.get(plainBtn).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.get(plainBtn).attrs?.['data-burst']).toBe('1');
      expect(play.root.text()).toContain('129');

      yield* play.click(plainBtn);
      expect(play.root.get(plainBtn).attrs?.['aria-pressed']).toBe('false');
      expect(play.root.text()).toContain('128');

      const savedBtn = HtmlLocator.role('button', { name: /^(Liked|Like post) 1,20[34]$/u });
      expect(play.root.get(savedBtn).attrs?.['aria-pressed']).toBe('true');
      yield* play.click(savedBtn);
      expect(play.root.get(savedBtn).attrs?.['aria-pressed']).toBe('false');
      expect(play.root.text()).toContain('Toggles: 1');

      const disabledBtn = HtmlLocator.role('button', { name: 'Disabled like 9' });
      expect(play.root.get(disabledBtn).attrs?.['disabled']).toBe('');
    }),
  ));
