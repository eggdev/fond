import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockInvitePeople } from '@/src/gallery-block-invite-people';

const Demo = Html.component({
  name: 'BlockInvitePeopleTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockInvitePeople(h)['block-invite-people'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web invite people pastes sample list, flags over-plan, and sends valid invites', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Invite to Harbour Street');
      expect(play.root.text()).toContain('of 12 seats');

      yield* play.click(button('Paste a sample list'));
      expect(play.root.text()).toContain('ruth.okeke@thequay.clinic');
      expect(play.root.text()).toContain('1 over the plan');

      yield* play.click(button('Remove maya@@milllane.clinic'));
      expect(play.root.text()).not.toContain('1 over the plan');

      yield* play.click(button('Send 3 invites'));
      expect(play.root.text()).toContain('3 invites sent.');
      expect(play.root.text()).toContain('Pending 4');
    }),
  ));

test('web invite people resends and revokes pending invites', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Resend the invite to elif.demir@harbourstreet.clinic'));
      expect(play.root.text()).toContain('Invite sent again to elif.demir@harbourstreet.clinic.');

      yield* play.click(button('Revoke the invite to elif.demir@harbourstreet.clinic'));
      expect(play.root.text()).toContain('No invites waiting.');
    }),
  ));
