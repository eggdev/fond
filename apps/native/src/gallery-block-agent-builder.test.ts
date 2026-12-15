import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { agentBuilder } from '@repo/design-system/ui/native/block-agent-builder';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Inner = Native.component({
  name: 'NativeBuilderInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => agentBuilder(h, { key: 'builder', beatMs: 0 }),
});
const Root = Native.component({
  name: 'NativeBuilderTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

const exact = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native builder edits the agent, switches a tool on, adds a file and publishes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Booking helper');
      expect(play.root.text()).toContain('3 of 5 on');
      expect(play.root.text()).toContain('Version 3 is live');

      yield* play.fire(exact('Rename the agent'), 'press');
      yield* play.fire(exact('Agent name'), 'input', { value: 'Intake helper' });
      yield* play.fire(exact('Agent name'), 'submit', {});
      expect(play.root.text()).toContain('Intake helper');

      yield* play.fire(labelled('Ledger:'), 'change', { checked: true });
      expect(play.root.text()).toContain('4 of 5 on');
      expect(play.root.text()).toContain('Unpublished changes');

      yield* play.fire(exact('Add file'), 'press');
      expect(play.root.text()).toContain('Visit reminders.docx');
      yield* play.fire(exact('Remove Visit reminders.docx'), 'press');
      expect(play.root.text()).not.toContain('46 KB');

      yield* play.fire(exact('Publish'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Version 4 is live');
    }),
  ));

test('native builder answers on the Test tab from what is switched on', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(exact('Test'), 'press');
      expect(play.root.text()).toContain('what a patient would ask');
      yield* play.fire(exact('Can I get my deposit back?'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('I need Ledger to answer that');

      yield* play.fire(exact('Configure'), 'press');
      yield* play.fire(labelled('Ledger:'), 'change', { checked: true });
      yield* play.fire(exact('Test'), 'press');
      yield* play.fire(exact('Message Booking helper'), 'input', {
        value: 'Can I get my deposit back?',
      });
      yield* play.fire(exact('Send'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Used Ledger');
      expect(play.root.text()).toContain('Your $40 deposit was paid on 2 November.');
    }),
  ));
