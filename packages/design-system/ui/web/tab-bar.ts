import type { TabBarItem, TabBarOptions } from '@repo/design-system/ui/tab-bar-options';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { isPlainClick } from '@repo/design-system/ui/web/internal/plain-click';
import type { Html } from 'effect/ui/html';

const itemBaseClass =
  'relative flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 rounded-control px-1 py-1.5 no-underline outline-none transition-colors duration-(--speed-quick) focus-visible:shadow-ring-offset';

function tabBarItem<M>(h: Html.H<M>, item: TabBarItem<M>) {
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
      .class('flex items-center justify-center')
      .children(uiIcon(h, { icon: item.icon, size: 20 })),
    h.span.key('label').class('max-w-full truncate text-caption').children(item.label),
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

/**
 * Bottom destination navigation for phone web widths. Renders a labeled `<nav>`
 * landmark with real `<a href>` links, `aria-current="page"` on the active route,
 * 44x44px minimum touch targets, and bottom safe-area padding.
 */
export function tabBar<M>(h: Html.H<M>, options: TabBarOptions<M>) {
  return h.nav
    .attrs({ 'aria-label': options.label ?? 'Primary navigation' })
    .class('w-full select-none border-t border-line bg-surface', options.className)
    .style({ paddingBottom: 'env(safe-area-inset-bottom)' })
    .children(
      h.div
        .class('flex w-full items-stretch')
        .children(options.items.map((item) => tabBarItem(h, item))),
    );
}
