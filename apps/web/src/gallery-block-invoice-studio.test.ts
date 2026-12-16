import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockInvoiceStudio } from '@/src/gallery-block-invoice-studio';

const Demo = Html.component({
  name: 'BlockInvoiceStudioTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockInvoiceStudio(h)['block-invoice-studio'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web invoice studio edits lines, changes tax rate, and saves draft', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Invoice FH-2026-118');
      expect(play.root.text()).toContain('All changes saved');
      expect(play.root.text()).toContain('$454.00');

      const qtyInput = HtmlLocator.role('textbox', { name: 'Quantity, line 1' });
      yield* play.fire(qtyInput, 'input', { value: '5' });
      expect(play.root.text()).toContain('Unsaved changes');
      expect(play.root.text()).toContain('$493.00');

      yield* play.click(HtmlLocator.role('radio', { name: '5%' }));
      expect(play.root.text()).toContain('$517.65');

      yield* play.click(HtmlLocator.role('button', { name: 'Save draft' }));
      expect(play.root.text()).toContain('All changes saved');
    }),
  ));
