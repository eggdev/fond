import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockTeamMembers } from '@/src/gallery-block-team-members';

const Inner = Native.component({
  name: 'NativeTeamMembersInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTeamMembers(h)['block-team-members'](),
});

const Root = Native.component({
  name: 'NativeTeamMembersTest',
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

test('native team members invites colleagues, filters members, and commits removal', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('8 of 10 used');

      yield* play.fire(labelled('Email addresses'), 'input', {
        value: 'alex.chen@harbourstreet.clinic,',
      });
      yield* play.fire(labelled('Send invites'), 'press');
      expect(play.root.text()).toContain('9 of 10 used');

      yield* play.fire(labelled('Search members'), 'input', { value: 'Priya' });
      expect(play.root.text()).toContain('Priya Raman');
      expect(play.root.text()).not.toContain('Tomas Lindqvist');

      yield* play.fire(labelled('Search members'), 'input', { value: '' });
      yield* play.fire(labelled('Remove Tomas Lindqvist'), 'press');
      expect(play.root.text()).toContain('Removing in a moment');
      yield* TestClock.adjust('5000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Tomas Lindqvist');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
