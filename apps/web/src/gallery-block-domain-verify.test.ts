import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockDomainVerify } from '@/src/gallery-block-domain-verify';

const Demo = Html.component({
  name: 'BlockDomainVerifyTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockDomainVerify(h)['block-domain-verify'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web domain verify removes domain, validates draft, and adds a new domain', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('book.harbourclinic.example');
      expect(play.root.text()).toContain('2 records need a fix');

      yield* play.click(button('Remove book.harbourclinic.example'));
      expect(play.root.text()).toContain('Use a subdomain you own, without https://.');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Domain' }), 'not a domain');
      yield* play.click(button('Add domain'));
      expect(play.root.text()).toContain('Enter a domain such as book.harbourclinic.example.');

      yield* play.type(
        HtmlLocator.role('textbox', { name: 'Domain' }),
        'https://visit.fernhill.example/book',
      );
      yield* play.click(button('Add domain'));
      expect(play.root.text()).toContain('visit.fernhill.example');
      expect(play.root.text()).toContain('fernhill-verify=');
    }),
  ));
