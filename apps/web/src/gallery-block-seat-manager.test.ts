import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSeatManager } from '@/src/gallery-block-seat-manager';

const Demo = Html.component({
  name: 'BlockSeatManagerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSeatManager(h)['block-seat-manager'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web seat manager increments seats, reviews, and confirms change', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('11 of 12 seats used');

      yield* play.click(button('More seats'));
      expect(play.root.text()).toContain('$16.00');
      expect(play.root.text()).toContain('$312.00');

      yield* play.click(button('Review change'));
      expect(play.root.text()).toContain('Add 1 seat for $16.00 today');

      yield* play.click(button('Confirm change'));
      expect(play.root.text()).toContain('Added 1 seat. $16.00 charged today.');
      expect(play.root.text()).toContain('11 of 13 seats used');
    }),
  ));

test('web seat manager resends and revokes pending invites', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Pending invites 2');

      yield* play.click(button('Resend invite to k.adeyemi@harbourstreet.example'));
      expect(play.root.text()).toContain('Sent');

      yield* play.click(button('Revoke invite for k.adeyemi@harbourstreet.example'));
      expect(play.root.text()).toContain('Invite revoked.');
      expect(play.root.text()).toContain('Pending invites 1');
    }),
  ));
