import type { SidebarGroupLabelOptions } from '@repo/design-system/ui/options';
import type {
  SidebarClassOptions,
  SidebarGroupOptions,
  SidebarItemOptions,
  SidebarOptions,
} from '@repo/design-system/ui/sidebar-options';
import { sidebar as sidebarStyles } from '@repo/design-system/ui/styles/sidebar';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { isPlainClick } from '@repo/design-system/ui/web/internal/plain-click';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** The sidebar's root: 16rem wide, 4rem when `collapsed`, and a width that eases between them. */
export const sidebar = <M>(h: Html.H<M>, options: SidebarOptions = {}) =>
  h.div
    .attr('data-collapsed', options.collapsed === undefined ? undefined : String(options.collapsed))
    .class(
      stylex.props(
        sidebarStyles.root,
        options.collapsed && sidebarStyles.collapsed,
        options.framed && sidebarStyles.framed,
      ).className,
      options.className,
    );

export const sidebarHeader = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.class(stylex.props(sidebarStyles.header).className, options.className);

/** The title of a sidebar header; it truncates when the sidebar is narrow. */
export const sidebarTitle = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.span.class(stylex.props(sidebarStyles.title).className, options.className);

export const sidebarContent = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.class(stylex.props(sidebarStyles.content).className, options.className);

export const sidebarFooter = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.class(stylex.props(sidebarStyles.footer).className, options.className);

export const sidebarGroup = <M>(h: Html.H<M>, options: SidebarGroupOptions = {}) =>
  h.div.class(
    stylex.props(sidebarStyles.group, options.spaced && sidebarStyles.groupSpaced).className,
    options.className,
  );

export const sidebarGroupLabel = <M>(h: Html.H<M>, options: SidebarGroupLabelOptions = {}) =>
  h.p.class(stylex.props(sidebarStyles.groupLabel).className, options.className);

/**
 * A navigation item. It names itself by its label, which a collapsed sidebar
 * does not draw, and it marks the active item with `aria-current`. With an
 * `href` it is a link, so it opens in a new tab and can be shared.
 */
export const sidebarItem = <M>(h: Html.H<M>, options: SidebarItemOptions<M>) => {
  const { icon, label, active, collapsed, onPress } = options;
  const { className } = stylex.props(
    sidebarStyles.item,
    active ? sidebarStyles.itemActive : sidebarStyles.itemIdle,
    collapsed && sidebarStyles.itemCollapsed,
  );
  const current = active ? 'page' : undefined;
  const children = [
    icon
      ? h.span
          .key('icon')
          .class(stylex.props(sidebarStyles.itemIcon).className)
          .children(uiIcon(h, { icon, size: 16 }))
      : null,
    collapsed
      ? null
      : h.span
          .key('label')
          .class(
            stylex.props(
              sidebarStyles.itemLabel,
              options.wrap === true && sidebarStyles.itemLabelWrap,
            ).className,
          )
          .children(label),
  ];
  if (options.href !== undefined) {
    const link = h.a
      .attrs({ 'aria-label': label, 'aria-current': current, href: options.href })
      .class(className, options.className);
    const keyed = options.key === undefined ? link : link.key(options.key);
    // A plain click sends `onPress` in place of the browser's navigation; a
    // modified or middle click is the browser's, so it opens a new tab.
    const routed =
      onPress === undefined
        ? keyed
        : keyed.on('click', (click) => (isPlainClick(click) ? onPress : undefined), {
            preventDefault: true,
          });
    return routed.children(...children);
  }
  const item = h.button
    .attrs({ type: 'button', 'aria-label': label, 'aria-current': current })
    .class(className, options.className);
  const keyed = options.key === undefined ? item : item.key(options.key);
  return (onPress === undefined ? keyed : keyed.on('click', onPress)).children(...children);
};
