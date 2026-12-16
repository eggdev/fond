import { badge } from '@repo/design-system/ui/native/badge';
import { dataTable } from '@repo/design-system/ui/native/data-table';
import { filterTable } from '@repo/design-system/ui/native/filter-table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Row = {
  readonly name: string;
  readonly city: string;
  readonly units: number;
  readonly status: string;
};

const rows: ReadonlyArray<Row> = [
  { name: 'Riverside Lofts', city: 'Austin', units: 120, status: 'Active' },
  { name: 'Elm Street Flats', city: 'Denver', units: 9, status: 'Paused' },
  { name: 'Harbor Lane', city: 'Seattle', units: 100, status: 'Active' },
  { name: 'Oak Court', city: 'Austin', units: 20, status: 'Done' },
  { name: 'Maple Terrace', city: 'Boulder', units: 64, status: 'Active' },
  { name: 'Cedar House', city: 'Denver', units: 42, status: 'Paused' },
];

/** Gallery sample: a task list with statuses. */
const taskColumns = [
  { id: 'task', label: 'Task name', grow: 13 },
  { id: 'date', label: 'Date', grow: 6 },
  { id: 'owner', label: 'Advisor', grow: 9 },
];
const taskStatuses = [
  { id: 'todo', label: 'To do', tone: 'warning' },
  { id: 'progress', label: 'In Progress', tone: 'info' },
  { id: 'done', label: 'Completed', tone: 'success' },
] as const;
const taskRows = [
  {
    id: 't1',
    status: 'todo',
    cells: { task: 'Restock mango sorbet', date: 'Dec 03', owner: 'Mango Moon Gelato' },
  },
  {
    id: 't2',
    status: 'progress',
    cells: { task: 'Churn black sesame', date: 'Sep 22', owner: 'Kumo Creamery' },
  },
  {
    id: 't3',
    status: 'todo',
    cells: { task: 'Print summer menu', date: 'Jan 02', owner: 'Coral Coast Sorbet' },
  },
  {
    id: 't4',
    status: 'progress',
    cells: { task: 'Taste-test batch 42', date: 'Nov 08', owner: 'Maple Orbit' },
  },
  {
    id: 't5',
    status: 'done',
    cells: { task: 'Order waffle cones', date: 'Apr 14', owner: 'Aurora Scoops' },
  },
];
/** The state demos' columns: not sortable, so they add no header buttons. */
const propertyColumns = [
  { key: 'name', header: 'Name' },
  { key: 'city', header: 'City' },
  { key: 'units', header: 'Units' },
] as const;

export function galleryDataTables<M>(h: ThemedH<M>) {
  return {
    'data-table': () =>
      h.view.style({ gap: 24 }).children(
        dataTable(h, {
          key: 'properties',
          label: 'Properties',
          data: rows,
          pageSize: 3,
          searchable: true,
          selectable: true,
          columns: [
            { key: 'name', header: 'Name', sortable: true },
            { key: 'city', header: 'City', sortable: true },
            { key: 'units', header: 'Units', sortable: true },
            {
              key: 'status',
              header: 'Status',
              render: (value) =>
                badge(h, { variant: value === 'Active' ? 'success-light' : 'default' }).children(
                  String(value),
                ),
            },
          ],
        }),
        dataTable(h, {
          key: 'properties-loading',
          label: 'Properties loading',
          data: [],
          columns: propertyColumns,
          status: 'loading',
        }),
        dataTable(h, {
          key: 'properties-error',
          label: 'Properties error',
          data: [],
          columns: propertyColumns,
          status: 'error',
          errorMessage: 'The properties could not load. Check your connection.',
        }),
      ),
    'filter-table': () =>
      filterTable(h, {
        key: 'tasks',
        label: 'Tasks',
        columns: taskColumns,
        rows: taskRows,
        statuses: taskStatuses,
        labels: {
          search: 'Search tasks',
          searchPlaceholder: 'Search tasks…',
          empty: 'No tasks yet',
          noMatches: 'No tasks match “{query}”',
        },
      }),
  };
}
