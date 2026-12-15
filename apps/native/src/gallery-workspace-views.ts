import type { DataGridColumn, DataGridRow } from '@repo/design-system/ui/data-grid-options';
import * as FilterBuilderOptions from '@repo/design-system/ui/filter-builder-options';
import { dataGrid } from '@repo/design-system/ui/native/data-grid';
import { filterBuilder } from '@repo/design-system/ui/native/filter-builder';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const columns: ReadonlyArray<DataGridColumn> = [
  { id: 'name', label: 'Name', kind: 'stack', secondary: 'email', sortable: true, width: 370 },
  { id: 'team', label: 'Team', sortable: true, width: 195 },
  { id: 'role', label: 'Role', sortable: true, width: 260 },
  { id: 'cost', label: 'Monthly cost', kind: 'currency', sortable: true },
];

const people: ReadonlyArray<readonly [string, string, string, number]> = [
  ['Amara Okafor', 'Design', 'Design lead', 9200],
  ['Bruno Silva', 'Platform', 'Staff engineer', 11_800],
  ['Chen Wei', 'Growth', 'Data analyst', 7400],
  ['Dana Levi', 'Support', 'Support manager', 6900],
  ['Elif Kaya', 'Platform', 'Site reliability', 10_400],
  ['Farid Nasser', 'Growth', 'Growth lead', 8800],
  ['Greta Lund', 'Design', 'Product designer', 8100],
  ['Hiro Tanaka', 'Platform', 'Engineer', 9600],
  ['Ines Moreau', 'Support', 'Support agent', 4800],
  ['Jonas Weber', 'Growth', 'Marketing manager', 7700],
  ['Kofi Mensah', 'Platform', 'Engineering manager', 12_600],
  ['Lena Petrova', 'Design', 'Researcher', 7900],
];

const rows: ReadonlyArray<DataGridRow> = people.map(([name, team, role, cost], index) => ({
  id: index + 1,
  name,
  email: `${name.split(' ')[0]?.toLowerCase() ?? 'person'}@northwind.co`,
  team,
  role,
  cost,
}));

export function galleryWorkspaceViews<M>(h: ThemedH<M>) {
  return {
    'data-grid': () =>
      dataGrid(h, {
        key: 'workspace-data-grid',
        columns,
        rows,
        defaultPageSize: 5,
        defaultSort: { column: 'name', direction: 'asc' },
        label: 'Team members',
      }),
    'filter-builder': () =>
      filterBuilder(h, {
        key: 'workspace-filter-builder',
        fields: FilterBuilderOptions.sampleFilterFields,
        defaultRules: [
          { field: 'status', operator: 'any_of', values: ['in-progress', 'in-review'] },
          { field: 'priority', operator: 'any_of', values: ['urgent'] },
        ],
      }),
  };
}
