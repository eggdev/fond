import * as BlockSmallMultiplesData from '@repo/design-system/ui/block-small-multiples-data';
import type { Clinic } from '@repo/design-system/ui/block-small-multiples-data';
import type { BlockSmallMultiplesOptions } from '@repo/design-system/ui/block-small-multiples-options';
import * as BlockSmallMultiplesState from '@repo/design-system/ui/block-small-multiples-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockSmallMultiplesMount from '@repo/design-system/ui/web/internal/block-small-multiples-mount';
import { blockSmallMultiplesWeb as web } from '@repo/design-system/ui/web/internal/block-small-multiples.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Match, Option } from 'effect';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const onGridKeys =
  (last: number) =>
  ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
    const step = shift ? 4 : 1;
    return Match.value(key).pipe(
      Match.whenOr('ArrowLeft', 'ArrowDown', () =>
        BlockSmallMultiplesState.BlockSmallMultiplesMessage.Nudged({ delta: -step }),
      ),
      Match.whenOr('ArrowRight', 'ArrowUp', () =>
        BlockSmallMultiplesState.BlockSmallMultiplesMessage.Nudged({ delta: step }),
      ),
      Match.when('Home', () =>
        BlockSmallMultiplesState.BlockSmallMultiplesMessage.Hovered({ week: 0 }),
      ),
      Match.when('End', () =>
        BlockSmallMultiplesState.BlockSmallMultiplesMessage.Hovered({ week: last }),
      ),
      Match.when('Escape', () =>
        BlockSmallMultiplesState.BlockSmallMultiplesMessage.Hovered({ week: -1 }),
      ),
      Match.option,
      Option.getOrUndefined,
    );
  };

const Control = Html.component(BlockSmallMultiplesState.blockSmallMultiplesSpec).make({
  ...BlockSmallMultiplesState.blockSmallMultiplesState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockSmallMultiplesState.blockSmallMultiplesView(p, model);
    const { labels, order, at, total, shared } = v;
    const titleId = h.id('small-multiples-title');

    const renderCell = (c: Clinic) => {
      const geom = BlockSmallMultiplesData.cellGeometry(c, v.all, shared, 100, 100);
      const value = c.values[at] ?? 0;
      const flat = Math.abs(c.growth) < p.flatBelow;
      const slot = v.slot(c.index);
      const up = c.growth >= 0;
      return h.div
        .key(c.id)
        .attr('data-cell', c.id)
        .class(css(web.cell, model.dim && flat && web.cellDim))
        .children(
          h.div
            .class(css(web.cellHead))
            .children(
              h.span.class(css(web.cellName, blockChromeWeb.truncate)).children(c.name),
              h.span
                .class(css(web.cellValue, blockChromeWeb.tabular))
                .children(rollingNumber(h, { key: `${c.id}-v`, text: v.int(value) })),
            ),
          h.span
            .class(css(web.delta, blockChromeWeb.tabular, up ? web.deltaUp : web.deltaDown))
            .children(
              icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }),
              h.span.class(css(blockChromeWeb.srOnly)).children(up ? labels.up : labels.down),
              v.pct(Math.abs(c.growth)),
              h.span.class(css(blockChromeWeb.srOnly)).children(` ${labels.overPeriod}`),
            ),
          h.div.class(css(web.plotRow)).children(
            h.div
              .class(css(web.plotWrap))
              .onMount(BlockSmallMultiplesMount.plotPointer({ weeks: v.last + 1 }))
              .children(
                h.svg
                  .attrs({
                    viewBox: '0 0 100 100',
                    preserveAspectRatio: 'none',
                    'aria-hidden': 'true',
                  })
                  .class(css(web.plotSvg))
                  .children(
                    h.path.key('area').attrs({
                      d: geom.areaD,
                      fill: `var(--data-${slot}-fill)`,
                      'fill-opacity': '0.14',
                      stroke: 'none',
                    }),
                    h.path.key('total').attrs({
                      d: geom.totalD,
                      fill: 'none',
                      stroke: 'var(--fg-muted)',
                      'stroke-opacity': '0.55',
                      'stroke-width': '1',
                      'stroke-dasharray': '2 2',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                    h.path.key('line').attrs({
                      d: geom.lineD,
                      fill: 'none',
                      stroke: `var(--data-${slot}-ink)`,
                      'stroke-width': '1.75',
                      'stroke-linejoin': 'round',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                  ),
                model.hover >= 0 &&
                  h.div
                    .key('cross')
                    .class(css(web.crosshair))
                    .style({ left: `${geom.x(at)}%` }),
                h.span
                  .key('dot')
                  .attr('aria-hidden', 'true')
                  .class(css(web.dot))
                  .style({
                    left: `${geom.x(at)}%`,
                    top: `${geom.y(value)}%`,
                    backgroundColor: `var(--data-${slot}-ink)`,
                  }),
              ),
            h.div
              .attr('aria-hidden', 'true')
              .class(css(web.yTicks, blockChromeWeb.tabular))
              .children(
                h.span.key('hi').children(v.int(geom.hi)),
                h.span.key('lo').children(v.int(geom.lo)),
              ),
          ),
        );
    };

    const ready = () =>
      h.div.key('ready').children(
        h.div.class(css(web.summaryBar)).children(
          h.p
            .attr('aria-live', 'polite')
            .class(css(web.summaryLead))
            .children(
              h.span.class(css(web.summaryStrong)).children(v.summary),
              h.span.class(css(web.summaryMuted)).children(labels.total),
              h.span
                .class(css(web.summaryStrong))
                .children(rollingNumber(h, { key: 'small-multiples-total', text: v.int(total) })),
            ),
          h.p
            .attr('aria-hidden', 'true')
            .class(css(web.legend))
            .children(
              h.span
                .class(css(web.legendItem))
                .children(h.span.class(css(web.legendSolid)), p.seriesLabel),
              h.span
                .class(css(web.legendItem))
                .children(h.span.class(css(web.legendDashed)), p.totalLabel),
            ),
        ),
        h.div
          .attrs({
            role: 'application',
            tabindex: '0',
            'aria-label': `${p.gridLabel}. ${labels.keysHelp}`,
          })
          .class(css(web.gridFocus))
          .on('keydown', onGridKeys(v.last), { preventDefault: true })
          .on('blur', BlockSmallMultiplesState.BlockSmallMultiplesMessage.Hovered({ week: -1 }))
          .children(
            h.div
              .class(css(web.grid))
              .onMount(BlockSmallMultiplesMount.reorderGrid({ order: model.sort }))
              .children(
                ...order.map((c, i) =>
                  h.div
                    .key(c.id)
                    .attr('data-cell', c.id)
                    .class(
                      css(
                        i % 4 !== 3 && web.cellBorderRight,
                        i < order.length - 4 && web.cellBorderBottom,
                      ),
                    )
                    .children(renderCell(c)),
                ),
              ),
          ),
        h.p.class(css(web.footer)).children(v.flatNote),
      );

    return h.section
      .attr('aria-labelledby', titleId)
      .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
      .class(css(blockChrome.card), p.className)
      .children(
        h.header
          .class(css(blockChrome.header, analytics.header))
          .children(
            h.div
              .class(css(blockChrome.headerLead, analytics.headerLead))
              .children(
                h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
                p.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
              ),
          ),
        h.div.class(css(web.controlsBar)).children(
          blockRangePicker(h, {
            key: 'small-multiples-sort',
            label: labels.sortBy,
            options: v.sorts,
            value: model.sort,
            onChange: (sort) =>
              BlockSmallMultiplesState.BlockSmallMultiplesMessage.PickedSort({ sort }),
          }),
          blockRangePicker(h, {
            key: 'small-multiples-scale',
            label: labels.scale,
            options: v.scales,
            value: model.scale,
            onChange: (scale) =>
              BlockSmallMultiplesState.BlockSmallMultiplesMessage.PickedScale({ scale }),
          }),
          h.label.class(css(web.dimLabel)).children(
            labels.dimFlat,
            switchControl(h, {
              key: 'small-multiples-dim',
              checked: model.dim,
              onCheckedChange: (on) =>
                BlockSmallMultiplesState.BlockSmallMultiplesMessage.DimmedFlat({ on }),
            }),
          ),
        ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockSmallMultiplesState.BlockSmallMultiplesMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: order.length === 0 || p.periods.length === 0,
          labels,
          rows: 4,
          ready,
        }),
      );
  },
});

/**
 * Small multiples: one small chart per series that share one crosshair, a
 * sort, an own or shared scale, and flat-trend dimming.
 */
export function blockSmallMultiples<M>(h: Html.H<M>, options: BlockSmallMultiplesOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockSmallMultiplesState.blockSmallMultiplesProps(options),
    onEmit: BlockSmallMultiplesState.blockSmallMultiplesEmit(options),
  });
}
