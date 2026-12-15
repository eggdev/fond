import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockRolesPermissions } from '@/src/gallery-block-roles-permissions';

const Demo = Html.component({
  name: 'BlockRolesPermissionsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockRolesPermissions(h)['block-roles-permissions'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web roles and permissions toggles cells, folds groups, and saves changes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Roles and permissions');
      expect(play.root.text()).toContain('Harbour Street, 13 members across 5 roles');

      const cell = HtmlLocator.role('checkbox', { name: 'Issue refunds, Admin' });
      expect(play.root.get(cell).attrs?.['aria-checked']).toBe('false');

      yield* play.click(cell);
      expect(play.root.get(cell).attrs?.['aria-checked']).toBe('true');
      expect(play.root.text()).toContain('unsaved change');

      yield* play.click(HtmlLocator.role('button', { name: 'Save changes' }));
      expect(play.root.text()).toContain('Permissions saved.');

      yield* play.click(HtmlLocator.role('button', { name: 'Bookings, 4 permissions' }));
      expect(play.root.text()).not.toContain('View the schedule');
    }),
  ));
