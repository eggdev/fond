import { expect, test } from 'bun:test';

import * as BlockAgentRunData from '@repo/design-system/ui/block-agent-run-data';
import { agentRun } from '@repo/design-system/ui/web/block-agent-run';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAgentRun } from '@/src/gallery-block-agent-run';

const Demo = Html.component({
  name: 'BlockAgentRunTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentRun(h)['block-agent-run'](),
});

const Fast = Html.component({
  name: 'BlockAgentRunFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => agentRun(h, { key: 'fast', beatMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web run starts working, stops on the action button and starts again', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Offer a waitlist when a clinic day is full');
      expect(play.root.text()).toContain('Working');
      yield* play.click(button('Stop the run'));
      expect(play.root.text()).toContain('Stopped. Nothing was written.');
      yield* play.click(button('Start again'));
      expect(play.root.text()).toContain('Working');
      expect(play.root.get(button('Stop the run'))).toBeDefined();
    }),
  ));

test('web run waits for approval, shows the diff and writes the files once approved', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Waiting for you');
      expect(play.root.text()).toContain('Larch wants to write 2 files.');
      expect(play.root.text()).toContain('joinWaitlist');

      yield* play.click(HtmlLocator.role('radio', { name: /^day-picker\.tsx/u }));
      expect(play.root.text()).toContain('src/booking/day-picker.tsx');
      expect(play.root.text()).toContain('Join the waitlist');

      yield* play.click(button('Approve and write'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Ran 8 steps in 8s');
      expect(play.root.text()).toContain('18 of 18');
      yield* play.click(button('Ran 8 steps in 8s'));
      expect(play.root.text()).toContain('Checked types and lint, 0.6s');
    }),
  ));

test('web run opens a step, rejects a change and opens a pull request', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* TestHost.settle;
      const planned = button(/^Planned/u);
      yield* play.click(planned);
      expect(play.root.text()).toContain('Find where full days are decided.');
      yield* play.click(button('Reject'));
      expect(play.root.text()).toContain('Change rejected. Nothing was written.');

      yield* play.click(button('Start again'));
      yield* TestHost.settle;
      yield* play.click(button('Approve and write'));
      yield* TestHost.settle;
      yield* play.click(button('Open pull request'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Pull request 612 is open');
    }),
  ));

test('web run says what was written when it ends early', () => {
  expect(BlockAgentRunData.stoppedLine('stopped', false)).toBe('Stopped. Nothing was written.');
  expect(BlockAgentRunData.stoppedLine('stopped', true)).toBe(
    'Stopped. The files are already saved.',
  );
  expect(BlockAgentRunData.stoppedLine('rejected', false)).toBe(
    'Change rejected. Nothing was written.',
  );
});
