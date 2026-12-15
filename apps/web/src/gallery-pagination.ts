import * as GalleryPagination from '@repo/application/ui/gallery-pagination';
import { pagination } from '@repo/design-system/ui/styles/pagination';
import * as Pagination from '@repo/design-system/ui/web/pagination';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({ demo: { display: 'flex', flexDirection: 'column', gap: 24 } });
const go = (value: number) => GalleryPagination.PaginationDemoMessage.WentTo({ page: value });
const Demo = Html.component(GalleryPagination.paginationGallerySpec).make({
  ...GalleryPagination.paginationGalleryState,
  view: (h, { page }) =>
    h.div.class(stylex.props(layout.demo).className).children(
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
      h.p.class(stylex.props(pagination.summary).className).children(`Page ${page} of 5`),
      Pagination.pagination(h, { key: 'whole', count: 5, page, onPageChange: go }),
      Pagination.pagination(h, {
        key: 'results',
        count: 24,
        defaultPage: 12,
        labels: { nav: 'Results pages' },
      }),
    ),
});
export function galleryPagination<M>(h: Html.H<M>) {
  return { pagination: () => Demo(h, { key: 'gallery-pagination' }) };
}
