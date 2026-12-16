import { expect, test } from 'bun:test';

import { agentGallery } from '@repo/design-system/ui/web/block-agent-gallery';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAgentGallery } from '@/src/gallery-block-agent-gallery';

const Demo = Html.component({
  name: 'BlockAgentGalleryTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentGallery(h)['block-agent-gallery'](),
});

const Fast = Html.component({
  name: 'BlockAgentGalleryFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => agentGallery(h, { key: 'fast', beatMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const search = HtmlLocator.role('searchbox', { name: 'Search agents or apps' });

test('web gallery filters by team, searches and clears an empty result', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Agent templates');
      expect(play.root.all(HtmlLocator.role('listitem')).length).toBe(8);

      yield* play.click(HtmlLocator.role('radio', { name: /^Billing/u }));
      expect(play.root.all(HtmlLocator.role('listitem')).length).toBe(2);
      expect(play.root.text()).toContain('Deposit chaser');
      expect(play.root.text()).not.toContain('No-show follow-up');

      yield* play.fire(search, 'input', { value: 'ledger zzz' });
      expect(play.root.text()).toContain('No agent matches "ledger zzz".');
      yield* play.click(button('Clear search and team'));
      expect(play.root.all(HtmlLocator.role('listitem')).length).toBe(8);

      yield* play.fire(search, 'input', { value: 'team chat' });
      expect(play.root.text()).toContain('Rota gap finder');
      expect(play.root.text()).not.toContain('Refund checker');
    }),
  ));

test('web gallery runs a sample preview to the end and Escape closes it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button('Preview No-show follow-up'));
      expect(play.root.text()).toContain('Sample run');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Sent 6 texts, 4 patients rebooked');
      expect(play.root.text()).toContain('Sample run of No-show follow-up finished.');

      yield* play.fire(button('Back'), 'keydown', { key: 'Escape' });
      expect(play.root.get(button('Preview No-show follow-up')).tag).toBe('button');
      expect(play.root.text()).toContain('Closed.');
    }),
  ));

test('web gallery installs in two steps, shows Installed and removes it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button('Install Waitlist filler'));
      expect(play.root.text()).toContain('Install Waitlist filler in');
      yield* play.fire(HtmlLocator.role('radio', { name: /^Mill Lane/u }), 'change', {});
      yield* play.click(button('Next'));
      expect(play.root.text()).toContain('Allow access in Mill Lane');
      expect(play.root.text()).toContain('0 of 3 apps allowed');

      yield* play.click(button('Allow Fernhill Diary'));
      yield* TestHost.settle;
      yield* play.click(button('Allow Patient records'));
      yield* TestHost.settle;
      yield* play.click(button('Allow Front desk inbox'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('3 of 3 apps allowed');

      yield* play.click(button('Install'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Waitlist filler is installed in Mill Lane.');

      yield* play.click(button('Installed in Mill Lane. Remove Waitlist filler'));
      expect(play.root.text()).toContain('Waitlist filler removed.');
      expect(play.root.get(button('Install Waitlist filler')).tag).toBe('button');
    }),
  ));

test('web gallery will not install until every app is allowed, and Cancel ends the flow', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button('Install Refund checker'));
      yield* play.click(button('Next'));
      expect(play.root.get(button('Install')).attrs?.['disabled']).toBeDefined();
      expect(play.root.text()).toContain('0 of 2 apps allowed');
      expect(play.root.text()).not.toContain('Installing');

      yield* play.click(button('Back'));
      expect(play.root.text()).toContain('Install Refund checker in');
      yield* play.click(button('Cancel'));
      expect(play.root.text()).not.toContain('Install Refund checker in');
      expect(play.root.get(button('Install Refund checker')).tag).toBe('button');
    }),
  ));
