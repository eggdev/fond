import { expect, test } from 'bun:test';

import { ixPagination } from '@repo/design-system/ui/web/ix-pagination';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryIxNavSteps } from '@/src/gallery-ix-nav-steps';

const SegmentedGallery = Html.component({
  name: 'IxSegmentedGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxNavSteps(h)['ix-segmented-control'](),
});

const PaginationGallery = Html.component({
  name: 'IxPaginationGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxNavSteps(h)['ix-pagination'](),
});

const SinglePagination = Html.component({
  name: 'IxSinglePaginationTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => ixPagination(h, { key: 'single', label: 'Pages', count: 3, defaultPage: 1 }),
});

const WizardGallery = Html.component({
  name: 'IxWizardGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxNavSteps(h)['ix-wizard-steps'](),
});

test('web ix-segmented-control selects segments, skips disabled options, and supports arrow keys', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(SegmentedGallery, {});
        yield* play.expect(HtmlLocator.role('radiogroup', { name: 'Range' })).toExist();
        yield* play.expect(HtmlLocator.role('radiogroup', { name: 'Layout' })).toExist();

        expect(
          play.root.get(HtmlLocator.role('radio', { name: 'Week' })).attrs?.['aria-checked'],
        ).toBe('true');
        expect(
          play.root.get(HtmlLocator.role('radio', { name: 'Board' })).attrs?.['aria-disabled'],
        ).toBe('true');
        expect(play.root.text()).toContain('Layout: list');

        yield* play.click(HtmlLocator.role('radio', { name: 'Board' }));
        expect(play.root.text()).toContain('Layout: list');

        yield* play.click(HtmlLocator.role('radio', { name: 'Grid' }));
        expect(play.root.text()).toContain('Layout: grid');
        expect(
          play.root.get(HtmlLocator.role('radio', { name: 'Grid' })).attrs?.['aria-checked'],
        ).toBe('true');

        yield* play.keydown(HtmlLocator.role('radio', { name: 'Grid' }), 'ArrowRight');
        expect(play.root.text()).toContain('Layout: map');
        expect(
          play.root.get(HtmlLocator.role('radio', { name: 'Map' })).attrs?.['aria-checked'],
        ).toBe('true');

        yield* play.keydown(HtmlLocator.role('radio', { name: 'Map' }), 'Home');
        expect(play.root.text()).toContain('Layout: list');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('web ix-pagination steps between pages and enforces disabled bounds', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const galleryPlay = yield* HtmlPlay.make(PaginationGallery, {});
        yield* galleryPlay
          .expect(HtmlLocator.role('navigation', { name: 'Results pages' }))
          .toExist();
        yield* galleryPlay.expect(HtmlLocator.role('navigation', { name: 'Wide pages' })).toExist();
        expect(galleryPlay.root.text()).toContain('…');

        const play = yield* HtmlPlay.make(SinglePagination, {});
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Previous page' })).attrs?.[
            'aria-disabled'
          ],
        ).toBe('true');
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Page 1' })).attrs?.['aria-current'],
        ).toBe('page');

        yield* play.click(HtmlLocator.role('button', { name: 'Next page' }));
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Page 2' })).attrs?.['aria-current'],
        ).toBe('page');
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Previous page' })).attrs?.[
            'aria-disabled'
          ],
        ).toBe('false');

        yield* play.click(HtmlLocator.role('button', { name: 'Page 3' }));
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Page 3' })).attrs?.['aria-current'],
        ).toBe('page');
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Next page' })).attrs?.['aria-disabled'],
        ).toBe('true');

        yield* play.click(HtmlLocator.role('button', { name: 'Next page' }));
        yield* play.expectIgnored();
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Page 3' })).attrs?.['aria-current'],
        ).toBe('page');

        yield* play.click(HtmlLocator.role('button', { name: 'Previous page' }));
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Page 2' })).attrs?.['aria-current'],
        ).toBe('page');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('web ix-wizard-steps advances, jumps to reached steps, completes, and steps back', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(WizardGallery, {});
        expect(play.root.text()).toContain('Create your account with a work email.');
        expect(play.root.all(HtmlLocator.role('button', { name: 'Back' }))).toHaveLength(0);

        yield* play.click(HtmlLocator.role('button', { name: 'Next' }));
        expect(play.root.text()).toContain('Add your name and a photo.');
        yield* play.expect(HtmlLocator.role('button', { name: 'Back' })).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Next' }));
        expect(play.root.text()).toContain('Invite the people you work with.');

        yield* play.click(HtmlLocator.role('button', { name: 'Step 1 of 4: Account' }));
        expect(play.root.text()).toContain('Create your account with a work email.');

        yield* play.click(HtmlLocator.role('button', { name: 'Step 3 of 4: Team' }));
        expect(play.root.text()).toContain('Invite the people you work with.');

        yield* play.click(HtmlLocator.role('button', { name: 'Next' }));
        expect(play.root.text()).toContain('Review everything and finish.');
        yield* play.expect(HtmlLocator.role('button', { name: 'Finish' })).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Finish' }));
        expect(play.root.text()).toContain('All set');
        expect(play.root.all(HtmlLocator.role('button', { name: 'Finish' }))).toHaveLength(0);

        yield* play.click(HtmlLocator.role('button', { name: 'Back' }));
        expect(play.root.text()).toContain('Invite the people you work with.');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
