import { diffTable } from '@repo/design-system/ui/web/diff-table';
import { fileDiff } from '@repo/design-system/ui/web/file-diff';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  table: { width: '100%', maxWidth: 'calc(var(--spacing) * 95)' },
  file: { width: '100%', maxWidth: 'calc(var(--spacing) * 130)' },
});

const diffColumns = [
  { id: 'flavor', label: 'Flavor' },
  { id: 'category', label: 'Category' },
  { id: 'supplier', label: 'Supplier' },
];

/** Gallery sample: an assistant's proposed menu cleanup. */
const diffRows = [
  {
    id: 'rocky-road',
    cells: { flavor: 'Rocky Road', category: 'Classic', supplier: 'aurora-scoops' },
    change: 'removed',
  },
  {
    id: 'bubblegum',
    cells: { flavor: 'Bubblegum', category: 'Retro', supplier: 'kumo-creamery' },
    change: 'removed',
  },
  {
    id: 'mint-chip',
    cells: { flavor: 'Mint Chip', category: 'Classic', supplier: 'maple-orbit' },
    change: 'unchanged',
  },
  {
    id: 'pistachio',
    cells: { flavor: 'Pistachio', category: 'Seasonal', supplier: 'maple-orbit' },
    change: 'added',
  },
] as const;

/** Gallery sample: a change that moves the session token from storage to a cookie. */
const fileRows = [
  { old: 12, cur: 12, type: 'ctx', text: 'export function getToken() {' },
  { old: 13, cur: null, type: 'del', text: '  return localStorage.token;' },
  { old: null, cur: 13, type: 'add', text: '  const t = cookies.get("session");' },
  { old: null, cur: 14, type: 'add', text: '  if (!t) throw new Error("no session");' },
  { old: null, cur: 15, type: 'add', text: '  return t;' },
  { old: 14, cur: 16, type: 'ctx', text: '}' },
] as const;

export function galleryDiffs<M>(h: Html.H<M>) {
  return {
    'diff-table': () =>
      h.div
        .class(stylex.props(styles.table).className)
        .children(
          diffTable(h, { title: 'Proposed menu cleanup', columns: diffColumns, rows: diffRows }),
        ),
    'file-diff': () =>
      h.div
        .class(stylex.props(styles.file).className)
        .children(fileDiff(h, { file: 'src/auth.ts', rows: fileRows })),
  };
}
