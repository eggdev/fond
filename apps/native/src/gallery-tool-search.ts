import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as ToolChips from '@repo/design-system/ui/native/tool-chips';
import { webSearch } from '@repo/design-system/ui/native/web-search';
import type { ToolRow } from '@repo/design-system/ui/tool-chips-options';

const customRows: ReadonlyArray<ToolRow> = [
  {
    icon: 'read',
    label: 'Search the docs',
    chip: 'retry policy',
    detail: [{ text: '3 pages matched the query.' }, { text: 'The newest is from last month.' }],
  },
  {
    icon: 'write',
    label: 'Edit config',
    chip: 'retry.json',
    mono: true,
    detailMono: true,
    detail: [{ text: '+ "maxAttempts": 4', tone: 'add' }],
  },
];

export function galleryToolSearch<M>(h: ThemedH<M>) {
  return {
    'tool-chips': () =>
      h.view.style({ width: 360, maxWidth: '100%', gap: 24 }).children(
        ToolChips.toolChips(h, { key: 'default', autoplay: false }),
        ToolChips.toolChips(h, {
          key: 'custom',
          summary: '2 tool calls',
          rows: customRows,
          diffs: [{ file: 'retry.json', add: 1, del: 1 }],
        }),
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
          .children(
            ToolChips.toolChip(h, { label: 'search_docs', meta: '120ms', status: 'done' }),
            ToolChips.toolChip(h, { label: 'edit_file', kind: 'edit', status: 'running' }),
            ToolChips.toolChip(h, { label: 'read_file', kind: 'read', status: 'failed' }),
            ToolChips.toolChip(h, { label: 'run_tests' }),
          ),
      ),
    'web-search': () =>
      h.view.style({ width: 560, maxWidth: '100%' }).children(webSearch(h, { key: 'search' })),
  };
}
