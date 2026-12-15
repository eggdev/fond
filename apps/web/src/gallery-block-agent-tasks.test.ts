import { expect, test } from 'bun:test';

import { agentTasks } from '@repo/design-system/ui/web/block-agent-tasks';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAgentTasks } from '@/src/gallery-block-agent-tasks';

const Demo = Html.component({
  name: 'BlockAgentTasksTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentTasks(h)['block-agent-tasks'](),
});

const Fast = Html.component({
  name: 'BlockAgentTasksFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => agentTasks(h, { key: 'fast', beatMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web tasks cancels a running task', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Background tasks');
      expect(play.root.text()).toContain('Running the tests');
      yield* play.click(button('Cancel: Send a text reminder 24 hours before each visit'));
      expect(play.root.text()).toContain('Cancelled before it finished');
      expect(play.root.text()).toContain('Task cancelled.');
    }),
  ));

test('web tasks starts a task from the draft, and the agent finishes it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('0 running, 2 ready for review, 1 merged');
      const draft = HtmlLocator.label('Describe a task for the agent');
      yield* play.fire(draft, 'input', { value: 'add a cancel link to the email' });
      yield* play.click(button('Start'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Add a cancel link to the email');
      expect(play.root.text()).toContain('Started: Add a cancel link to the email.');
      expect(
        play.root.get(button('Create pull request: Add a cancel link to the email')),
      ).toBeDefined();
      expect(play.root.text()).toContain('0 running, 3 ready for review, 1 merged');
    }),
  ));

test('web tasks opens a pull request, merges it and filters the list', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* TestHost.settle;
      yield* play.click(
        button('Create pull request: Let practitioners block out lunch on the rota'),
      );
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Pull request 608 open');
      yield* play.click(button('Merge pull request 608'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Merged as pull request 608');

      yield* play.click(HtmlLocator.role('radio', { name: /^Merged/u }));
      expect(play.root.text()).toContain('Fix the double booking when two rooms share a slot');
      expect(play.root.text()).not.toContain('Send a text reminder');
    }),
  ));

test('web tasks opens the steps of a task', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* TestHost.settle;
      yield* play.click(button('Steps for Let practitioners block out lunch on the rota'));
      expect(play.root.text()).toContain('Planning the change');
      expect(play.root.text()).toContain(', done');
    }),
  ));
