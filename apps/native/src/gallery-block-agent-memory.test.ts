import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { agentMemory } from '@repo/design-system/ui/native/block-agent-memory';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const wordMs = 0;

const Inner = Native.component({
  name: 'NativeMemoryInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => agentMemory(h, { key: 'memory', wordMs }),
});
const Root = Native.component({
  name: 'NativeMemoryTest',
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

test('native memory filters, searches, edits, forgets and undoes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('What Fern remembers');
      expect(play.root.text()).toContain('25%');

      yield* play.fire(labelled('Work, 2'), 'press');
      expect(play.root.text()).toContain('Runs the front desk');
      expect(play.root.text()).not.toContain('Prefers short replies');
      yield* play.fire(labelled('All, 7'), 'press');

      yield* play.fire(labelled('Search'), 'press');
      yield* play.fire(labelled('Search notes'), 'input', { value: 'knee' });
      expect(play.root.text()).toContain('Dr. Amara Osei');
      expect(play.root.text()).not.toContain('Prefers short replies');
      yield* play.fire(labelled('Search notes'), 'input', { value: 'zzz' });
      expect(play.root.text()).toContain('No notes match.');
      yield* play.fire(labelled('Close search'), 'press');
      expect(play.root.text()).toContain('Prefers short replies');

      yield* play.fire(labelled('Edit note: Room 3'), 'press');
      yield* play.fire(exact('Edit note'), 'input', {
        value: 'Room 3 is kept free on Tuesdays.',
      });
      yield* play.fire(exact('Save'), 'press');
      expect(play.root.text()).toContain('Updated: Room 3 is kept free on Tuesdays.');

      yield* play.fire(labelled('Forget note: Room 3'), 'press');
      expect(play.root.text()).toContain('Forgot: Room 3 is kept free on Tuesdays.');
      expect(play.root.text()).toContain('21%');
      yield* play.fire(exact('Undo'), 'press');
      expect(play.root.text()).toContain('Restored: Room 3 is kept free on Tuesdays.');
    }),
  ));

test('native memory adds a note and writes the suggested note until it is saved', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('A note for Fern to remember'), 'input', {
        value: 'Uses the blue pen for consent forms.',
      });
      yield* play.fire(exact('Add'), 'press');
      expect(play.root.text()).toContain('Saved: Uses the blue pen for consent forms.');

      yield* play.fire(labelled("Save from today's chat"), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Saved: Books Friday follow-ups before 11 a.m.');
      expect(play.root.text()).toContain("From today's chat");
    }),
  ));
