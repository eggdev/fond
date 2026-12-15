import type {
  NavigationMenuItemSpec,
  NavigationMenuParts,
} from '@repo/design-system/ui/navigation-menu-options';

/**
 * A trigger with a panel. The panel's content is a function of the parts, so
 * its links can close the menu on both hosts.
 */
export function navigationPanel<M, Link, Content>(
  value: string,
  label: string,
  content: (parts: NavigationMenuParts<M, Link, Content>) => Content,
  options: { readonly className?: string | undefined } = {},
): NavigationMenuItemSpec<M, Link, Content> {
  return { kind: 'panel', value, label, className: options.className, content };
}

/** An item that is a plain link in the list. */
export function navigationLink<M, Link, Content>(
  value: string,
  content: (parts: NavigationMenuParts<M, Link, Content>) => Content,
): NavigationMenuItemSpec<M, Link, Content> {
  return { kind: 'link', value, content };
}
