import { expect, test } from 'bun:test';

import { agentRoutines } from '@repo/design-system/ui/web/block-agent-routines';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAgentRoutines } from '@/src/gallery-block-agent-routines';

const Demo = Html.component({
  name: 'BlockAgentRoutinesTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentRoutines(h)['block-agent-routines'](),
});

const Fast = Html.component({
  name: 'BlockAgentRoutinesFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => agentRoutines(h, { key: 'fast', beatMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web routines turn a routine on, and open the editor to change when it runs', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('3 of 4 on schedule');
      expect(play.root.text()).toContain('Weekdays at 07:00, next run in 23 h 18 min');
      expect(play.root.text()).toContain('Every hour at :15, paused');

      yield* play.click(HtmlLocator.role('switch', { name: 'Room clash watch on schedule' }));
      expect(play.root.text()).toContain('4 of 4 on schedule');
      expect(play.root.text()).toContain('Room clash watch is on schedule.');

      yield* play.click(button('Weekly rota check'));
      expect(play.root.get(button('Weekly rota check')).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('Next run Fri 13 Nov, 16:00.');
      yield* play.click(HtmlLocator.label('Daily'));
      expect(play.root.text()).toContain('Every day at 16:00, next run in 8 h 18 min');
      expect(play.root.text()).toContain('Next run Tue 10 Nov, 16:00.');

      yield* play.fire(HtmlLocator.label('Name'), 'input', { value: 'Rota check' });
      expect(play.root.text()).toContain('Rota check');
      yield* play.click(button('Done'));
      expect(() => play.root.get(HtmlLocator.label('Name'))).toThrow();
    }),
  ));

test('web routines add a routine that is off and ask for a schedule', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('New routine'));
      expect(play.root.text()).toContain('New routine added. Choose when it runs.');
      expect(play.root.text()).toContain('Never run');
      expect(play.root.text()).toContain('Next run Tue 10 Nov, 09:00, once the switch is on.');
    }),
  ));

test('web routines run by hand, step by step, and Stop ends the run', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Run now: Morning no-show sweep'));
      expect(play.root.text()).toContain("Reading today's diary");
      expect(play.root.text()).toContain('Step 1 of 4');
      yield* play.click(button('Stop: Morning no-show sweep'));
      expect(play.root.text()).toContain('Morning no-show sweep stopped.');
      expect(play.root.get(button('Run now: Morning no-show sweep'))).toBeDefined();
    }),
  ));

test('web routines finish a run on their own and record it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button('Run now: Room clash watch'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Room clash watch finished.');
      expect(play.root.text()).toContain('Last run Tue 10 Nov, 07:42');
    }),
  ));
