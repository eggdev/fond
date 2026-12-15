import { Link, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { pagination as paginationStyles } from '@repo/design-system/ui/native/styles/pagination';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  PaginationClassOptions,
  PaginationEllipsisOptions,
  PaginationLinkOptions,
  PaginationOptions,
  PaginationRootOptions,
} from '@repo/design-system/ui/pagination-options';
import * as PaginationState from '@repo/design-system/ui/pagination-state';
import type { View } from 'effect/ui';
import { ChevronLeft, ChevronRight, Ellipsis } from 'lucide';

const Control = Native.component({
  ...PaginationState.paginationSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...PaginationState.paginationState,
  parts: (p, model) => ({
    page: PaginationState.currentPage(p.props, model),
    /** A pressable bound to the pagination's own message: it selects `page`. */
    go: p.part('view', (view, page: number, disabled: boolean) =>
      Pressable(
        { view },
        {
          onPress: disabled ? undefined : PaginationState.paginationMessage.Selected({ page }),
          props: { disabled },
        },
      ),
    ),
  }),
});

export function paginationContent<M>(h: ThemedH<M>, _options: PaginationClassOptions = {}) {
  return h.view.prop('role', 'list').style(paginationStyles(h.reads.theme).content.view);
}
export function paginationItem<M>(h: ThemedH<M>, _options: PaginationClassOptions = {}) {
  return h.view.prop('role', 'listitem').style(paginationStyles(h.reads.theme).item.view);
}
/** Touch slop that grows a cell of `height` to the 44pt control size, as web's coarse hit area. */
const slop = (height: number) => {
  const grow = Math.max(0, (NativeTokens.nativeMetrics.controlHeight - height) / 2);
  return { top: grow, bottom: grow, left: grow, right: grow };
};
function targetFor<M>(h: ThemedH<M>, options: PaginationLinkOptions<M>) {
  const s = paginationStyles(h.reads.theme);
  const disabled = options.disabled === true;
  const size = options.size ?? 'icon';
  const sizeStyles = {
    default: s.sizeDefault,
    sm: s.sizeSm,
    lg: s.sizeLg,
    icon: s.sizeIcon,
    'icon-sm': s.sizeIconSmall,
  }[size];
  const target =
    options.href !== undefined && !disabled
      ? Link(h, { href: options.href, onPress: options.onPress })
      : Pressable(h, {
          props: { disabled },
          onPress: disabled ? undefined : options.onPress,
        }).prop('accessibilityRole', 'link');
  return target
    .prop('accessible', true)
    .prop(
      'hitSlop',
      slop('height' in sizeStyles.view ? sizeStyles.view.height : s.link.view.height),
    )
    .prop('accessibilityLabel', options.label)
    .prop('accessibilityState', { selected: options.isActive === true, disabled })
    .style({
      ...s.link.view,
      ...sizeStyles.view,
      ...(options.isActive ? s.active.view : {}),
      ...(disabled ? s.disabled.view : {}),
    });
}
export function paginationLink<M>(h: ThemedH<M>, options: PaginationLinkOptions<M> = {}) {
  const s = paginationStyles(h.reads.theme);
  const size = options.size ?? 'icon';
  const sizeText = {
    default: s.link.text,
    sm: s.sizeSm.text,
    lg: s.link.text,
    icon: s.link.text,
    'icon-sm': s.sizeIconSmall.text,
  }[size];
  return h.text
    .style({
      ...s.link.text,
      ...sizeText,
      ...(options.isActive ? s.active.text : {}),
      ...(options.disabled ? s.disabled.text : {}),
    })
    .forward((label) => targetFor(h, options).children(label));
}
export function paginationPrevious<M>(h: ThemedH<M>, options: PaginationLinkOptions<M> = {}) {
  const s = paginationStyles(h.reads.theme);
  return targetFor(h, {
    ...options,
    size: options.size ?? 'default',
    label: options.label ?? 'Go to previous page',
  })
    .style({
      ...s.link.view,
      ...s.sizeDefault.view,
      ...s.previous.view,
      ...(options.isActive ? s.active.view : {}),
      ...(options.disabled ? s.disabled.view : {}),
    })
    .children(
      icon(h, { icon: ChevronLeft, size: 16, color: h.reads.theme.fgMuted }),
      h.text
        .style({ ...s.link.text, ...(options.isActive ? s.active.text : {}) })
        .children(options.text ?? 'Previous'),
    );
}
export function paginationNext<M>(h: ThemedH<M>, options: PaginationLinkOptions<M> = {}) {
  const s = paginationStyles(h.reads.theme);
  return targetFor(h, {
    ...options,
    size: options.size ?? 'default',
    label: options.label ?? 'Go to next page',
  })
    .style({
      ...s.link.view,
      ...s.sizeDefault.view,
      ...s.next.view,
      ...(options.isActive ? s.active.view : {}),
      ...(options.disabled ? s.disabled.view : {}),
    })
    .children(
      h.text
        .style({ ...s.link.text, ...(options.isActive ? s.active.text : {}) })
        .children(options.text ?? 'Next'),
      icon(h, { icon: ChevronRight, size: 16, color: h.reads.theme.fgMuted }),
    );
}
export function paginationEllipsis<M>(h: ThemedH<M>, options: PaginationEllipsisOptions = {}) {
  return h.view
    .style(paginationStyles(h.reads.theme).ellipsis.view)
    .prop('accessible', true)
    .prop('accessibilityLabel', options.label ?? 'More pages')
    .children(icon(h, { icon: Ellipsis, size: 16, color: h.reads.theme.fgMuted }));
}

/** A whole pagination: Previous, the page range with its gaps, and Next. */
function wholePagination<M>(h: ThemedH<M>, options: PaginationOptions<M>) {
  const labels = PaginationState.paginationLabels(options.labels);
  const format = new Intl.NumberFormat(options.locale);
  const last = Math.max(1, Math.trunc(options.count));
  const s = paginationStyles(h.reads.theme);
  const muted = h.reads.theme.fgMuted;
  return Control(h, {
    ...PaginationState.paginationBindings(options),
    view: (p) => {
      const link = (page: number, label: string, flags: { active: boolean; disabled: boolean }) =>
        p
          .go(h.view, Math.min(Math.max(page, 1), last), flags.disabled)
          .prop('accessible', true)
          .prop('hitSlop', slop(s.link.view.height))
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { selected: flags.active, disabled: flags.disabled })
          .style({
            ...s.link.view,
            ...(flags.active ? s.active.view : {}),
            ...(flags.disabled ? s.disabled.view : {}),
          });
      const text = (value: string, active = false) =>
        h.text
          .style({
            ...s.link.text,
            ...(active ? s.active.text : {}),
            fontVariant: ['tabular-nums'],
          })
          .children(value);
      return h.view
        .prop('role', 'navigation')
        .prop('accessibilityLabel', labels.nav)
        .style(s.root.view)
        .children(
          paginationContent(h).children(
            paginationItem(h)
              .key('previous')
              .children(
                link(p.page - 1, labels.previousPage, { active: false, disabled: p.page <= 1 })
                  .style({ ...s.sizeDefault.view, ...s.previous.view })
                  .children(
                    icon(h, { icon: ChevronLeft, size: 16, color: muted }),
                    text(labels.previous),
                  ),
              ),
            PaginationState.paginationRange(last, p.page, options.siblings, options.boundaries).map(
              (item) =>
                typeof item === 'number'
                  ? paginationItem(h)
                      .key(String(item))
                      .children(
                        link(item, labels.page(format.format(item)), {
                          active: item === p.page,
                          disabled: false,
                        })
                          .style(s.sizePage.view)
                          .children(text(format.format(item), item === p.page)),
                      )
                  : paginationItem(h)
                      .key(item)
                      .children(paginationEllipsis(h, { label: labels.more })),
            ),
            paginationItem(h)
              .key('next')
              .children(
                link(p.page + 1, labels.nextPage, { active: false, disabled: p.page >= last })
                  .style({ ...s.sizeDefault.view, ...s.next.view })
                  .children(
                    text(labels.next),
                    icon(h, { icon: ChevronRight, size: 16, color: muted }),
                  ),
              ),
          ),
        );
    },
  });
}

/**
 * Pagination. With `count`, the component draws the whole control and keeps
 * or follows the current page. Without it, `Pagination` is the navigation
 * landmark that the parts below go in.
 */
export function pagination<M>(
  h: ThemedH<M>,
  options?: PaginationClassOptions,
): ReturnType<ThemedH<M>['view']['attr']>;
export function pagination<M>(h: ThemedH<M>, options: PaginationOptions<M>): View.Child<M>;
export function pagination<M>(h: ThemedH<M>, options: PaginationRootOptions<M> = {}) {
  if ('count' in options) {
    return wholePagination(h, options);
  }
  return h.view
    .prop('role', 'navigation')
    .prop('accessibilityLabel', 'pagination')
    .style(paginationStyles(h.reads.theme).root.view);
}
