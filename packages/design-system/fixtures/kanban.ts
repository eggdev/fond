import type { KanbanColumn } from '@repo/design-system/ui/kanban-options';

export type SampleTask = { readonly id: string; readonly title: string; readonly tag: string };

/** Sample sprint columns for the board: invented tasks. */
export const sampleKanbanColumns: ReadonlyArray<KanbanColumn<SampleTask>> = [
  {
    id: 'backlog',
    title: 'Backlog',
    items: [
      { id: 't1', title: 'Research competitors', tag: 'Research' },
      { id: 't2', title: 'Draft launch brief', tag: 'Writing' },
      { id: 't3', title: 'Audit onboarding', tag: 'UX' },
    ],
  },
  {
    id: 'progress',
    title: 'In progress',
    items: [
      { id: 't4', title: 'Design empty states', tag: 'Design' },
      { id: 't5', title: 'Build import flow', tag: 'Build' },
    ],
  },
  {
    id: 'done',
    title: 'Done',
    items: [
      { id: 't6', title: 'Set up analytics', tag: 'Data' },
      { id: 't7', title: 'Write changelog', tag: 'Writing' },
    ],
  },
];

/** The same columns with no cards, for the empty state. */
export const sampleKanbanEmptyColumns: ReadonlyArray<KanbanColumn<SampleTask>> =
  sampleKanbanColumns.map((column) => ({ ...column, items: [] }));

/** Long and unbroken text, to show how titles, cards and tags wrap. */
export const sampleKanbanLongColumns: ReadonlyArray<KanbanColumn<SampleTask>> = [
  {
    id: 'long-backlog',
    title: 'Waiting on legal and procurement sign-off before scheduling',
    items: [
      {
        id: 'long-1',
        title:
          'Migrate the customer notification preferences to the new consent model without losing opt-outs',
        tag: 'Compliance and privacy',
      },
      { id: 'long-2', title: 'Rename internationalization-configuration-loader', tag: 'Build' },
    ],
  },
  { id: 'long-done', title: 'Done', items: [] },
];
