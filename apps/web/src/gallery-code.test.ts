import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryCode } from '@/src/gallery-code';

const Demo = Html.component({
  name: 'CodeGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.div.children(galleryCode(h)['code-block'](), galleryCode(h)['code-tabs']()),
});

const tab = (name: string) => HtmlLocator.role('tab', { name });

test('web code block and code tabs render, copy controls and tab keyboard roving', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Demo, {});
        yield* TestHost.settle;
        const text = () => Locator.textOf(play.root.container);
        expect(text()).toContain('program.ts');
        expect(text()).toContain('bun add effect');
        expect(text()).toContain('fetchUser');
        const selected = () =>
          ['TypeScript', 'Python', 'Shell'].filter(
            (name) => play.root.get(tab(name)).attrs?.['aria-selected'] === 'true',
          );
        expect(selected()).toEqual(['TypeScript']);
        yield* play.keydown(tab('TypeScript'), 'ArrowLeft');
        expect(selected()).toEqual(['Shell']);
        expect(text()).toContain('ship it');
        yield* play.keydown(tab('Shell'), 'Home');
        expect(selected()).toEqual(['TypeScript']);
        yield* play.keydown(tab('TypeScript'), 'End');
        expect(selected()).toEqual(['Shell']);
        yield* play.keydown(tab('Shell'), 'ArrowRight');
        expect(selected()).toEqual(['TypeScript']);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  ));
