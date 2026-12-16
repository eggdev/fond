import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMcpServers } from '@/src/gallery-block-mcp-servers';

const Demo = Html.component({
  name: 'BlockMcpServersTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMcpServers(h)['block-mcp-servers'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });
const switchBy = (name: RegExp) => HtmlLocator.role('switch', { name });

test('web mcp servers toggles tools, disconnects a server, and opens add form', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Tool servers');
      expect(play.root.text()).toContain('Fernhill Diary');
      expect(play.root.text()).toContain('9 tools in use');

      yield* play.click(switchBy(/Find free slots/u));
      expect(play.root.text()).toContain('3 of 6 tools');
      expect(play.root.text()).toContain('Find free slots is off.');

      yield* play.click(button('Disconnect Fernhill Diary'));
      expect(play.root.text()).toContain('Not connected');

      yield* play.click(button('Add server'));
      expect(play.root.text()).toContain('Server name');
      yield* play.type(HtmlLocator.role('textbox', { name: 'Server name' }), 'Lab results');
      yield* play.click(button('Connect server'));
      expect(play.root.text()).toContain('Lab results');
      expect(play.root.text()).toContain('Connecting');
    }),
  ));
