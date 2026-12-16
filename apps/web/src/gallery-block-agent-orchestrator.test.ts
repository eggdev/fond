import { expect, test } from 'bun:test';

import { agentOrchestrator } from '@repo/design-system/ui/web/block-agent-orchestrator';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAgentOrchestrator } from '@/src/gallery-block-agent-orchestrator';

const Demo = Html.component({
  name: 'BlockAgentOrchestratorTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentOrchestrator(h)['block-agent-orchestrator'](),
});

const Fast = Html.component({
  name: 'BlockAgentOrchestratorFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => agentOrchestrator(h, { key: 'fast', beatMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web orchestrator opens idle, picks the worker limit and expands a worker', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain(
        'Prepare the winter flu clinic at all five Fernhill sites',
      );
      expect(play.root.text()).toContain('Ready to plan');
      expect(play.root.text()).toContain('up to 2 workers at once');

      yield* play.click(HtmlLocator.label('4'));
      expect(play.root.text()).toContain('up to 4 workers at once');

      const toggle = HtmlLocator.role('button', {
        name: /^Check vaccine stock at each site, Waiting/u,
      });
      expect(play.root.get(toggle).attrs?.['aria-expanded']).toBe('false');
      yield* play.click(toggle);
      expect(play.root.get(toggle).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('Reading stock counts');
    }),
  ));

test('web orchestrator runs the plan, the workers and the merge to a summary', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Run' }));
      expect(play.root.text()).toContain('Merged summary');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Merged summary');
      expect(play.root.text()).toMatch(/Done in \d+s/u);
      expect(play.root.text()).toContain('1,840 invitations queued for Monday morning.');
      expect(play.root.get(HtmlLocator.role('button', { name: 'Run again' }))).toBeDefined();
    }),
  ));
