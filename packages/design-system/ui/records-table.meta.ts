import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const recordsTableMeta = {
  component: 'recordsTable',
  whenNotToUse: [],
  aliases: ['CRM table', 'company list'],
  example:
    "recordsTable(h, { label: 'Companies', noun: { one: 'company', many: 'companies' }, records: sampleRecords, selected: ['kumo'] })",
} satisfies ComponentMeta;
