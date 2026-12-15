import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { MeasureId, RowNode } from '@repo/design-system/ui/block-pivot-builder-data';
import type { BlockPivotBuilderLabels } from '@repo/design-system/ui/block-pivot-builder-options';
import * as BlockPivotBuilderState from '@repo/design-system/ui/block-pivot-builder-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockPivotBuilderWeb as web } from '@repo/design-system/ui/web/internal/block-pivot-builder.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ChevronDown } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type TableViewData = {
  readonly colDimsCount: number;
  readonly values: ReadonlyArray<MeasureId>;
  readonly leaves: ReadonlyArray<ReadonlyArray<string>>;
  readonly visibleRows: ReadonlyArray<RowNode>;
  readonly folded: ReadonlySet<string>;
  readonly hasColumns: boolean;
  readonly measureCount: number;
  readonly headerLevels: number;
  readonly rowHeadingText: string;
  readonly caption: string;
  readonly cell: (
    m: MeasureId,
    rowPath: ReadonlyArray<string>,
    colPath: ReadonlyArray<string>,
  ) => number;
  readonly formatMeasure: (m: MeasureId, n: number) => string;
  readonly shadeRatio: (m: MeasureId, n: number) => number;
  readonly labels: BlockPivotBuilderLabels;
  readonly labelOf: (field: string) => string;
};

export function renderPivotTableWeb(
  h: Html.H<typeof BlockPivotBuilderState.BlockPivotBuilderMessage.Type>,
  data: TableViewData,
  hasAnyRowsOrCols: boolean,
) {
  if (data.values.length === 0 || (!hasAnyRowsOrCols && data.values.length === 0)) {
    return h.div
      .key('empty-table')
      .class(css(web.emptyTable))
      .children(
        h.p
          .class(css(web.emptyText))
          .children(data.values.length === 0 ? data.labels.hint : data.labels.nothing),
        button(h, {
          variant: 'outline',
          size: 'sm',
          onPress: BlockPivotBuilderState.BlockPivotBuilderMessage.Restored(),
        }).children(data.labels.restore),
      );
  }

  const numberCell = (key: string, text: string, strong: boolean, shadePct: number) => {
    const td = h.td.key(key).class(css(web.tdNumber, strong && web.tdStrong));
    if (shadePct > 0) {
      return td
        .attr(
          'style',
          `background:color-mix(in oklch, var(--data-1-fill) ${shadePct}%, transparent)`,
        )
        .children(text);
    }
    return td.children(text);
  };

  const bodyCells = (rowPath: ReadonlyArray<string>, strong: boolean, shaded: boolean) => {
    const totals = data.values.map((m) =>
      numberCell(`t-${m}`, data.formatMeasure(m, data.cell(m, rowPath, [])), strong, 0),
    );
    if (!data.hasColumns) {
      return totals;
    }
    return [
      ...data.leaves.flatMap((col) =>
        data.values.map((m) => {
          const n = data.cell(m, rowPath, col);
          return numberCell(
            `v-${col.join('/')}-${m}`,
            data.formatMeasure(m, n),
            strong,
            shaded ? data.shadeRatio(m, n) : 0,
          );
        }),
      ),
      ...totals,
    ];
  };

  const groupHeaders = (level: number) => {
    const seen = new Set<string>();
    const prefixes: {
      readonly prefix: string;
      readonly label: string;
      readonly span: number;
    }[] = [];
    for (const col of data.leaves) {
      const prefix = col.slice(0, level + 1).join('/');
      if (seen.has(prefix)) {
        continue;
      }
      seen.add(prefix);
      const span =
        data.leaves.filter((c) => c.slice(0, level + 1).join('/') === prefix).length *
        data.measureCount;
      prefixes.push({ prefix, label: col[level] ?? '', span });
    }
    return prefixes.map((g) =>
      h.th
        .key(`g-${g.prefix}`)
        .attrs({ colspan: String(g.span), scope: 'colgroup' })
        .class(css(web.thGroup))
        .children(g.label),
    );
  };

  const emptyPath: ReadonlyArray<string> = [];
  const measureCols = [...(data.hasColumns ? data.leaves : []), emptyPath];
  const colCount = (data.hasColumns ? data.leaves.length + 1 : 1) * data.measureCount;

  const cornerCell = h.th
    .key('corner')
    .attr('rowspan', String(data.headerLevels + 1))
    .class(css(web.thCorner))
    .children(data.rowHeadingText);
  const totalCell = h.th
    .key('total')
    .attrs({
      colspan: String(data.measureCount),
      rowspan: String(data.headerLevels),
      scope: 'colgroup',
    })
    .class(css(web.thGroup))
    .children(data.labels.total);

  const h0Cells = [cornerCell, ...(data.hasColumns ? groupHeaders(0) : []), totalCell];
  const subRows = globalThis.Array.from({ length: Math.max(data.colDimsCount - 1, 0) }, (_, l) =>
    h.tr.key(`h${l + 1}`).children(groupHeaders(l + 1)),
  );
  const measuresRow = h.tr
    .key('measures')
    .children(
      measureCols.flatMap((_col, ci) =>
        data.values.map((m) =>
          h.th
            .key(`m-${ci}-${m}`)
            .attr('scope', 'col')
            .class(css(web.thMeasure))
            .children(data.labelOf(m)),
        ),
      ),
    );

  const head = h.thead.children(h.tr.key('h0').children(h0Cells), ...subRows, measuresRow);

  const bodyRows = data.visibleRows.map((node) => {
    if (node.leaf) {
      return h.tr
        .key(`row-${node.key}`)
        .class(css(web.trBody))
        .children(
          h.th
            .key('label')
            .attr('scope', 'row')
            .class(css(web.thRowLeaf, node.depth === 0 ? web.indent0 : web.indent1))
            .children(node.label),
          ...bodyCells(node.path, false, true),
        );
    }
    const isFolded = data.folded.has(node.key);
    return h.tr
      .key(`row-${node.key}`)
      .class(css(web.trBody))
      .children(
        h.th
          .key('label')
          .attr('scope', 'row')
          .class(css(web.thRowGroup, node.depth === 0 ? web.indentGroup0 : web.indentGroup1))
          .children(
            h.div.class(css(web.foldWrap)).children(
              h.button
                .attrs({
                  type: 'button',
                  'aria-label': BlockAnalytics.fill(
                    isFolded ? data.labels.unfold : data.labels.fold,
                    {
                      name: node.label,
                    },
                  ),
                  'aria-expanded': isFolded ? 'false' : 'true',
                })
                .class(css(web.foldBtn, blockChromeWeb.interactive, blockChromeWeb.hoverInk))
                .on('click', () =>
                  BlockPivotBuilderState.BlockPivotBuilderMessage.Folded({ key: node.key }),
                )
                .children(
                  icon(h, {
                    icon: ChevronDown,
                    size: 16,
                    className: css(web.foldChevron, isFolded && web.foldChevronCollapsed),
                  }),
                ),
              h.span
                .class(css(web.subtotalLabel))
                .children(node.label, h.span.class(css(web.subtotalTag)).children('subtotal')),
            ),
          ),
        ...bodyCells(node.path, true, false),
      );
  });

  const grandRow = h.tr
    .key('grand')
    .class(css(web.trGrand))
    .children(
      h.th.key('label').attr('scope', 'row').class(css(web.grandLabel)).children('Grand total'),
      ...bodyCells([], true, false),
    );

  return h.table
    .key('table')
    .class(css(web.table))
    .attr('style', `min-width:calc(24.5rem + ${colCount * 6.5}rem)`)
    .children(
      h.caption.class(css(blockChromeWeb.srOnly)).children(data.caption),
      h.colgroup.children(
        h.col.class(css(web.colLead)),
        ...globalThis.Array.from({ length: colCount }, (_, i) => h.col.key(`c-${i}`)),
      ),
      head,
      h.tbody.children(...bodyRows, grandRow),
    );
}
