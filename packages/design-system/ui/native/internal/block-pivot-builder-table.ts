import { Pressable } from '@effect/ui-native/kit';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { MeasureId, RowNode } from '@repo/design-system/ui/block-pivot-builder-data';
import type { BlockPivotBuilderLabels } from '@repo/design-system/ui/block-pivot-builder-options';
import * as BlockPivotBuilderState from '@repo/design-system/ui/block-pivot-builder-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronRight } from 'lucide';

type TableViewData = {
  readonly values: ReadonlyArray<MeasureId>;
  readonly leaves: ReadonlyArray<ReadonlyArray<string>>;
  readonly visibleRows: ReadonlyArray<RowNode>;
  readonly folded: ReadonlySet<string>;
  readonly hasColumns: boolean;
  readonly rowHeadingText: string;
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

export function renderPivotTableNative(
  h: ThemedH<typeof BlockPivotBuilderState.BlockPivotBuilderMessage.Type>,
  data: TableViewData,
  hasAnyRowsOrCols: boolean,
) {
  const { theme } = h.reads;
  const mutedText = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    color: theme.fgMuted,
  };
  const cellText = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    color: theme.fg,
    fontVariant: ['tabular-nums'] as const,
  };

  if (data.values.length === 0 || (!hasAnyRowsOrCols && data.values.length === 0)) {
    return h.view
      .key('empty-table')
      .style({
        alignItems: 'center',
        gap: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: theme.line,
        paddingVertical: 32,
        paddingHorizontal: 16,
      })
      .children(
        h.text
          .style({ ...mutedText, textAlign: 'center' })
          .children(data.values.length === 0 ? data.labels.touchHint : data.labels.nothing),
        button(h, {
          variant: 'outline',
          size: 'sm',
          onPress: BlockPivotBuilderState.BlockPivotBuilderMessage.Restored(),
        })
          .prop('accessibilityLabel', data.labels.restore)
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 13,
                color: theme.fg,
              })
              .children(data.labels.restore),
          ),
      );
  }

  const emptyPath: ReadonlyArray<string> = [];
  const measureCols = [...(data.hasColumns ? data.leaves : []), emptyPath];
  const colWidth = 88;
  const leadWidth = 176;

  const rowCells = (rowPath: ReadonlyArray<string>, strong: boolean, shaded: boolean) =>
    measureCols.flatMap((col, ci) =>
      data.values.map((m) => {
        const isTotal = ci === measureCols.length - 1 && data.hasColumns;
        const n = isTotal ? data.cell(m, rowPath, []) : data.cell(m, rowPath, col);
        const pct = shaded && !isTotal ? data.shadeRatio(m, n) : 0;
        return h.view
          .key(`${col.join('/') || 'total'}-${m}`)
          .style({
            width: colWidth,
            paddingHorizontal: 8,
            paddingVertical: 8,
            alignItems: 'flex-end',
            justifyContent: 'center',
            backgroundColor:
              pct > 0 ? BlockColors.withAlpha(theme.data1Fill, pct / 100) : 'transparent',
          })
          .children(
            h.text
              .style({ ...cellText, fontWeight: strong ? '600' : '400' })
              .children(data.formatMeasure(m, n)),
          );
      }),
    );

  const headerRow = h.view
    .key('head')
    .style({
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      paddingBottom: 6,
    })
    .children(
      h.view
        .style({ width: leadWidth, paddingHorizontal: 8, justifyContent: 'flex-end' })
        .children(h.text.style(mutedText).children(data.rowHeadingText)),
      ...measureCols.flatMap((col, ci) =>
        data.values.map((m) => {
          const isTotal = col.length === 0;
          const label = isTotal
            ? BlockAnalytics.fill(data.labels.totalOf, { measure: data.labelOf(m) })
            : `${col.join(' ')} ${data.labelOf(m)}`;
          return h.view
            .key(`h-${ci}-${m}`)
            .style({ width: colWidth, paddingHorizontal: 8, alignItems: 'flex-end' })
            .children(
              h.text
                .style({ ...mutedText, textAlign: 'right', fontWeight: isTotal ? '600' : '400' })
                .children(label),
            );
        }),
      ),
    );

  const bodyRows = data.visibleRows.map((node) => {
    const isFolded = data.folded.has(node.key);
    const lead = node.leaf
      ? h.view
          .style({
            width: leadWidth,
            paddingLeft: node.depth === 0 ? 8 : 22,
            paddingRight: 8,
            paddingVertical: 8,
            justifyContent: 'center',
          })
          .children(h.text.style(cellText).children(node.label))
      : Pressable(h, {
          onPress: () => BlockPivotBuilderState.BlockPivotBuilderMessage.Folded({ key: node.key }),
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop(
            'accessibilityLabel',
            BlockAnalytics.fill(isFolded ? data.labels.unfold : data.labels.fold, {
              name: node.label,
            }),
          )
          .style({
            width: leadWidth,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingLeft: node.depth === 0 ? 8 : 22,
            paddingRight: 8,
            paddingVertical: 8,
          })
          .children(
            icon(h, {
              icon: isFolded ? ChevronRight : ChevronDown,
              size: 14,
              color: theme.fgMuted,
            }),
            h.text
              .style({ ...cellText, fontWeight: '600', flexShrink: 1 })
              .children(`${node.label} subtotal`),
          );

    return h.view
      .key(`row-${node.key}`)
      .style({
        flexDirection: 'row',
        borderBottomWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(lead, ...rowCells(node.path, !node.leaf, node.leaf));
  });

  const grandRow = h.view
    .key('grand')
    .style({ flexDirection: 'row' })
    .children(
      h.view
        .style({ width: leadWidth, paddingHorizontal: 8, paddingVertical: 8 })
        .children(
          h.text.style({ ...cellText, fontWeight: '600' }).children(data.labels.grandTotal),
        ),
      ...rowCells([], true, false),
    );

  return h.scroll
    .horizontal()
    .key('table-scroll')
    .children(h.view.children(headerRow, ...bodyRows, grandRow));
}
