import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { FieldId, ZoneId } from '@repo/design-system/ui/block-pivot-builder-data';
import * as BlockPivotBuilderData from '@repo/design-system/ui/block-pivot-builder-data';
import type { BlockPivotBuilderOptions } from '@repo/design-system/ui/block-pivot-builder-options';
import * as BlockPivotBuilderState from '@repo/design-system/ui/block-pivot-builder-state';
import { blockPivotBuilderState } from '@repo/design-system/ui/block-pivot-builder-update';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockPivotBuilderMount from '@repo/design-system/ui/web/internal/block-pivot-builder-mount';
import { renderPivotTableWeb } from '@repo/design-system/ui/web/internal/block-pivot-builder-table';
import { blockPivotBuilderWeb as web } from '@repo/design-system/ui/web/internal/block-pivot-builder.stylex';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import type { IconNode } from 'lucide';
import { ChevronDown, Download, GripVertical, Shuffle, Trash2 } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockPivotBuilderState.blockPivotBuilderSpec).make({
  ...blockPivotBuilderState,
  view: (h, model) => {
    const p = h.props;
    const view = BlockPivotBuilderState.blockPivotBuilderView(p, model);
    const { labels: words } = view;
    const download = BlockPivotBuilderState.BlockPivotBuilderMessage.Downloaded({ csv: view.csv });
    const { FIELD_INFO, DIMENSIONS, MEASURES, DIM_VALUES, allowed, asDimId, asFieldId, labelOf } =
      view.cube;
    const { zones, hidden } = view;

    const chip = (where: 'pool' | ZoneId, field: FieldId) => {
      const info = FIELD_INFO[field] ?? { label: labelOf(field), kind: 'dimension' as const };
      const placedIn = BlockPivotBuilderData.whereOf(zones, field);
      const primary = where === 'pool' ? placedIn === undefined : true;
      const dragging = model.dragField === field;
      const dim = asDimId(field);
      let suffix = '';
      if (where === 'pool') {
        suffix = placedIn === undefined ? '' : words[placedIn].toLowerCase();
      } else if (where === 'filters' && dim !== undefined) {
        suffix = BlockAnalytics.fill(words.ofCount, {
          n: String(view.selectedOf(dim).length),
          count: String((DIM_VALUES[dim] ?? []).length),
        });
      }
      const menuLabel =
        placedIn === undefined
          ? BlockAnalytics.fill(words.placeIt, { field: info.label })
          : BlockAnalytics.fill(words.moveIt, {
              field: info.label,
              zone: words[placedIn].toLowerCase(),
            });

      return h.div
        .key(`chip-${where}-${field}`)
        .attrs({ 'data-field': field, 'data-where': where })
        .class(css(web.chip, dragging && web.chipDragging))
        .onMount(
          BlockPivotBuilderMount.pivotFocusChildMount({
            seq: primary && model.focusField === field ? model.focusSeq : 0,
          }),
        )
        .children(
          uiIcon(h, { icon: GripVertical, size: 14, className: css(web.chipGrip) }),
          h.span.key('name').class(css(web.chipName)).children(info.label),
          suffix !== '' && h.span.key('suffix').class(css(web.chipSuffix)).children(suffix),
          dropdownMenu(h, {
            key: `pivot-menu-${where}-${field}`,
            trigger: h.button
              .attr('type', 'button')
              .attr('aria-label', menuLabel)
              .class(css(web.chipMenuBtn, blockChromeWeb.interactive, blockChromeWeb.buttonReset))
              .children(uiIcon(h, { icon: ChevronDown, size: 16 })),
            align: 'start',
            nodes: BlockPivotBuilderState.pivotMenuNodes(p, zones, hidden, field),
          }),
        );
    };

    const zoneBox = (zone: ZoneId) => {
      const list = zones[zone];
      const dragField = asFieldId(model.dragField);
      const over = dragField !== undefined && model.dragZone === zone;
      const accepts = dragField !== undefined && allowed(dragField, zone);
      const lit = over && accepts;
      const rendered = list.filter((f) => f !== dragField);
      const marker = h.span.key('drop-mark').attr('aria-hidden', 'true').class(css(web.dropMark));
      const cells: (ReturnType<typeof chip> | typeof marker)[] = rendered.map((f) => chip(zone, f));
      if (lit) {
        cells.splice(BlockPivotBuilderData.clamp(model.dragIndex, 0, cells.length), 0, marker);
      }
      const children: (ReturnType<typeof chip> | typeof marker)[] = lit
        ? cells
        : list.map((f) => chip(zone, f));

      return h.div
        .key(`zone-${zone}`)
        .attrs({
          'data-zone': zone,
          role: 'group',
          'aria-label': BlockAnalytics.fill(words.zoneList, {
            zone: words[zone],
            fields: list.length === 0 ? words.empty : list.map(labelOf).join(', '),
          }),
        })
        .class(css(web.zoneBox, lit && web.zoneBoxLit))
        .children(
          h.h3.key('title').class(css(web.zoneTitle)).children(words[zone]),
          h.div
            .key('chips')
            .class(css(web.zoneChips))
            .children(
              children.length === 0 && !lit
                ? h.span.key('empty').class(css(web.zoneEmpty)).children(words.dropHere)
                : children,
            ),
        );
    };

    const toolButton = (
      label: string,
      note: string,
      icon: IconNode,
      message: typeof BlockPivotBuilderState.BlockPivotBuilderMessage.Type,
      isDownload = false,
    ) => {
      const btn = button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: message,
      }).children(
        uiIcon(h, { icon, size: 14 }),
        label,
        h.span.class(css(blockChromeWeb.srOnly)).children(` ${note}`),
      );
      return isDownload
        ? btn.onMount(
            BlockPivotBuilderMount.pivotDownloadMount({
              seq: model.downloads,
              name: words.fileName,
              text: view.csv,
            }),
          )
        : btn;
    };

    const titleId = h.id('pivot-builder-title');
    const lead = h.div
      .class(css(blockChrome.headerLead))
      .children(
        h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
        p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
      );
    if (p.status !== 'ready' || view.isEmpty) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          h.header.class(css(blockChrome.header)).children(lead),
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockPivotBuilderState.BlockPivotBuilderMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: view.isEmpty,
            labels: words,
            rows: 6,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), p.className)
      .children(
        h.header
          .class(css(blockChrome.header))
          .children(
            lead,
            h.div
              .class(css(web.headerActions))
              .children(
                toolButton(
                  words.swap,
                  words.swapNote,
                  Shuffle,
                  BlockPivotBuilderState.BlockPivotBuilderMessage.Swapped(),
                ),
                toolButton(
                  words.clear,
                  words.clearNote,
                  Trash2,
                  BlockPivotBuilderState.BlockPivotBuilderMessage.Cleared(),
                ),
                toolButton(words.download, words.downloadNote, Download, download, true),
              ),
          ),
        h.div
          .key('builder')
          .class(css(web.builder))
          .onMount(BlockPivotBuilderMount.pivotDragMount({ on: '1' }))
          .children(
            h.div
              .key('pool')
              .attr('data-zone', 'pool')
              .class(
                css(
                  web.pool,
                  model.dragZone === 'pool' && model.dragField !== '' && web.poolActive,
                ),
              )
              .children(
                h.h3.class(css(web.poolHeading)).children(words.groupBy),
                h.div
                  .key('dims')
                  .class(css(web.poolList))
                  .children(DIMENSIONS.map((d) => chip('pool', d))),
                h.h3.class(css(web.poolHeading, web.poolHeadingTop)).children(words.figures),
                h.div
                  .key('measures')
                  .class(css(web.poolList))
                  .children(MEASURES.map((m) => chip('pool', m))),
              ),
            h.div
              .key('zones')
              .class(css(web.zonesPane))
              .children(
                h.p.key('hint').class(css(blockChromeWeb.srOnly)).children(words.hint),
                h.div
                  .class(css(web.zonesGrid))
                  .children(BlockPivotBuilderData.ZONE_IDS.map(zoneBox)),
              ),
          ),
        h.div
          .key('summary')
          .class(css(web.summaryRow))
          .children(
            h.p.key('total').class(css(web.summaryText)).children(view.summary),
            h.label
              .key('shade')
              .class(css(web.shadeLabel))
              .children(
                words.shade,
                switchControl(h, {
                  key: 'pivot-shade',
                  checked: model.shade,
                  onCheckedChange: (on) =>
                    BlockPivotBuilderState.BlockPivotBuilderMessage.Shaded({ on }),
                  attrs: { 'aria-label': words.shade },
                }),
              ),
          ),
        h.div
          .key('table-wrap')
          .attrs({ role: 'region', 'aria-label': words.table, tabindex: '0' })
          .class(css(web.tableWrap))
          .children(
            renderPivotTableWeb(
              h,
              {
                colDimsCount: view.colDims.length,
                values: view.values,
                leaves: view.leaves,
                visibleRows: view.visibleRows,
                folded: view.folded,
                hasColumns: view.hasColumns,
                measureCount: view.measureCount,
                headerLevels: view.headerLevels,
                rowHeadingText: view.rowHeadingText,
                caption: view.caption,
                cell: view.cell,
                formatMeasure: view.formatMeasure,
                shadeRatio: view.shadeRatio,
                labels: words,
                labelOf,
              },
              view.rowDims.length > 0 || view.colDims.length > 0,
            ),
          ),
        h.p
          .key('note')
          .attr('role', 'status')
          .class(css(blockChromeWeb.srOnly))
          .children(model.note),
      );
  },
});

/**
 * Interactive pivot table builder: drag or pick fields into Filters, Columns,
 * Rows, and Values, fold subtotals, toggle cell shading, and export CSV.
 */
export function blockPivotBuilder<M>(h: Html.H<M>, options: BlockPivotBuilderOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockPivotBuilderState.blockPivotBuilderProps(options),
    onEmit: BlockPivotBuilderState.blockPivotBuilderEmit(options),
  });
}
