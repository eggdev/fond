import type {
  TabBarAction,
  TabBarItem,
  TabBarOptions,
} from '@repo/design-system/ui/tab-bar-options';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { isPlainClick } from '@repo/design-system/ui/web/internal/plain-click';
import type { Html } from 'effect/ui/html';

const itemBaseClass =
  'relative flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 rounded-control px-1 py-1.5 no-underline outline-none transition-colors duration-(--speed-quick) focus-visible:shadow-ring-offset';

const actionButtonClass =
  'mr-3 ml-1 flex size-11 shrink-0 items-center justify-center self-center rounded-pill bg-accent text-on-accent shadow-raised outline-none transition-opacity duration-(--speed-quick) hover:opacity-90 focus-visible:shadow-ring-offset';

function tabBarItem<M>(h: Html.H<M>, item: TabBarItem<M>, showLabels: boolean) {
  const stateClass = item.active
    ? 'font-medium text-accent-text'
    : 'font-normal text-fg-muted hover:text-fg';
  const current = item.active ? 'page' : undefined;
  const children = [
    item.active &&
      h.span
        .key('indicator')
        .attr('aria-hidden', 'true')
        .class('absolute inset-x-3 top-0 h-0.5 rounded-pill bg-accent'),
    h.span
      .key('icon')
      .class('relative flex items-center justify-center')
      .children(
        uiIcon(h, { icon: item.icon, size: 20 }),
        item.badge !== undefined &&
          h.span
            .key('badge')
            .class(
              'absolute -top-1.5 -right-2.5 flex min-w-4 items-center justify-center rounded-pill bg-accent px-1 text-caption leading-4 font-semibold text-on-accent',
            )
            .children(item.badge),
      ),
    h.span
      .key('label')
      .class(showLabels ? 'max-w-full truncate text-caption' : 'sr-only')
      .children(item.label),
  ];

  if (item.href !== undefined) {
    const link = h.a
      .key(item.key)
      .attrs({ href: item.href, 'aria-current': current })
      .class(itemBaseClass, stateClass);
    const routed =
      item.onPress === undefined
        ? link
        : link.on('click', (click) => (isPlainClick(click) ? item.onPress : undefined), {
            preventDefault: true,
          });
    return routed.children(...children);
  }

  const button = h.button
    .key(item.key)
    .attrs({ type: 'button', 'aria-current': current })
    .class(itemBaseClass, stateClass);
  const wired = item.onPress === undefined ? button : button.on('click', item.onPress);
  return wired.children(...children);
}

function tabBarActionButton<M>(h: Html.H<M>, action: TabBarAction<M>) {
  const button = h.button
    .key(action.testID ?? 'quick-actions')
    .attrs({
      type: 'button',
      'aria-label': action.label,
      ...(action.testID === undefined ? {} : { 'data-testid': action.testID }),
    })
    .class(actionButtonClass);
  const wired = action.onPress === undefined ? button : button.on('click', action.onPress);
  return wired.children(uiIcon(h, { icon: action.icon, size: 20 }));
}

/**
 * Bottom destination navigation for phone web widths. Renders a labeled `<nav>`
 * landmark with real `<a href>` links, `aria-current="page"` on the active route,
 * 44x44px minimum touch targets, frosted surface, optional trailing quick action,
 * and bottom safe-area padding.
 */
export function tabBar<M>(h: Html.H<M>, options: TabBarOptions<M>) {
  const showLabels = options.showLabels ?? true;
  return h.nav
    .attrs({ 'aria-label': options.label ?? 'Primary navigation' })
    .class(
      'w-full select-none border-t border-line bg-surface/90 backdrop-blur-md',
      options.className,
    )
    .style({ paddingBottom: 'env(safe-area-inset-bottom)' })
    .children(
      h.div
        .class('flex w-full items-stretch')
        .children(
          ...options.items.map((item) => tabBarItem(h, item, showLabels)),
          options.action !== undefined && tabBarActionButton(h, options.action),
        ),
    );
}
