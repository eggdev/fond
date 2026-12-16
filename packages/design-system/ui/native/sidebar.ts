import { Pressable } from '@effect/ui-native/kit';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { accentTint } from '@repo/design-system/ui/native/internal/accent-tint';
import { sidebar as sidebarStyles } from '@repo/design-system/ui/native/styles/sidebar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SidebarGroupLabelOptions } from '@repo/design-system/ui/options';
import type {
  SidebarClassOptions,
  SidebarGroupOptions,
  SidebarItemOptions,
  SidebarOptions,
} from '@repo/design-system/ui/sidebar-options';

/** The sidebar's root: 16rem wide, 4rem when `collapsed`. */
export const sidebar = <M>(h: ThemedH<M>, options: SidebarOptions = {}) => {
  const s = sidebarStyles(h.reads.theme);
  return h.view
    .prop('accessibilityState', {
      expanded: options.collapsed === undefined ? undefined : !options.collapsed,
    })
    .style({
      ...s.root.view,
      ...(options.collapsed ? s.collapsed.view : {}),
      ...(options.framed ? s.framed.view : {}),
    });
};

export const sidebarHeader = <M>(h: ThemedH<M>, _options: SidebarClassOptions = {}) =>
  h.view.style(sidebarStyles(h.reads.theme).header.view);

/** The title of a sidebar header; it truncates when the sidebar is narrow. */
export const sidebarTitle = <M>(h: ThemedH<M>, _options: SidebarClassOptions = {}) => {
  const { view, text } = sidebarStyles(h.reads.theme).title;
  return h.text.prop('numberOfLines', 1).style({ ...view, ...text });
};

export const sidebarContent = <M>(h: ThemedH<M>, _options: SidebarClassOptions = {}) =>
  h.view.style(sidebarStyles(h.reads.theme).content.view);

export const sidebarFooter = <M>(h: ThemedH<M>, _options: SidebarClassOptions = {}) =>
  h.view.style(sidebarStyles(h.reads.theme).footer.view);

export const sidebarGroup = <M>(h: ThemedH<M>, options: SidebarGroupOptions = {}) => {
  const s = sidebarStyles(h.reads.theme);
  return h.view.style({ ...s.group.view, ...(options.spaced ? s.groupSpaced.view : {}) });
};

export const sidebarGroupLabel = <M>(h: ThemedH<M>, _options: SidebarGroupLabelOptions = {}) => {
  const { view, text } = sidebarStyles(h.reads.theme).groupLabel;
  return h.text.style({ ...view, ...text });
};

/**
 * A navigation item. It names itself by its label, which a collapsed sidebar
 * does not draw, and it marks the active item as selected. With an `href` it
 * takes the link role, since it opens a place.
 */
export const sidebarItem = <M>(h: ThemedH<M>, options: SidebarItemOptions<M>) => {
  const { icon, label, active, collapsed, onPress } = options;
  const { theme } = h.reads;
  const s = sidebarStyles(theme);
  const text = active ? s.itemActive.text : s.itemIdle.text;
  const item = Pressable(h, {
    ...(onPress === undefined ? {} : { onPress }),
    props: { pressedStyle: active ? {} : s.itemIdle.pressed },
  });
  const keyed = options.key === undefined ? item : item.key(options.key);
  return keyed
    .prop('accessible', true)
    .prop('accessibilityRole', options.href === undefined ? 'button' : 'link')
    .prop('accessibilityLabel', label)
    .prop('accessibilityState', { selected: active === true })
    .style({
      ...s.item.view,
      ...(active ? { backgroundColor: accentTint(theme.accent) } : s.itemIdle.view),
      ...(collapsed ? s.itemCollapsed.view : {}),
    })
    .children(
      icon &&
        h.view
          .key('icon')
          .style(s.itemIcon.view)
          .children(uiIcon(h, { icon, size: 16, color: text.color })),
      !collapsed &&
        h.text
          .key('label')
          .prop('numberOfLines', options.wrap === true ? 0 : 1)
          .style({ ...s.item.text, ...text, ...s.itemLabel.view })
          .children(label),
    );
};
