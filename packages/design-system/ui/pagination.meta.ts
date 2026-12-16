import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const paginationMeta = {
  component: 'pagination',
  whenNotToUse: [],
  aliases: ['pager', 'page numbers'],
  example:
    "pagination(h, { key: 'results', count: model.pageCount, page: model.page, onPageChange: (page) => Message.WentTo({ page }) })",
} satisfies ComponentMeta;
