import * as Native from '@effect/ui-native/Native';
import * as GalleryPagination from '@repo/application/ui/gallery-pagination';
import * as Pagination from '@repo/design-system/ui/native/pagination';
import { pagination } from '@repo/design-system/ui/native/styles/pagination';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const go = (value: number) => GalleryPagination.PaginationDemoMessage.WentTo({ page: value });
const Demo = Native.component({
  ...GalleryPagination.paginationGallerySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryPagination.paginationGalleryState,
  view: (h, { page }) =>
    h.view.style({ flexDirection: 'column', gap: 24 }).children(
      Pagination.pagination(h).children(
        Pagination.paginationContent(h).children(
          Pagination.paginationItem(h)
            .key('previous')
            .children(
              Pagination.paginationPrevious(h, {
                href: GalleryPagination.pageHref(page - 1),
                onPress: go(page - 1),
              }),
            ),
          ...[1, 2, 3].map((value) =>
            Pagination.paginationItem(h)
              .key(`page-${value}`)
              .children(
                Pagination.paginationLink(h, {
                  href: GalleryPagination.pageHref(value),
                  label: String(value),
                  isActive: value === page,
                  onPress: go(value),
                }).children(String(value)),
              ),
          ),
          Pagination.paginationItem(h).key('ellipsis').children(Pagination.paginationEllipsis(h)),
          Pagination.paginationItem(h)
            .key('page-5')
            .children(
              Pagination.paginationLink(h, {
                href: GalleryPagination.pageHref(5),
                label: '5',
                isActive: page === 5,
                onPress: go(5),
              }).children('5'),
            ),
          Pagination.paginationItem(h)
            .key('next')
            .children(
              Pagination.paginationNext(h, {
                href: GalleryPagination.pageHref(page + 1),
                onPress: go(page + 1),
              }),
            ),
        ),
      ),
      h.text.style(pagination(h.reads.theme).summary.text).children(`Page ${page} of 5`),
      Pagination.pagination(h, { key: 'whole', count: 5, page, onPageChange: go }),
      Pagination.pagination(h, {
        key: 'results',
        count: 24,
        defaultPage: 12,
        labels: { nav: 'Results pages' },
      }),
    ),
});
export function galleryPagination<M>(h: ThemedH<M>) {
  return { pagination: () => Demo(h, { key: 'gallery-pagination' }) };
}
