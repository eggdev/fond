import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const filterBuilderMeta = {
  component: 'filterBuilder',
  whenNotToUse: [],
  aliases: ['filter chips', 'query builder'],
  example:
    "filterBuilder(h, { key: 'workspace-filter-builder', fields: sampleFilterFields, defaultRules: [{ field: 'priority', operator: 'any_of', values: ['urgent'] }] })",
} satisfies ComponentMeta;
