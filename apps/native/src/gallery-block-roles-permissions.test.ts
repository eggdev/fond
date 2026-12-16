import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockRolesPermissions } from '@/src/gallery-block-roles-permissions';

const Inner = Native.component({
  name: 'NativeRolesPermissionsInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockRolesPermissions(h)['block-roles-permissions'](),
});

const Root = Native.component({
  name: 'NativeRolesPermissionsTest',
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

test('native roles and permissions toggles cells, folds groups, and saves', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Roles and permissions');

      yield* play.fire(labelled('Issue refunds, Admin'), 'press');
      expect(play.root.text()).toContain('unsaved change');

      yield* play.fire(labelled('Save changes'), 'press');
      expect(play.root.text()).toContain('Permissions saved.');

      yield* play.fire(labelled('Bookings, 4 permissions'), 'press');
      expect(play.root.text()).not.toContain('View the schedule');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
