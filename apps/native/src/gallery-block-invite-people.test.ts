import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockInvitePeople } from '@/src/gallery-block-invite-people';

const Inner = Native.component({
  name: 'NativeInvitePeopleInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockInvitePeople(h)['block-invite-people'](),
});

const Root = Native.component({
  name: 'NativeInvitePeopleTest',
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

test('native invite people pastes sample list, removes invalid address, and sends invites', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Invite to Harbour Street');
      expect(play.root.text()).toContain('9of 12 seats');

      yield* play.fire(labelled('Paste a sample list'), 'press');
      expect(play.root.text()).toContain('ruth.okeke@thequay.clinic');
      expect(play.root.text()).toContain('1 over the plan');

      yield* play.fire(labelled('Remove maya@@milllane.clinic'), 'press');
      expect(play.root.text()).not.toContain('1 over the plan');

      yield* play.fire(labelled('Send 3 invites'), 'press');
      expect(play.root.text()).toContain('3 invites sent.');
      expect(play.root.text()).toContain('Pending 4');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
