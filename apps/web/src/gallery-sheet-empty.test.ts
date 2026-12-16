import { expect, test } from 'bun:test';

import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryOverlays } from '@/src/gallery-overlays';
import { gallerySamples } from '@/src/gallery-samples';

const Pressed = UiSchema.TaggedEnum({ Pressed: {} });
const Root = Html.component({ name: 'SheetEmptyTest', model: Schema.Null, message: Pressed }).make({
  init: () => null,
  update: { Pressed: ($) => $.model },
  view: (h) =>
    h.div.children(
      galleryOverlays(h).sheet(),
      gallerySamples(h, Pressed.Pressed(), false, () => Pressed.Pressed())['empty-state'](),
    ),
});

const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(TestHost.layer())));

test('a sheet in its pane draws in place, small, and ignores the backdrop', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Open in pane' }));
      const sheet = play.root.get(HtmlLocator.role('dialog', { name: 'Filters' }));
      expect(sheet.attrs?.['aria-modal']).not.toBe('true');
      const portal = play.root.get(Locator.attr('data-dialog-portal'));
      expect(portal.attrs?.['popover']).toBeUndefined();
      yield* play.click(Locator.attr('data-dialog-backdrop'));
      yield* play.expect(HtmlLocator.role('dialog', { name: 'Filters' })).toExist();
      yield* play.click(HtmlLocator.role('button', { name: 'Apply filters' }));
      yield* play.expect(HtmlLocator.role('dialog', { name: 'Filters' })).toBeAbsent();
    }),
  ));

test('an empty state is a status, and an error one is an alert with a heading', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      const statuses = Locator.all(play.root.container, Locator.attr('role', 'status'));
      expect(statuses.map((node) => Locator.textOf(node))).toContain(
        'Nothing hereThis list has no items.',
      );
      const alert = play.root.get(Locator.attr('role', 'alert'));
      expect(Locator.textOf(alert)).toContain('Files did not load');
      yield* play
        .expect(HtmlLocator.role('heading', { name: 'Files did not load', level: 3 }))
        .toExist();
      yield* play.expect(HtmlLocator.role('button', { name: 'Retry' })).toExist();
    }),
  ));

const BareError = Html.component({
  name: 'BareErrorTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.div.children(emptyState(h, { tone: 'error', title: 'Notes did not load' })),
});

test('an error empty state with no icon of its own still draws the alert icon', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(BareError, {});
      const alert = play.root.get(Locator.attr('role', 'alert'));
      expect(Locator.elements(alert).some((node) => node.tag === 'svg')).toBe(true);
    }),
  ));
