import { expect, test } from 'bun:test';

import * as IxHideOnScrollState from '@repo/design-system/ui/ix-hide-on-scroll-state';
import * as IxScrollSpyState from '@repo/design-system/ui/ix-scroll-spy-state';
import * as IxStickyHeaderState from '@repo/design-system/ui/ix-sticky-header-state';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxScroll } from '@/src/gallery-ix-scroll';

const route = (name: 'ix-scroll-spy' | 'ix-sticky-header' | 'ix-hide-on-scroll') =>
  Html.component({
    name: `GalleryIxScrollTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxScroll(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ix-scroll-spy renders accessible section links and updates active section on click', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-scroll-spy'), {});
      const nav = play.root.get(HtmlLocator.role('navigation', { name: 'On this page' }));
      expect(nav.attrs?.['aria-label']).toBe('On this page');

      const overview = play.root.get(HtmlLocator.role('link', { name: /Overview/u }));
      expect(overview.attrs?.['aria-current']).toBe('location');
      expect(play.root.text()).toContain('Active: spy-overview');

      yield* play.click(HtmlLocator.role('link', { name: /Pricing/u }));
      expect(
        play.root.get(HtmlLocator.role('link', { name: /Pricing/u })).attrs?.['aria-current'],
      ).toBe('location');
      expect(
        play.root.get(HtmlLocator.role('link', { name: /Overview/u })).attrs?.['aria-current'],
      ).toBeUndefined();
      expect(play.root.text()).toContain('Active: spy-pricing');

      const line = IxScrollSpyState.ixScrollSpyReadingLine(0, 300, 150, 600, 24);
      expect(
        IxScrollSpyState.ixScrollSpyActiveSection(
          [
            { id: 'spy-overview', top: -150 },
            { id: 'spy-features', top: 60 },
            { id: 'spy-pricing', top: 280 },
          ],
          line,
          false,
        ),
      ).toBe('spy-features');
      expect(IxScrollSpyState.ixScrollSpyScrollTarget(240, 300, 600, 24)).toBeGreaterThan(0);
    }),
  ));

test('web ix-sticky-header renders accessible region, heading, and condenses past scroll threshold', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-sticky-header'), {});
      const region = play.root.get(HtmlLocator.role('region', { name: 'Inspection notes' }));
      expect(region.attrs?.['tabindex']).toBe('0');
      expect(play.root.text()).toContain('Building A, level 3');

      const header = Locator.make('sticky header', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-condensed'] !== undefined),
      );
      expect(play.root.get(header).attrs?.['data-condensed']).toBe('false');

      const { tall, travel, range } = IxStickyHeaderState.stickyHeaderMetrics(68, 48);
      const start = IxStickyHeaderState.stickyHeaderFrame(
        IxStickyHeaderState.condenseProgress(0, range),
        tall,
        travel,
      );
      const end = IxStickyHeaderState.stickyHeaderFrame(
        IxStickyHeaderState.condenseProgress(range, range),
        tall,
        travel,
      );
      expect(start.condensed).toBe(false);
      expect(start.edgeOpacity).toBe(0);
      expect(start.bigOpacity).toBe(1);
      expect(end.condensed).toBe(true);
      expect(end.edgeOpacity).toBe(1);
      expect(end.smallOpacity).toBe(1);
    }),
  ));

test('web ix-hide-on-scroll renders bar, region, and hides/reveals by scroll direction', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-hide-on-scroll'), {});
      const region = play.root.get(HtmlLocator.role('region', { name: 'Inspection notes' }));
      expect(region.attrs?.['tabindex']).toBe('0');
      expect(play.root.get(HtmlLocator.role('button', { name: 'Filter' }))).toBeDefined();

      const bar = Locator.make('hide bar', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-hidden'] !== undefined),
      );
      expect(play.root.get(bar).attrs?.['data-hidden']).toBe('false');

      const props = { hideAfter: 14, revealAfter: 10, topGuard: 24, pinned: false };
      let state = { hidden: false, atTop: true, focusWithin: false, lastY: 0, accum: 0 };
      state = IxHideOnScrollState.stepIxHideOnScroll(state, props, {
        scrollTop: 30,
        maxScroll: 500,
      });
      expect(state.atTop).toBe(false);
      expect(state.hidden).toBe(true);
      state = IxHideOnScrollState.stepIxHideOnScroll(state, props, {
        scrollTop: 15,
        maxScroll: 500,
      });
      expect(state.atTop).toBe(true);
      expect(state.hidden).toBe(false);
      state = IxHideOnScrollState.stepIxHideOnScroll(state, props, {
        scrollTop: 60,
        maxScroll: 500,
      });
      expect(state.hidden).toBe(true);
      state = IxHideOnScrollState.stepIxHideOnScroll(state, props, {
        scrollTop: 48,
        maxScroll: 500,
      });
      expect(state.hidden).toBe(false);
    }),
  ));
