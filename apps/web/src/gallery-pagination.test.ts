import { expect, test } from 'bun:test';

import * as Pagination from '@repo/design-system/ui/web/pagination';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryPagination } from '@/src/gallery-pagination';

const Message = UiSchema.TaggedEnum({ Go: { page: Schema.Number } });
const Root = Html.component({
  name: 'PaginationTest',
  model: Schema.Struct({ page: Schema.Number }),
  message: Message,
}).make({
  init: () => ({ page: 1 }),
  update: { Go: ($, { page }) => $.evolve({ page }) },
  view: (h, { page }) =>
    h.div.children(
      Pagination.pagination(h).children(
        Pagination.paginationContent(h).children(
          Pagination.paginationItem(h).children(
            Pagination.paginationPrevious(h, {
              href: '#',
              disabled: page === 1,
              onPress: Message.Go({ page: page - 1 }),
            }),
          ),
          ...[1, 2, 3].map((value) =>
            Pagination.paginationItem(h).children(
              Pagination.paginationLink(h, {
                href: '#',
                label: String(value),
                isActive: page === value,
                onPress: Message.Go({ page: value }),
              }).children(String(value)),
            ),
          ),
          Pagination.paginationItem(h).children(
            Pagination.paginationNext(h, {
              href: '#',
              disabled: page === 3,
              onPress: Message.Go({ page: page + 1 }),
            }),
          ),
        ),
      ),
      h.p.children(`Page ${page}`),
    ),
});
const Gallery = Html.component({
  name: 'PaginationGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryPagination(h).pagination(),
});

test('web pagination gallery has semantic page links and current-page state', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        yield* play.expect(HtmlLocator.role('navigation', { name: 'pagination' })).toExist();
        yield* play.expect(HtmlLocator.role('link', { name: '2' })).toExist();
        expect(play.root.text()).toContain('Page 2 of 5');
        expect(play.root.get(HtmlLocator.role('link', { name: '2' })).attrs?.['aria-current']).toBe(
          'page',
        );
        expect(play.root.get(HtmlLocator.role('link', { name: '3' })).attrs?.['href']).toBe(
          '?page=3',
        );
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web pagination changes pages and disables the previous link at the first page', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        yield* play.click(HtmlLocator.role('link', { name: '2' }));
        expect(play.root.text()).toContain('Page 2');
        yield* play.click(HtmlLocator.role('link', { name: 'Go to previous page' }));
        expect(play.root.text()).toContain('Page 1');
        const previous = play.root.get(HtmlLocator.role('link', { name: 'Go to previous page' }));
        expect(previous.attrs?.['aria-disabled']).toBe('true');
        expect(previous.attrs?.['href']).toBeUndefined();
        yield* play.click(HtmlLocator.role('link', { name: '2' }));
        yield* play.click(HtmlLocator.role('link', { name: '3' }));
        expect(play.root.text()).toContain('Page 3');
        const next = play.root.get(HtmlLocator.role('link', { name: 'Go to next page' }));
        expect(next.attrs?.['aria-disabled']).toBe('true');
        expect(next.attrs?.['href']).toBeUndefined();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('web pagination gallery steps through pages and stays inside the first and last', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        const current = () => play.root.text();
        yield* play.click(HtmlLocator.role('link', { name: '3' }));
        expect(current()).toContain('Page 3 of 5');
        yield* play.click(HtmlLocator.role('link', { name: 'Go to next page' }));
        expect(current()).toContain('Page 4 of 5');
        yield* play.click(HtmlLocator.role('link', { name: '5' }));
        expect(current()).toContain('Page 5 of 5');
        expect(play.root.get(HtmlLocator.role('link', { name: '5' })).attrs?.['aria-current']).toBe(
          'page',
        );
        yield* play.click(HtmlLocator.role('link', { name: 'Go to next page' }));
        expect(current()).toContain('Page 5 of 5');
        yield* play.click(HtmlLocator.role('link', { name: '1' }));
        yield* play.click(HtmlLocator.role('link', { name: 'Go to previous page' }));
        expect(current()).toContain('Page 1 of 5');
        expect(
          play.root.get(HtmlLocator.role('link', { name: 'Go to previous page' })).attrs?.[
            'aria-disabled'
          ],
        ).toBeUndefined();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

const Whole = Html.component({
  name: 'WholePaginationTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryPagination(h).pagination(),
});

test('a whole pagination draws the range with gaps and keeps its page inside', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Whole, {});
        const results = HtmlLocator.role('navigation', { name: 'Results pages' });
        yield* play.expect(results).toExist();
        const current = Locator.inside(results, HtmlLocator.role('button', { name: 'Page 12' }));
        expect(play.root.get(current).attrs?.['aria-current']).toBe('page');
        yield* play.click(
          Locator.inside(results, HtmlLocator.role('button', { name: 'Go to next page' })),
        );
        expect(
          play.root.get(Locator.inside(results, HtmlLocator.role('button', { name: 'Page 13' })))
            .attrs?.['aria-current'],
        ).toBe('page');
        yield* play.click(Locator.inside(results, HtmlLocator.role('button', { name: 'Page 24' })));
        yield* play
          .expect(Locator.inside(results, HtmlLocator.role('button', { name: 'Go to next page' })))
          .toBeDisabled();
        yield* play
          .expect(Locator.inside(results, HtmlLocator.role('button', { name: 'Page 21' })))
          .toExist();
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  ));

test('a controlled whole pagination asks its parent and follows the page it gets', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Whole, {});
        const whole = HtmlLocator.role('navigation', { name: 'Pagination' });
        yield* play.click(Locator.inside(whole, HtmlLocator.role('button', { name: 'Page 4' })));
        expect(play.root.text()).toContain('Page 4 of 5');
        expect(
          play.root.get(Locator.inside(whole, HtmlLocator.role('button', { name: 'Page 4' })))
            .attrs?.['aria-current'],
        ).toBe('page');
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  ));
