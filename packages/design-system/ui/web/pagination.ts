import type {
  PaginationClassOptions,
  PaginationEllipsisOptions,
  PaginationLinkOptions,
  PaginationOptions,
  PaginationRootOptions,
} from '@repo/design-system/ui/pagination-options';
import * as PaginationState from '@repo/design-system/ui/pagination-state';
import { pagination as paginationStyles } from '@repo/design-system/ui/styles/pagination';
import { icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight, Ellipsis } from 'lucide';

const Control = Html.component(PaginationState.paginationSpec).make({
  ...PaginationState.paginationState,
  parts: (p, model) => ({
    page: PaginationState.currentPage(p.props, model),
    go: p.part('button', (b, page: number) =>
      b.on('click', PaginationState.paginationMessage.Selected({ page })),
    ),
  }),
});

export function paginationContent<M>(h: Html.H<M>, options: PaginationClassOptions = {}) {
  return h.ul.class(stylex.props(paginationStyles.content).className, options.className);
}
export function paginationItem<M>(h: Html.H<M>, options: PaginationClassOptions = {}) {
  return h.li.class(stylex.props(paginationStyles.item).className, options.className);
}
export function paginationLink<M>(h: Html.H<M>, options: PaginationLinkOptions<M> = {}) {
  const disabled = options.disabled === true;
  const sizeStyle = {
    sm: paginationStyles.sizeSm,
    default: paginationStyles.sizeDefault,
    lg: paginationStyles.sizeLg,
    icon: paginationStyles.sizeIcon,
    'icon-sm': paginationStyles.sizeIconSmall,
  }[options.size ?? 'icon'];
  let link = h.a
    .attrs({
      href: disabled ? undefined : options.href,
      role: disabled ? 'link' : undefined,
      'aria-current': options.isActive ? 'page' : undefined,
      'aria-label': options.label,
      'aria-disabled': disabled ? 'true' : undefined,
      tabindex: disabled ? '-1' : undefined,
    })
    .class(
      stylex.props(
        paginationStyles.link,
        sizeStyle,
        options.isActive && paginationStyles.active,
        disabled && paginationStyles.disabled,
      ).className,
      options.className,
    );
  if (!disabled && options.onPress !== undefined) {
    link = link.on('click', options.onPress, { preventDefault: true });
  }
  return link;
}
export function paginationPrevious<M>(h: Html.H<M>, options: PaginationLinkOptions<M> = {}) {
  return paginationLink(h, { ...options, size: options.size ?? 'default' })
    .class(stylex.props(paginationStyles.previous).className)
    .attrs({ 'aria-label': options.label ?? 'Go to previous page' })
    .children(
      icon(h, { icon: ChevronLeft, size: 16 }),
      h.span.children(options.text ?? 'Previous'),
    );
}
export function paginationNext<M>(h: Html.H<M>, options: PaginationLinkOptions<M> = {}) {
  return paginationLink(h, { ...options, size: options.size ?? 'default' })
    .class(stylex.props(paginationStyles.next).className)
    .attrs({ 'aria-label': options.label ?? 'Go to next page' })
    .children(h.span.children(options.text ?? 'Next'), icon(h, { icon: ChevronRight, size: 16 }));
}
export function paginationEllipsis<M>(h: Html.H<M>, options: PaginationEllipsisOptions = {}) {
  return h.span
    .class(stylex.props(paginationStyles.ellipsis).className, options.className)
    .children(
      icon(h, { icon: Ellipsis, size: 16 }),
      h.span.class(stylex.props(a11y.hidden).className).children(options.label ?? 'More pages'),
    );
}

/** A whole pagination: Previous, the page range with its gaps, and Next, as buttons. */
function wholePagination<M>(h: Html.H<M>, options: PaginationOptions<M>) {
  const labels = PaginationState.paginationLabels(options.labels);
  const format = new Intl.NumberFormat(options.locale);
  const last = Math.max(1, Math.trunc(options.count));
  return Control(h, {
    ...PaginationState.paginationBindings(options),
    view: (p) => {
      const step = (to: number, label: string, name: string, side: 'previous' | 'next') => {
        const disabled = to < 1 || to > last;
        const chevron = icon(h, {
          icon: side === 'previous' ? ChevronLeft : ChevronRight,
          size: 16,
        });
        return paginationItem(h).children(
          p
            .go(h.button, Math.min(Math.max(to, 1), last))
            .attrs({
              type: 'button',
              'aria-label': name,
              'aria-disabled': disabled ? 'true' : undefined,
            })
            .disabled(disabled)
            .class(
              stylex.props(
                paginationStyles.link,
                paginationStyles.sizeDefault,
                paginationStyles[side],
                disabled && paginationStyles.disabled,
              ).className,
            )
            .children(...(side === 'previous' ? [chevron, label] : [label, chevron])),
        );
      };
      return h.nav
        .attrs({ role: 'navigation', 'aria-label': labels.nav })
        .class(stylex.props(paginationStyles.root).className, options.className)
        .children(
          paginationContent(h).children(
            step(p.page - 1, labels.previous, labels.previousPage, 'previous'),
            PaginationState.paginationRange(last, p.page, options.siblings, options.boundaries).map(
              (item) =>
                typeof item === 'number'
                  ? paginationItem(h)
                      .key(String(item))
                      .children(
                        p
                          .go(h.button, item)
                          .attrs({
                            type: 'button',
                            'aria-current': item === p.page ? 'page' : undefined,
                            'aria-label': labels.page(format.format(item)),
                          })
                          .class(
                            stylex.props(
                              paginationStyles.link,
                              paginationStyles.sizePage,
                              item === p.page && paginationStyles.active,
                            ).className,
                          )
                          .children(format.format(item)),
                      )
                  : paginationItem(h)
                      .key(item)
                      .children(paginationEllipsis(h, { label: labels.more })),
            ),
            step(p.page + 1, labels.next, labels.nextPage, 'next'),
          ),
        );
    },
  });
}

/**
 * Pagination. With `count`, the component draws the whole control and keeps
 * or follows the current page. Without it, `Pagination` is the navigation
 * landmark that the parts below go in, for links of the caller's own.
 */
export function pagination<M>(
  h: Html.H<M>,
  options?: PaginationClassOptions,
): ReturnType<Html.H<M>['nav']['attr']>;
export function pagination<M>(h: Html.H<M>, options: PaginationOptions<M>): View.Child<M>;
export function pagination<M>(h: Html.H<M>, options: PaginationRootOptions<M> = {}) {
  if ('count' in options) {
    return wholePagination(h, options);
  }
  return h.nav
    .attrs({ role: 'navigation', 'aria-label': 'pagination' })
    .class(stylex.props(paginationStyles.root).className, options.className);
}
