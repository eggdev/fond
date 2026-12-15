import type { BlockActivityTerrainOptions } from '@repo/design-system/ui/block-activity-terrain-options';
import * as BlockActivityTerrainState from '@repo/design-system/ui/block-activity-terrain-state';
import { blockActivityTerrainView } from '@repo/design-system/ui/block-activity-terrain-view';
import {
  blockActivityTerrain as blockActivityTerrainStyles,
  terrainDelta,
  terrainScale,
} from '@repo/design-system/ui/styles/block-activity-terrain';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { blockActivityTerrainWeb as web } from '@repo/design-system/ui/web/internal/block-activity-terrain.stylex';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { terrainCanvas } from '@repo/design-system/ui/web/internal/block-terrain-mount';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUp, Maximize, Minus, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockActivityTerrainState.blockActivityTerrainSpec).make({
  ...BlockActivityTerrainState.blockActivityTerrainState,
  view: (h, model) => {
    const p = h.props;
    const v = blockActivityTerrainView(p, model);
    const { labels: words, figure, status, day, dayTotal, total, peak, delta, up, rows } = v;
    const { view } = model;
    const titleId = h.id('activity-terrain-title');

    const square = (
      key: string,
      label: string,
      message: typeof BlockActivityTerrainState.BlockActivityTerrainMessage.Type,
      icon: typeof Plus,
    ) =>
      h.button
        .key(key)
        .attrs({ type: 'button', 'aria-label': label })
        .class(
          css(
            blockChrome.button,
            blockChrome.outline,
            blockChrome.roundedLg,
            blockActivityTerrainStyles.square,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
          ),
        )
        .on('click', message)
        .children(uiIcon(h, { icon, size: 16 }));

    const stat = (id: string, last: boolean) =>
      h.div
        .key(id)
        .class(css(blockActivityTerrainStyles.stat, !last && blockActivityTerrainStyles.statRule));
    const label = (text: string) =>
      h.span.class(css(blockActivityTerrainStyles.statLabel)).children(text);
    const line = () => h.div.class(css(blockActivityTerrainStyles.statLine));

    const header = h.header.class(css(blockActivityTerrainStyles.top)).children(
      h.div
        .class(css(blockActivityTerrainStyles.lead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
        ),
      blockRangePicker(h, {
        key: 'activity-terrain-view',
        label: words.view,
        options: v.modeOptions,
        value: model.mode,
        onChange: (value) => {
          const mode = BlockActivityTerrainState.modeOf(value);
          return mode === undefined
            ? undefined
            : BlockActivityTerrainState.BlockActivityTerrainMessage.SetMode({ mode });
        },
      }),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockActivityTerrainState.BlockActivityTerrainMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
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
        header,
        h.div.class(css(blockActivityTerrainStyles.controls)).children(
          blockRangePicker(h, {
            key: 'activity-terrain-figure',
            label: words.figure,
            options: v.figureOptions,
            value: figure.id,
            onChange: (value) =>
              BlockActivityTerrainState.BlockActivityTerrainMessage.SetFigure({ figure: value }),
          }),
          h.div
            .attr('aria-hidden', 'true')
            .class(css(blockActivityTerrainStyles.legend))
            .children(
              words.fewer,
              [
                terrainScale.s1,
                terrainScale.s2,
                terrainScale.s3,
                terrainScale.s4,
                terrainScale.s5,
              ].map((scale, i) =>
                h.span.key(`legend-${i}`).class(css(blockActivityTerrainStyles.swatch, scale)),
              ),
              words.more,
            ),
        ),
        h.div.class(css(blockActivityTerrainStyles.stage)).children(
          h.canvas
            .attrs({
              role: 'application',
              tabindex: '0',
              'aria-label': `${v.gridLabel} ${words.keysHelp}`,
            })
            .class(css(web.canvas))
            .onMount(
              terrainCanvas({
                counts: figure.counts,
                max: v.stats.max,
                peakHour: v.stats.peakHour,
                open: p.open,
                days: v.dayShort,
                hours: v.axisHours,
                mode: model.mode,
                cell: model.cell,
                flown: model.flown,
                flat: model.flat,
                yaw: view.yaw,
                pitch: view.pitch,
                zoom: view.zoom,
                x: view.x,
                y: view.y,
              }),
            ),
          h.p.class(css(blockActivityTerrainStyles.hint, web.hint)).children(words.hint),
          h.div
            .attrs({ role: 'group', 'aria-label': words.view })
            .class(css(blockActivityTerrainStyles.zoom))
            .children(
              square(
                'zoom-out',
                words.zoomOut,
                BlockActivityTerrainState.BlockActivityTerrainMessage.ZoomBy({ factor: 1 / 1.3 }),
                Minus,
              ),
              square(
                'zoom-in',
                words.zoomIn,
                BlockActivityTerrainState.BlockActivityTerrainMessage.ZoomBy({ factor: 1.3 }),
                Plus,
              ),
              square(
                'fit',
                words.fit,
                BlockActivityTerrainState.BlockActivityTerrainMessage.Reset(),
                Maximize,
              ),
            ),
        ),
        h.p.attr('role', 'status').class(css(blockActivityTerrainStyles.status)).children(status),
        h.div.children(
          h.table
            .class(css(blockChromeWeb.srOnly))
            .children(
              h.caption.children(v.caption),
              h.thead.children(
                h.tr.children(
                  h.th.attr('scope', 'col').children(words.day),
                  h.th.attr('scope', 'col').children(words.total),
                  h.th.attr('scope', 'col').children(words.busiestHour),
                ),
              ),
              h.tbody.children(
                rows.map((row) =>
                  h.tr
                    .key(row.name)
                    .children(
                      h.th.attr('scope', 'row').children(row.name),
                      h.td.children(row.total),
                      h.td.children(row.busiest),
                    ),
                ),
              ),
            ),
        ),
        h.div
          .class(css(blockActivityTerrainStyles.stats))
          .children(
            stat('total', false).children(
              label(v.thisWeek),
              line().children(
                h.span
                  .class(css(blockActivityTerrainStyles.big))
                  .children(rollingNumber(h, { key: 'terrain-total', text: total })),
                h.span
                  .class(
                    css(
                      blockActivityTerrainStyles.delta,
                      blockChromeWeb.tabular,
                      up ? terrainDelta.up : terrainDelta.down,
                    ),
                  )
                  .children(
                    uiIcon(h, { icon: ArrowUp, size: 12, className: css(!up && web.flipped) }),
                    h.span.class(css(blockChromeWeb.srOnly)).children(up ? words.up : words.down),
                    delta,
                  ),
              ),
            ),
            stat('peak', false).children(
              label(words.peakHour),
              line().children(
                h.span
                  .class(css(blockActivityTerrainStyles.mid))
                  .children(rollingNumber(h, { key: 'terrain-peak', text: peak })),
              ),
            ),
            stat('busiest', true).children(
              label(words.busiestDay),
              line().children(
                h.span.class(css(blockActivityTerrainStyles.mid)).children(day),
                h.span
                  .class(css(blockActivityTerrainStyles.statSub))
                  .children(`${dayTotal} ${figure.noun}`),
              ),
            ),
          ),
      );
  },
});

/**
 * A week of hourly activity as a 3D terrain on a canvas. Drag to turn it,
 * pinch, use the wheel (with the canvas focused) or the buttons to zoom, click a
 * column to fly in to that hour, or flatten the terrain into a heatmap. The
 * table under the canvas is the plain-text version of the same numbers.
 */
export function blockActivityTerrain<M>(h: Html.H<M>, options: BlockActivityTerrainOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockActivityTerrainState.blockActivityTerrainProps(
      options,
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    ),
    onEmit: BlockActivityTerrainState.blockActivityTerrainEmit(options),
  });
}
