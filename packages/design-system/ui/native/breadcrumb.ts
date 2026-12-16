import { Link, Pressable } from '@effect/ui-native/kit';
import { icon } from '@repo/design-system/ui/native/icon';
import { breadcrumb as breadcrumbStyles } from '@repo/design-system/ui/native/styles/breadcrumb';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  BreadcrumbLinkOptions,
  BreadcrumbSeparatorOptions,
  SurfacePartOptions,
} from '@repo/design-system/ui/options';
import type { View } from 'effect/ui';
import { ChevronRight, Ellipsis } from 'lucide';

export function breadcrumb<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.prop('role', 'navigation').prop('accessibilityLabel', 'breadcrumb');
}
export function breadcrumbList<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.prop('role', 'list').style(breadcrumbStyles(h.reads.theme).list.view);
}
export function breadcrumbItem<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.prop('role', 'listitem').style(breadcrumbStyles(h.reads.theme).item.view);
}
export function breadcrumbLink<M>(h: ThemedH<M>, options: BreadcrumbLinkOptions<M> = {}) {
  const styles = breadcrumbStyles(h.reads.theme);
  const target =
    options.href === undefined
      ? Pressable(h, { onPress: options.onPress }).prop('accessibilityRole', 'link')
      : Link(h, { href: options.href, onPress: options.onPress });
  return h.text
    .style({ ...styles.list.text, ...styles.link.text })
    .forward((label) => target.children(label));
}
export function breadcrumbPage<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const styles = breadcrumbStyles(h.reads.theme);
  return h.text
    .prop('accessibilityRole', 'link')
    .prop('accessibilityState', { disabled: true, selected: true })
    .style({ ...styles.list.text, ...styles.page.text });
}
export function breadcrumbSeparator<M, R = never>(
  h: ThemedH<M>,
  options: BreadcrumbSeparatorOptions<Exclude<View.Content<M, R>, View.Text> | string> = {},
) {
  const styles = breadcrumbStyles(h.reads.theme);
  const content =
    typeof options.children === 'string'
      ? h.text.style(styles.list.text).children(options.children)
      : options.children;
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style(styles.separator.view)
    .children(content ?? icon(h, { icon: ChevronRight, size: 14, color: h.reads.theme.fgMuted }));
}
export function breadcrumbEllipsis<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style(breadcrumbStyles(h.reads.theme).ellipsis.view)
    .children(icon(h, { icon: Ellipsis, size: 16, color: h.reads.theme.fgMuted }));
}
