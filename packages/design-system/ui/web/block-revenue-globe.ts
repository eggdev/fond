import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockRevenueGlobeGeo from '@repo/design-system/ui/block-revenue-globe-geo';
import type { BlockRevenueGlobeOptions } from '@repo/design-system/ui/block-revenue-globe-options';
import * as BlockRevenueGlobeState from '@repo/design-system/ui/block-revenue-globe-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { GlobeDrag } from '@repo/design-system/ui/web/internal/block-revenue-globe-parts';
import { blockRevenueGlobeWeb as web } from '@repo/design-system/ui/web/internal/block-revenue-globe.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Maximize, Minus, Pause, Play, Plus, RotateCw } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const STAGE_W = 540;
const STAGE_H = 420;

/** A region's categorical slot as its fill. */
const slotFill = (slot: number) => `var(--data-${slot}-fill)`;

const Control = Html.component(BlockRevenueGlobeState.blockRevenueGlobeSpec).make({
  ...BlockRevenueGlobeState.blockRevenueGlobeState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockRevenueGlobeState.blockRevenueGlobeView(p, model);
    const { labels: words, t, totals, ranked, top, topMax, hours, hourMax, inReplay, status } = v;
    const { clock, fmtMoney, fmtCount } = v;
    const titleId = h.id('revenue-globe-title');
    const scene = BlockRevenueGlobeState.buildGlobeScene(p, model, STAGE_W, STAGE_H);

    const cityButton = (
      r: (typeof ranked)[number],
      children: ReadonlyArray<
        View.Content<typeof BlockRevenueGlobeState.BlockRevenueGlobeMessage.Type>
      >,
    ) =>
      h.button
        .attr('type', 'button')
        .attr('aria-pressed', model.city === r.c.id ? 'true' : 'false')
        .class(css(web.cityBtn))
        .on(
          'click',
          BlockRevenueGlobeState.BlockRevenueGlobeMessage.Select({
            city: model.city === r.c.id ? '' : r.c.id,
          }),
        )
        .children(children);

    const lead = h.div
      .class(css(blockChrome.headerLead))
      .children(
        h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
        p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
      );
    const header = h.header.class(css(web.header)).children(
      lead,
      h.div.class(css(web.headerControls)).children(
        h.span
          .class(css(web.liveBadge, inReplay ? web.replayTone : web.liveTone))
          .children(
            h.span.attr('aria-hidden', 'true').class(css(web.liveDot)),
            inReplay ? words.replay : words.live,
          ),
        h.span
          .class(css(web.clockText, blockChromeWeb.tabular))
          .children(rollingNumber(h, { key: 'rg-clock', text: clock(t) })),
        button(h, {
          variant: 'outline',
          size: 'sm',
          onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Replay(),
        })
          .attr('aria-label', words.replayToday)
          .children(icon(h, { icon: RotateCw, size: 16 }), words.replayToday),
        button(h, {
          variant: 'outline',
          size: 'icon-sm',
          onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.ToggleSpin(),
        })
          .attr('aria-label', model.spin ? words.pause : words.resume)
          .attr('aria-pressed', model.spin ? 'false' : 'true')
          .children(icon(h, { icon: model.spin ? Pause : Play, size: 16 })),
      ),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          h.header.class(css(web.header)).children(lead),
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockRevenueGlobeState.BlockRevenueGlobeMessage.Retried()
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
      .class(css(blockChrome.card, web.container), p.className)
      .children(
        header,
        h.div.class(css(web.mainGrid)).children(
          h.div.class(css(web.stageWrap)).children(
            h.svg
              .attrs({
                viewBox: `0 0 ${STAGE_W} ${STAGE_H}`,
                tabindex: '0',
                role: 'img',
                'aria-label': words.globeHelp,
                class: css(web.stageSvg),
              })
              .onMount(GlobeDrag({}))
              .on(
                'keydown',
                ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
                  const step = shift ? 0.28 : 0.14;
                  if (key === 'Escape') {
                    return BlockRevenueGlobeState.BlockRevenueGlobeMessage.Select({ city: '' });
                  }
                  if (key === 'ArrowLeft') {
                    return BlockRevenueGlobeState.BlockRevenueGlobeMessage.Turned({
                      dyaw: -step,
                      dpitch: 0,
                    });
                  }
                  if (key === 'ArrowRight') {
                    return BlockRevenueGlobeState.BlockRevenueGlobeMessage.Turned({
                      dyaw: step,
                      dpitch: 0,
                    });
                  }
                  if (key === 'ArrowUp') {
                    return BlockRevenueGlobeState.BlockRevenueGlobeMessage.Turned({
                      dyaw: 0,
                      dpitch: step * 0.7,
                    });
                  }
                  if (key === 'ArrowDown') {
                    return BlockRevenueGlobeState.BlockRevenueGlobeMessage.Turned({
                      dyaw: 0,
                      dpitch: -step * 0.7,
                    });
                  }
                  if (key === '+' || key === '=') {
                    return BlockRevenueGlobeState.BlockRevenueGlobeMessage.Zoom({ dir: 'in' });
                  }
                  return key === '-'
                    ? BlockRevenueGlobeState.BlockRevenueGlobeMessage.Zoom({ dir: 'out' })
                    : undefined;
                },
                { preventDefault: false },
              )
              .children(
                h.circle.attrs({
                  cx: String(scene.cx),
                  cy: String(scene.cy),
                  r: String(scene.radius),
                  fill: 'var(--surface-raised)',
                  stroke: 'var(--line)',
                  'stroke-width': '1',
                }),
                scene.dots.map((d, i) =>
                  h.path.key(`d-${i}`).attrs({
                    d: BlockRevenueGlobeGeo.circlePath(d.x, d.y, 1.2),
                    fill: 'var(--fg-muted)',
                    'fill-opacity': String(d.alpha),
                  }),
                ),
                scene.arcs.map((a, i) =>
                  h.path.key(`a-${i}`).attrs({
                    d: a.d,
                    fill: 'none',
                    stroke: slotFill(a.slot),
                    'stroke-width': '1.5',
                    'stroke-opacity': '0.85',
                  }),
                ),
                scene.cities.map((c) =>
                  h.g.key(`c-${c.id}`).children(
                    h.path
                      .attrs({
                        d: BlockRevenueGlobeGeo.circlePath(c.x, c.y, c.r),
                        fill: slotFill(c.slot),
                        'fill-opacity': c.dim ? '0.35' : '1',
                      })
                      .on(
                        'click',
                        BlockRevenueGlobeState.BlockRevenueGlobeMessage.Select({
                          city: model.city === c.id ? '' : c.id,
                        }),
                      ),
                    c.chosen &&
                      h.circle.attrs({
                        cx: String(c.x),
                        cy: String(c.y),
                        r: String(c.r + 3.5),
                        fill: 'none',
                        stroke: 'var(--fg)',
                        'stroke-width': '2',
                      }),
                  ),
                ),
                scene.hq !== null &&
                  h.g.key('hq').children(
                    h.circle.attrs({
                      cx: String(scene.hq.x),
                      cy: String(scene.hq.y),
                      r: '6',
                      fill: 'none',
                      stroke: 'var(--fg)',
                      'stroke-width': '2',
                    }),
                    h.path.attrs({
                      d: BlockRevenueGlobeGeo.circlePath(scene.hq.x, scene.hq.y, 2.2),
                      fill: 'var(--fg)',
                    }),
                  ),
              ),
            h.p.class(css(web.stageHint)).children(words.hint),
            h.div.class(css(web.zoomGroup)).children(
              button(h, {
                variant: 'outline',
                size: 'icon-sm',
                onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Zoom({ dir: 'out' }),
              })
                .attr('aria-label', words.zoomOut)
                .children(icon(h, { icon: Minus, size: 16 })),
              button(h, {
                variant: 'outline',
                size: 'icon-sm',
                onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Zoom({ dir: 'in' }),
              })
                .attr('aria-label', words.zoomIn)
                .children(icon(h, { icon: Plus, size: 16 })),
              button(h, {
                variant: 'outline',
                size: 'icon-sm',
                onPress: BlockRevenueGlobeState.BlockRevenueGlobeMessage.Reset(),
              })
                .attr('aria-label', words.fit)
                .children(icon(h, { icon: Maximize, size: 16 })),
            ),
          ),
          h.div.class(css(web.sidebar)).children(
            h.div
              .class(css(web.kpisRow))
              .children(
                h.div.children(
                  h.p.class(css(web.kpiLabel)).children(words.revenue),
                  h.p
                    .class(css(web.kpiValue, blockChromeWeb.tabular))
                    .children(
                      rollingNumber(h, { key: 'rg-revenue', text: fmtMoney(totals.revenue) }),
                    ),
                ),
                h.div.children(
                  h.p.class(css(web.kpiLabel)).children(words.payments),
                  h.p
                    .class(css(web.kpiValue, blockChromeWeb.tabular))
                    .children(rollingNumber(h, { key: 'rg-count', text: fmtCount(totals.count) })),
                ),
              ),
            h.ul
              .class(css(web.topList))
              .attr('aria-label', words.topCities)
              .children(
                top.map((r) =>
                  h.li.key(r.c.id).children(
                    cityButton(r, [
                      h.span.class(css(web.cityRow)).children(
                        h.span
                          .class(
                            css(
                              blockChromeWeb.truncate,
                              model.city === r.c.id && web.cityNameActive,
                            ),
                          )
                          .children(r.c.name),
                        h.span.class(css(blockChromeWeb.tabular)).children(
                          rollingNumber(h, {
                            key: `rg-top-${r.c.id}`,
                            text: fmtMoney(r.revenue),
                          }),
                        ),
                      ),
                      h.span
                        .attr('aria-hidden', 'true')
                        .class(css(web.cityBar))
                        .style({
                          width: `${(r.revenue / topMax) * 100}%`,
                          backgroundColor: slotFill(v.slotOf(r.c.region)),
                        }),
                    ]),
                  ),
                ),
              ),
            h.details.children(
              h.summary
                .class(css(web.allSummary))
                .children(BlockAnalytics.fill(words.allCities, { count: String(p.cities.length) })),
              h.ul.class(css(web.allList)).children(
                ranked.map((r) =>
                  h.li.key(`all-${r.c.id}`).children(
                    cityButton(r, [
                      h.span.class(css(web.allRow)).children(
                        h.span
                          .class(css(model.city === r.c.id && web.cityNameActive))
                          .children(r.c.name),
                        h.span.class(css(blockChromeWeb.tabular)).children(
                          BlockAnalytics.fill(words.cityRow, {
                            revenue: fmtMoney(r.revenue),
                            count: fmtCount(r.count),
                          }),
                        ),
                      ),
                    ]),
                  ),
                ),
              ),
            ),
          ),
        ),
        h.p.attr('role', 'status').class(css(web.statusLine)).children(status),
        h.div.class(css(web.timelinePad)).children(
          h.div.class(css(web.timelineBox)).children(
            h.div
              .class(css(web.barsRow))
              .attr('aria-hidden', 'true')
              .children(
                hours.sums.map((sum, hr) =>
                  h.div
                    .key(`bar-${hr}`)
                    .class(css(web.hourBar))
                    .style({
                      height: `${(sum / hourMax) * 100}%`,
                      backgroundColor: slotFill(v.slotOf(hours.lead[hr] ?? '')),
                      opacity: sum === 0 ? '0' : '0.92',
                    }),
                ),
              ),
            h.div
              .class(css(web.cursorLine))
              .attr('aria-hidden', 'true')
              .style({ left: `${(t / 1440) * 100}%` }),
            slider(h, {
              key: 'revenue-globe-time',
              className: css(web.sliderOverlay) ?? '',
              value: [Math.min(t, 1440)],
              min: 0,
              max: 1440,
              step: 10,
              onValueChange: (to) =>
                BlockRevenueGlobeState.BlockRevenueGlobeMessage.Seek({ to: to[0] ?? 0 }),
            }),
          ),
          h.div
            .class(css(web.axisLabels, blockChromeWeb.tabular))
            .attr('aria-hidden', 'true')
            .children(
              [0, 6, 12, 18, 24].map((hr) =>
                h.span
                  .key(`lbl-${hr}`)
                  .class(css(web.axisTick, hr === 24 ? web.axisEnd : hr > 0 && web.axisMid))
                  .style({ left: `${(hr / 24) * 100}%` })
                  .children(v.axisHour(hr)),
              ),
            ),
        ),
      );
  },
});

/**
 * A day of payments arriving at a head office on a turning globe, with the
 * running total, the top cities and revenue by hour. Replay walks the day.
 */
export function blockRevenueGlobe<M>(h: Html.H<M>, options: BlockRevenueGlobeOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockRevenueGlobeState.blockRevenueGlobeProps(options),
    onEmit: BlockRevenueGlobeState.blockRevenueGlobeEmit(options),
  });
}
