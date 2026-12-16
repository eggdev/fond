import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockIntegrations } from '@/src/gallery-block-integrations';

const Demo = Html.component({
  name: 'BlockIntegrationsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockIntegrations(h)['block-integrations'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web integrations searches, filters, configures, and disconnects', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Tidewell Calendar');
      expect(play.root.text()).toContain('Daybreak');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Search tools' }), 'daybreak');
      expect(play.root.text()).toContain('Daybreak');
      expect(play.root.text()).not.toContain('Tidewell Calendar');

      yield* play.click(button('Clear search'));
      expect(play.root.text()).toContain('Tidewell Calendar');

      yield* play.click(button('Configure Tidewell Calendar, connected'));
      expect(play.root.text()).toContain('Sync changes both ways');

      yield* play.click(button('Disconnect Tidewell Calendar'));
      expect(play.root.text()).toContain('Tidewell Calendar disconnected.');
    }),
  ));
