import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Pagination from '@repo/design-system/ui/native/pagination';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryPagination } from '@/src/gallery-pagination';

/** The first control with this name: the gallery page draws the parts sample before the whole one. */
const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root)
      .filter((node) => node.props?.['accessibilityLabel'] === label)
      .slice(0, 1),
  );

const Message = UiSchema.TaggedEnum({ Go: { page: Schema.Number } });
const Samples = Native.component({
  name: 'PaginationSamples',
  model: Schema.Struct({ page: Schema.Number }),
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ page: 1 }),
  update: { Go: ($, { page }) => $.evolve({ page }) },
  view: (h, { page }) =>
    h.view.children(
      Pagination.pagination(h).children(
        Pagination.paginationContent(h).children(
          Pagination.paginationItem(h).children(
            Pagination.paginationPrevious(h, {
              disabled: page === 1,
              onPress: Message.Go({ page: page - 1 }),
            }),
          ),
          ...[1, 2, 3].map((value) =>
            Pagination.paginationItem(h).children(
              Pagination.paginationLink(h, {
                label: String(value),
                isActive: page === value,
                onPress: Message.Go({ page: value }),
              }).children(String(value)),
            ),
          ),
          Pagination.paginationItem(h).children(
            Pagination.paginationNext(h, {
              disabled: page === 3,
              onPress: Message.Go({ page: page + 1 }),
            }),
          ),
        ),
      ),
      h.text.children(`Page ${page}`),
    ),
});
const Root = Native.component({
  name: 'PaginationRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});
const GallerySamples = Native.component({
  name: 'PaginationGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryPagination(h).pagination(),
});
const GalleryRoot = Native.component({
  name: 'PaginationGalleryRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => GallerySamples(h, {}) }),
});

test('native pagination gallery exposes list, current page, and disabled state', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(GalleryRoot, {});
      yield* play.expect(Locator.text('Page 2 of 5')).toExist();
      expect(play.root.get(labelled('2')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
      expect(
        play.root.get(labelled('Go to previous page')).props?.['accessibilityState'],
      ).toMatchObject({ disabled: false });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('native pagination changes page and disables previous at the first page', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.expect(Locator.text('Page 1')).toExist();
      expect(
        play.root.get(labelled('Go to previous page')).props?.['accessibilityState'],
      ).toMatchObject({ disabled: true });
      yield* play.fire(labelled('Go to next page'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Page 2')).toExist();
      yield* play.fire(labelled('Go to previous page'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Page 1')).toExist();
      expect(
        play.root.get(labelled('Go to previous page')).props?.['accessibilityState'],
      ).toMatchObject({ disabled: true });
      yield* play.fire(labelled('Go to next page'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Go to next page'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Page 3')).toExist();
      expect(
        play.root.get(labelled('Go to next page')).props?.['accessibilityState'],
      ).toMatchObject({
        disabled: true,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('native pagination gallery steps through pages and stays inside the first and last', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(GalleryRoot, {});
      yield* play.fire(labelled('3'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Page 3 of 5')).toExist();
      yield* play.fire(labelled('Go to next page'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Page 4 of 5')).toExist();
      yield* play.fire(labelled('5'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Page 5 of 5')).toExist();
      expect(play.root.get(labelled('5')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
      yield* play.fire(labelled('Go to next page'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Page 5 of 5')).toExist();
      yield* play.fire(labelled('1'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Go to previous page'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Page 1 of 5')).toExist();
      expect(
        play.root.get(labelled('Go to previous page')).props?.['accessibilityState'],
      ).toMatchObject({ disabled: false });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
