import type { IxPaginationOptions } from '@repo/design-system/ui/ix-pagination-options';
import * as IxPaginationState from '@repo/design-system/ui/ix-pagination-state';
import { ixPagination as ixPaginationStyles } from '@repo/design-system/ui/styles/ix-pagination';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixNavStepsWeb } from '@repo/design-system/ui/web/internal/ix-nav-steps.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

const IxPaginationView = Html.component(IxPaginationState.ixPaginationSpec).make({
  init: ($) => ({
    internal: IxPaginationState.clampIxPage($.props.defaultPage ?? 1, $.props.count),
    spoken: '',
  }),
  update: {
    Went: ($, { page }) => {
      const current = IxPaginationState.clampIxPage(
        $.props.page ?? $.model.internal,
        $.props.count,
      );
      const next = IxPaginationState.clampIxPage(page, $.props.count);
      if (next === current) {
        return $.model;
      }
      const spoken = `Page ${next} of ${Math.max(1, Math.trunc($.props.count))}`;
      const updated =
        $.props.page === undefined ? $.evolve({ internal: next, spoken }) : $.evolve({ spoken });
      return updated.emit(IxPaginationState.ixPaginationEvents.ChangedPage({ page: next }));
    },
  },
  parts: (p, model) => {
    const state = IxPaginationState.deriveIxPagination(p.props, model);
    return {
      ...state,
      spoken: model.spoken,
      prev: p.part('button', (button) =>
        button.on('click', () =>
          state.canPrev
            ? IxPaginationState.ixPaginationMessage.Went({ page: state.page - 1 })
            : undefined,
        ),
      ),
      next: p.part('button', (button) =>
        button.on('click', () =>
          state.canNext
            ? IxPaginationState.ixPaginationMessage.Went({ page: state.page + 1 })
            : undefined,
        ),
      ),
      pageButton: p.part('button', (button, pageNumber: number) =>
        button.on('click', IxPaginationState.ixPaginationMessage.Went({ page: pageNumber })),
      ),
    };
  },
});

export function ixPagination<M>(h: Html.H<M>, options: IxPaginationOptions<M>) {
  const siblings = options.siblings ?? 1;
  const boundaries = options.boundaries ?? 1;
  const label = options.label ?? 'Pagination';
  const slot = IxPaginationState.ixPaginationSlotWidth(options.count);

  return IxPaginationView(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      count: options.count,
      ...(options.page === undefined ? {} : { page: options.page }),
      ...(options.defaultPage === undefined ? {} : { defaultPage: options.defaultPage }),
      siblings,
      boundaries,
    },
    onEmit: {
      ChangedPage: ({ page }) => options.onPageChange?.(page),
    },
    view: (parts) =>
      h.nav
        .attrs({ 'aria-label': label })
        .class(stylex.props(ixNavStepsWeb.paginationNav).className, options.className)
        .children(
          h.div.class(stylex.props(ixPaginationStyles.root).className).children(
            parts
              .prev(
                h.button
                  .attrs({
                    type: 'button',
                    'aria-label': 'Previous page',
                    'aria-disabled': `${!parts.canPrev}`,
                  })
                  .class(
                    stylex.props(
                      ixPaginationStyles.arrow,
                      ixNavStepsWeb.paginationButton,
                      !parts.canPrev && ixPaginationStyles.arrowDisabled,
                      !parts.canPrev && ixNavStepsWeb.paginationButtonDisabled,
                    ).className,
                  ),
              )
              .children(icon(h, { icon: ChevronLeft, size: 14 })),
            h.div.class(stylex.props(ixPaginationStyles.track).className).children(
              h.span
                .attrs({ 'aria-hidden': 'true' })
                .class(
                  stylex.props(ixPaginationStyles.thumb, ixNavStepsWeb.paginationThumb).className,
                )
                .style({
                  width: `${slot}px`,
                  transform: `translateX(${parts.thumbIndex * (slot + IxPaginationState.ixPaginationGap)}px)`,
                }),
              h.ol
                .class(
                  stylex.props(ixPaginationStyles.list, ixNavStepsWeb.paginationList).className,
                )
                .children(
                  parts.items.map((item) => {
                    if (typeof item !== 'number') {
                      return h.li
                        .key(item)
                        .attrs({ 'aria-hidden': 'true' })
                        .style({ width: `${slot}px` })
                        .class(stylex.props(ixPaginationStyles.ellipsis).className)
                        .children('…');
                    }
                    const selected = item === parts.page;
                    return h.li
                      .key(`slot-${item}`)
                      .style({ width: `${slot}px` })
                      .children(
                        parts
                          .pageButton(
                            h.button
                              .attrs({
                                type: 'button',
                                'aria-label': `Page ${item}`,
                                'aria-current': selected ? 'page' : undefined,
                              })
                              .class(
                                stylex.props(
                                  ixPaginationStyles.pageButton,
                                  ixNavStepsWeb.paginationButton,
                                  selected && ixPaginationStyles.pageButtonActive,
                                  selected && ixNavStepsWeb.paginationButtonActive,
                                ).className,
                              ),
                            item,
                          )
                          .children(String(item)),
                      );
                  }),
                ),
            ),
            parts
              .next(
                h.button
                  .attrs({
                    type: 'button',
                    'aria-label': 'Next page',
                    'aria-disabled': `${!parts.canNext}`,
                  })
                  .class(
                    stylex.props(
                      ixPaginationStyles.arrow,
                      ixNavStepsWeb.paginationButton,
                      !parts.canNext && ixPaginationStyles.arrowDisabled,
                      !parts.canNext && ixNavStepsWeb.paginationButtonDisabled,
                    ).className,
                  ),
              )
              .children(icon(h, { icon: ChevronRight, size: 14 })),
          ),
          h.span
            .attrs({ role: 'status' })
            .class(stylex.props(a11y.hidden).className)
            .children(parts.spoken),
        ),
  });
}
