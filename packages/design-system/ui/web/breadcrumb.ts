import type {
  BreadcrumbLinkOptions,
  BreadcrumbSeparatorOptions,
  SurfacePartOptions,
} from '@repo/design-system/ui/options';
import { breadcrumb as breadcrumbStyles } from '@repo/design-system/ui/styles/breadcrumb';
import { icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ChevronRight, Ellipsis } from 'lucide';

export function breadcrumb<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.nav.attr('aria-label', options.label ?? 'Breadcrumb').class(options.className);
}
export function breadcrumbList<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.ol.class(stylex.props(breadcrumbStyles.list).className, options.className);
}
export function breadcrumbItem<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.li.class(stylex.props(breadcrumbStyles.item).className, options.className);
}
export function breadcrumbLink<M>(h: Html.H<M>, options: BreadcrumbLinkOptions<M> = {}) {
  const link = h.a
    .attr('href', options.href)
    .class(stylex.props(breadcrumbStyles.link).className, options.className);
  return options.onPress === undefined ? link : link.on('click', options.onPress);
}
export function breadcrumbPage<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.span
    .attrs({ role: 'link', 'aria-disabled': 'true', 'aria-current': 'page' })
    .class(stylex.props(breadcrumbStyles.page).className, options.className);
}
export function breadcrumbSeparator<M, R = never>(
  h: Html.H<M>,
  options: BreadcrumbSeparatorOptions<View.Input<M, R>> = {},
) {
  return h.li
    .attrs({ role: 'presentation', 'aria-hidden': 'true' })
    .class(stylex.props(breadcrumbStyles.separator).className, options.className)
    .children(options.children ?? icon(h, { icon: ChevronRight, size: 14 }));
}
export function breadcrumbEllipsis<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.span
    .attrs({ role: 'presentation', 'aria-hidden': 'true' })
    .class(stylex.props(breadcrumbStyles.ellipsis).className, options.className)
    .children(
      icon(h, { icon: Ellipsis, size: 16 }),
      h.span.class(stylex.props(a11y.hidden).className).children(options.label ?? 'More'),
    );
}
