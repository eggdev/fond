import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockPivotBuilderMeta = {
  component: 'blockPivotBuilder',
  whenNotToUse: [
    {
      when: 'A fixed report whose rows and columns the reader never changes.',
      why: 'The builder is for exploring a cut; a fixed table needs none of its zones or menus.',
      instead: 'A data table with the totals already grouped.',
    },
  ],
  aliases: ['pivot table', 'crosstab', 'cross tabulation', 'group and sum'],
  example:
    "blockPivotBuilder(h, { key: 'pivot-builder', title: 'Bookings pivot', currency: 'USD', dimensions: pivotDimensions, measures: pivotMeasures, records: pivotRecords, defaultZones: pivotZones, empty: { title: 'No bookings yet' } })",
} satisfies ComponentMeta;
