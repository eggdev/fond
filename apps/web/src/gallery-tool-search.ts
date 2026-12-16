import type { ToolRow } from '@repo/design-system/ui/tool-chips-options';
import * as ToolChips from '@repo/design-system/ui/web/tool-chips';
import { webSearch } from '@repo/design-system/ui/web/web-search';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: 24, width: 360, maxWidth: '100%' },
  wide: { display: 'flex', flexDirection: 'column', width: 560, maxWidth: '100%' },
  chips: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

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

export function galleryToolSearch<M>(h: Html.H<M>) {
  return {
    'tool-chips': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        ToolChips.toolChips(h, { key: 'default', autoplay: false }),
        ToolChips.toolChips(h, {
          key: 'custom',
          summary: '2 tool calls',
          rows: customRows,
          diffs: [{ file: 'retry.json', add: 1, del: 1 }],
        }),
        h.div
          .class(stylex.props(styles.chips).className)
          .children(
            ToolChips.toolChip(h, { label: 'search_docs', meta: '120ms', status: 'done' }),
            ToolChips.toolChip(h, { label: 'edit_file', kind: 'edit', status: 'running' }),
            ToolChips.toolChip(h, { label: 'read_file', kind: 'read', status: 'failed' }),
            ToolChips.toolChip(h, { label: 'run_tests' }),
          ),
      ),
    'web-search': () =>
      h.div.class(stylex.props(styles.wide).className).children(webSearch(h, { key: 'search' })),
  };
}
