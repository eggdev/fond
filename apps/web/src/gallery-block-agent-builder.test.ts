import { expect, test } from 'bun:test';

import { agentBuilder } from '@repo/design-system/ui/web/block-agent-builder';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAgentBuilder } from '@/src/gallery-block-agent-builder';

const Demo = Html.component({
  name: 'BlockAgentBuilderTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentBuilder(h)['block-agent-builder'](),
});

const Fast = Html.component({
  name: 'BlockAgentBuilderFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => agentBuilder(h, { key: 'fast', beatMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const tool = (name: string) => HtmlLocator.role('switch', { name: new RegExp(`^${name}:`, 'u') });
const tab = (name: string) => HtmlLocator.role('radio', { name });

test('web builder opens on Configure, renames the agent and edits the instructions', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Booking helper');
      expect(play.root.text()).toContain('Front desk team, version 3');
      expect(play.root.text()).toContain('3 of 5 on');
      expect(play.root.text()).toContain('Version 3 is live');
      expect(play.root.get(button('Publish')).attrs?.['disabled']).toBeDefined();

      yield* play.click(button('Rename the agent'));
      const name = HtmlLocator.role('textbox', { name: 'Agent name' });
      yield* play.fire(name, 'input', { value: 'Intake helper' });
      yield* play.fire(name, 'keydown', { key: 'Enter' });
      expect(play.root.text()).toContain('Intake helper');

      const instructions = HtmlLocator.role('textbox', { name: 'Instructions' });
      yield* play.fire(instructions, 'input', { value: 'Be brief.' });
      expect(play.root.text()).toContain('9 of 2,000');
      expect(play.root.text()).toContain('Unpublished changes');
    }),
  ));

test('web builder switches a tool on, removes a file and publishes a new version', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      expect(play.root.get(tool('Ledger')).attrs?.['aria-checked']).toBe('false');
      yield* play.click(tool('Ledger'));
      expect(play.root.get(tool('Ledger')).attrs?.['aria-checked']).toBe('true');
      expect(play.root.text()).toContain('4 of 5 on');
      expect(play.root.text()).toContain('Unpublished changes');

      yield* play.click(button('Remove Opening hours by clinic.csv'));
      expect(play.root.text()).toContain('Opening hours by clinic.csv removed.');
      expect(play.root.all(HtmlLocator.role('listitem'))).toHaveLength(6);

      yield* play.click(button('Publish'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Version 4 is live');
      expect(play.root.text()).toContain('Front desk team, version 4');
    }),
  ));

test('web builder answers on the Test tab from what is switched on', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(tab('Test'));
      expect(play.root.text()).toContain('what a patient would ask');

      yield* play.click(button('Can I get my deposit back?'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('I need Ledger to answer that');

      yield* play.click(tab('Configure'));
      yield* play.click(tool('Ledger'));
      yield* play.click(tab('Test'));
      const ask = HtmlLocator.role('textbox', { name: 'Message Booking helper' });
      yield* play.fire(ask, 'input', { value: 'Can I get my deposit back?' });
      yield* play.fire(HtmlLocator.role('form', { name: 'Ask the agent' }), 'submit', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Used Ledger');
      expect(play.root.text()).toContain('Your $40 deposit was paid on 2 November.');
    }),
  ));

test('web builder stops an answer before it is written', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(tab('Test'));
      yield* play.click(button('Is Mill Lane open on Saturday?'));
      yield* play.click(button('Stop the answer'));
      expect(play.root.text()).toContain('Stopped before it answered.');
      expect(() => play.root.get(button('Stop the answer'))).toThrow();
    }),
  ));
