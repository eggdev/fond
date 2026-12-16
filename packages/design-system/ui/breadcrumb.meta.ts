import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const breadcrumbMeta = {
  component: 'breadcrumb',
  whenNotToUse: [],
  aliases: ['trail', 'path'],
  example:
    "breadcrumb(h).children(breadcrumbList(h).children(breadcrumbItem(h).children(breadcrumbLink(h, { href: '/' }).children('Home')), breadcrumbSeparator(h), breadcrumbItem(h).children(breadcrumbPage(h).children('Breadcrumb'))))",
} satisfies ComponentMeta;
