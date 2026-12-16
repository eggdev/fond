import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { agentGallery } from '@repo/design-system/ui/native/block-agent-gallery';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const beatMs = 0;

const Inner = Native.component({
  name: 'NativeGalleryInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => agentGallery(h, { key: 'gallery', beatMs }),
});
const Root = Native.component({
  name: 'NativeGalleryTest',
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

test('native gallery filters by team, searches and clears an empty result', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Agent templates');
      expect(play.root.text()).toContain('No-show follow-up');
      expect(play.root.text()).toContain('Weekly clinic digest');

      yield* play.fire(exact('Billing'), 'press');
      expect(play.root.text()).toContain('Deposit chaser');
      expect(play.root.text()).not.toContain('No-show follow-up');
      expect(play.root.text()).toContain('2 agents.');

      yield* play.fire(exact('Search agents or apps'), 'input', { value: 'ledger zzz' });
      expect(play.root.text()).toContain('No agent matches "ledger zzz".');
      yield* play.fire(exact('Clear search and team'), 'press');
      expect(play.root.text()).toContain('No-show follow-up');
      expect(play.root.text()).toContain('8 agents.');

      yield* play.fire(exact('Search agents or apps'), 'input', { value: 'team chat' });
      expect(play.root.text()).toContain('Rota gap finder');
      expect(play.root.text()).not.toContain('Refund checker');
    }),
  ));

test('native gallery runs a sample preview to the end and closes it with Back', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(exact('Preview No-show follow-up'), 'press');
      expect(play.root.text()).toContain('Sample run');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Sent 6 texts, 4 patients rebooked');
      expect(play.root.text()).toContain('Sample run of No-show follow-up finished.');
      expect(() => play.root.get(labelled('Sent 6 texts, 4 patients rebooked, running'))).toThrow();
      play.root.get(labelled('Sent 6 texts, 4 patients rebooked, done'));

      yield* play.fire(exact('Back'), 'press');
      expect(play.root.text()).not.toContain('Sample run\n');
      play.root.get(exact('Preview No-show follow-up'));
      expect(play.root.text()).toContain('Closed.');
    }),
  ));

test('native gallery installs in two steps, shows Installed and removes it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(exact('Install Waitlist filler'), 'press');
      expect(play.root.text()).toContain('Install Waitlist filler in');
      yield* play.fire(labelled('Mill Lane'), 'press');
      expect(play.root.get(labelled('Mill Lane')).props?.['accessibilityState']).toEqual({
        checked: true,
      });
      yield* play.fire(exact('Next'), 'press');
      expect(play.root.text()).toContain('Allow access in Mill Lane');
      expect(play.root.text()).toContain('0 of 3 apps allowed');

      yield* play.fire(exact('Allow Fernhill Diary'), 'press');
      yield* TestHost.settle;
      yield* play.fire(exact('Allow Patient records'), 'press');
      yield* TestHost.settle;
      yield* play.fire(exact('Allow Front desk inbox'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('3 of 3 apps allowed');

      yield* play.fire(exact('Install'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Waitlist filler is installed in Mill Lane.');
      play.root.get(labelled('Installed in Mill Lane. Remove Waitlist filler'));

      yield* play.fire(labelled('Installed in Mill Lane. Remove Waitlist filler'), 'press');
      expect(play.root.text()).toContain('Waitlist filler removed.');
      play.root.get(exact('Install Waitlist filler'));
    }),
  ));

test('native gallery blocks Install until every app is allowed and Cancel ends the flow', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(exact('Install Refund checker'), 'press');
      yield* play.fire(exact('Next'), 'press');
      expect(play.root.get(exact('Install')).props?.['accessibilityState']).toEqual({
        disabled: true,
      });
      expect(play.root.text()).toContain('0 of 2 apps allowed');
      expect(play.root.text()).not.toContain('Installing');

      yield* play.fire(exact('Back'), 'press');
      expect(play.root.text()).toContain('Install Refund checker in');
      yield* play.fire(exact('Cancel'), 'press');
      expect(play.root.text()).not.toContain('Install Refund checker in');
      play.root.get(exact('Install Refund checker'));
    }),
  ));
