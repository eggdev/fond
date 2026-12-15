import type { IxFilterDefinition } from '@repo/design-system/ui/ix-filter-grid-options';
import type { IxSortableColumn } from '@repo/design-system/ui/ix-sortable-table-options';
import type { IxTreeNode } from '@repo/design-system/ui/ix-tree-view-options';
import { color, font, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import { ixFilterGrid } from '@repo/design-system/ui/web/ix-filter-grid';
import { ixSortableTable } from '@repo/design-system/ui/web/ix-sortable-table';
import { ixTreeView } from '@repo/design-system/ui/web/ix-tree-view';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  filterWrap: {
    width: 'calc(var(--spacing) * 120)',
    maxWidth: '100%',
  },
  cardTitle: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
  cardMeta: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: space[3],
    lineHeight: space[4],
    textTransform: 'capitalize',
  },
  tableStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[8],
    width: 'calc(var(--spacing) * 160)',
    maxWidth: '100%',
  },
  treeStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    width: 'calc(var(--spacing) * 80)',
    maxWidth: '100%',
  },
  selectedNote: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[5],
  },
});

type Project = {
  readonly id: string;
  readonly name: string;
  readonly status: 'active' | 'paused' | 'done';
};

const projects: ReadonlyArray<Project> = [
  { id: 'p1', name: 'Riverside lofts', status: 'active' },
  { id: 'p2', name: 'Elm Street flats', status: 'paused' },
  { id: 'p3', name: 'Harbor lane', status: 'done' },
  { id: 'p4', name: 'Oak court', status: 'active' },
  { id: 'p5', name: 'Maple terrace', status: 'done' },
  { id: 'p6', name: 'Cedar yard', status: 'active' },
  { id: 'p7', name: 'Birch commons', status: 'paused' },
  { id: 'p8', name: 'Willow park', status: 'done' },
  { id: 'p9', name: 'Aspen row', status: 'active' },
];

const projectFilters: ReadonlyArray<IxFilterDefinition<Project>> = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'active', label: 'Active', match: (project) => project.status === 'active' },
  { id: 'paused', label: 'Paused', match: (project) => project.status === 'paused' },
  { id: 'done', label: 'Done', match: (project) => project.status === 'done' },
  { id: 'drafts', label: 'Drafts', match: () => false },
];

type Property = {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly units: number;
  readonly rent: number | null;
  readonly stage: string;
};

const properties: ReadonlyArray<Property> = [
  { id: 'maple', name: 'Maple Court', city: 'Austin', units: 240, rent: 1840, stage: 'Operating' },
  { id: 'harbor', name: 'Harbor Row', city: 'Tampa', units: 188, rent: 2105, stage: 'Lease-up' },
  {
    id: 'ridge',
    name: 'Ridge House',
    city: 'College Station',
    units: 312,
    rent: 1290,
    stage: 'Operating',
  },
  {
    id: 'alder',
    name: 'Alder Flats',
    city: 'Denver',
    units: 96,
    rent: null,
    stage: 'Pre-development',
  },
  { id: 'campus', name: 'Campus Edge', city: 'Athens', units: 420, rent: 985, stage: 'Operating' },
  {
    id: 'juniper',
    name: 'Juniper Lofts',
    city: 'Nashville',
    units: 154,
    rent: 2360,
    stage: 'Construction',
  },
];

const propertyColumns = <M>(
  h: Html.H<M>,
): ReadonlyArray<IxSortableColumn<Property, View.Content<M>>> => [
  { id: 'name', header: 'Property', width: 'minmax(0, 1.4fr)', value: (row) => row.name },
  { id: 'city', header: 'City', value: (row) => row.city },
  {
    id: 'units',
    header: 'Units',
    width: '72px',
    align: 'end',
    numeric: true,
    value: (row) => row.units,
  },
  {
    id: 'rent',
    header: 'Avg rent',
    width: '88px',
    align: 'end',
    numeric: true,
    value: (row) => row.rent,
    cell: (row) => h.text(row.rent === null ? '—' : `$${row.rent.toLocaleString('en-US')}`),
  },
  { id: 'stage', header: 'Stage', sortable: false, value: (row) => row.stage },
];

const fileNodes: ReadonlyArray<IxTreeNode> = [
  {
    id: 'src',
    label: 'src',
    children: [
      {
        id: 'src/app',
        label: 'app',
        children: [
          { id: 'src/app/layout', label: 'layout.tsx', meta: '2 KB' },
          { id: 'src/app/page', label: 'page.tsx', meta: '4 KB' },
        ],
      },
      {
        id: 'src/components',
        label: 'components',
        children: [
          { id: 'src/components/button', label: 'button.tsx', meta: '3 KB' },
          { id: 'src/components/card', label: 'card.tsx', meta: '1 KB' },
          {
            id: 'src/components/ui',
            label: 'ui',
            children: [
              { id: 'src/components/ui/input', label: 'input.tsx', meta: '1 KB' },
              { id: 'src/components/ui/tabs', label: 'tabs.tsx', meta: '5 KB' },
            ],
          },
        ],
      },
      {
        id: 'src/lib',
        label: 'lib',
        children: [{ id: 'src/lib/utils', label: 'utils.ts', meta: '1 KB' }],
      },
    ],
  },
  {
    id: 'public',
    label: 'public',
    children: [
      { id: 'public/favicon', label: 'favicon.ico', meta: '15 KB' },
      { id: 'public/logo', label: 'logo.svg', meta: '2 KB' },
    ],
  },
  { id: 'package', label: 'package.json', meta: '1 KB' },
  { id: 'readme', label: 'README.md' },
];

function filterGridDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.filterWrap).className).children(
    ixFilterGrid(h, {
      key: 'projects',
      label: 'Filter projects',
      items: projects,
      filters: projectFilters,
      getKey: (project) => project.id,
      maxRows: 3,
      renderItem: (project) =>
        h.div.children(
          h.p.key('name').class(stylex.props(layout.cardTitle).className).children(project.name),
          h.p.key('status').class(stylex.props(layout.cardMeta).className).children(project.status),
        ),
    }),
  );
}

function sortableTableDemo<M>(h: Html.H<M>) {
  const columns = propertyColumns(h);
  return h.div.class(stylex.props(layout.tableStack).className).children(
    ixSortableTable(h, {
      key: 'portfolio',
      label: 'Portfolio',
      rows: properties,
      columns,
      getRowId: (row) => row.id,
      markable: true,
    }),
    ixSortableTable(h, {
      key: 'largest',
      label: 'Largest first',
      rows: properties.slice(0, 5),
      columns: columns.slice(0, 4),
      getRowId: (row) => row.id,
      defaultSort: { columnId: 'units', direction: 'desc' },
      rowHeight: 36,
      maxHeight: 144,
    }),
  );
}

const TreeDemoMessage = UiSchema.TaggedEnum({ Selected: { id: Schema.String } });

const TreeDemo = Html.component({
  name: 'GalleryIxTreeView',
  model: Schema.Struct({ selected: Schema.String }),
  message: TreeDemoMessage,
}).make({
  init: () => ({ selected: 'none' }),
  update: {
    Selected: ($, { id }) => $.evolve({ selected: id }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.treeStack).className).children(
      ixTreeView(h, {
        key: 'tree',
        label: 'Project files',
        nodes: fileNodes,
        defaultExpanded: ['src', 'src/components'],
        onSelectedChange: (id) => TreeDemoMessage.Selected({ id }),
      }),
      h.p
        .class(stylex.props(layout.selectedNote).className)
        .children(`Selected: ${model.selected}`),
    ),
});

export function galleryIxData<M>(h: Html.H<M>) {
  return {
    'ix-filter-grid': () => filterGridDemo(h),
    'ix-sortable-table': () => sortableTableDemo(h),
    'ix-tree-view': () => TreeDemo(h, { key: 'gallery-ix-tree-view' }),
  };
}
