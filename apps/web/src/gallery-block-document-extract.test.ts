import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockDocumentExtract } from '@/src/gallery-block-document-extract';

const Demo = Html.component({
  name: 'BlockDocumentExtractTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockDocumentExtract(h)['block-document-extract'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web document extract adjusts zoom, switches tabs, and starts/stops extraction', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('brackenwood-invoice-2291.pdf');
      expect(play.root.text()).toContain('18 fields to fill from this document.');
      expect(play.root.text()).toContain('169%');

      yield* play.click(button('Zoom out'));
      expect(play.root.text()).toContain('150%');

      yield* play.click(button('Fit'));
      expect(play.root.text()).toContain('169%');

      yield* play.click(button('Extract fields from brackenwood-invoice-2291.pdf'));
      expect(play.root.text()).toContain('Stop');

      yield* play.click(button('Stop reading the page'));
      expect(play.root.text()).toContain('Extract again');

      yield* play.click(HtmlLocator.role('tab', { name: 'Schema' }));
      expect(play.root.text()).toContain('"invoice_number"');
    }),
  ));
