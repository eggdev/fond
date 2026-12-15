import * as BlockCohortRetentionData from '@repo/design-system/ui/block-cohort-retention-data';
import * as BlockCohortRetentionState from '@repo/design-system/ui/block-cohort-retention-state';
import type { CohortView } from '@repo/design-system/ui/block-cohort-retention-state';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockCohortRetentionMount from '@repo/design-system/ui/web/internal/block-cohort-retention-mount';
import { blockCohortRetentionWeb as web } from '@repo/design-system/ui/web/internal/block-cohort-retention.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof BlockCohortRetentionState.BlockCohortRetentionMessage.Type>;

function renderCohortTooltip(
  h: H,
  v: CohortView,
  summary: {
    readonly title: string;
    readonly month: string;
    readonly pctText: string;
    readonly keptText: string;
  },
) {
  return h.div.children(
    h.p.class(css(web.tipTitle)).children(summary.title),
    h.div
      .class(css(web.tipRow))
      .children(
        h.span.class(css(web.tipLabel)).children(v.labels.month),
        h.span.class(css(web.tipVal)).children(summary.month),
      ),
    h.div
      .class(css(web.tipRow))
      .children(
        h.span.class(css(web.tipLabel)).children(v.labels.retained),
        h.span.class(css(web.tipVal, web.tipAccent)).children(summary.pctText),
      ),
    h.div
      .class(css(web.tipRow))
      .children(
        h.span.class(css(web.tipLabel)).children(v.labels.size),
        h.span.class(css(web.tipVal)).children(summary.keptText),
      ),
  );
}

export function renderCohortHeatmap(
  h: H,
  v: CohortView,
  heat: { readonly cohort: number; readonly month: number },
) {
  const { cohorts, months, headline, heatFocused, summaryFor } = v;
  const columns = `1fr calc(var(--spacing) * 15) calc(var(--spacing) * 1.75) repeat(${months}, calc(var(--spacing) * 19))`;
  return h.div
    .key('heatmap')
    .class(css(web.panel))
    .children(
      h.p.class(css(web.headline)).attr('aria-live', 'polite').children(headline),
      h.div
        .class(css(web.gridWrap))
        .attrs({
          role: 'grid',
          'aria-label': v.gridLabel,
        })
        .onMount(BlockCohortRetentionMount.cohortGridKeys({ months }))
        .children(
          h.div
            .key('head')
            .attr('role', 'row')
            .class(css(web.gridHeadRow))
            .style({ gridTemplateColumns: columns })
            .children(
              h.span.key('signed').attr('role', 'columnheader').children(v.labels.cohortColumn),
              h.span
                .key('clinics')
                .attr('role', 'columnheader')
                .class(css(web.colRight))
                .children(v.labels.size),
              h.span.key('gap').attr('aria-hidden', 'true'),
              ...globalThis.Array.from({ length: months }, (_, m) =>
                h.span
                  .key(`m${m}`)
                  .attr('role', 'columnheader')
                  .class(css(web.colCenter))
                  .children(String(m)),
              ),
            ),
          ...cohorts.map((cohort, r) =>
            h.div
              .key(cohort.id)
              .attr('role', 'row')
              .class(css(web.gridRow))
              .style({ gridTemplateColumns: columns })
              .children(
                h.span
                  .key('name')
                  .attr('role', 'rowheader')
                  .class(css(web.rowName))
                  .children(cohort.label),
                h.span
                  .key('size')
                  .attr('role', 'gridcell')
                  .class(css(web.rowSize))
                  .children(v.int(cohort.size)),
                h.span.key('gap').attr('aria-hidden', 'true'),
                ...globalThis.Array.from({ length: months }, (_, m) => {
                  const keptVal = cohort.kept[m];
                  if (keptVal === undefined) {
                    return h.span
                      .key(`m${m}`)
                      .attr('role', 'gridcell')
                      .children(
                        h.span.class(css(blockChromeWeb.srOnly)).children(v.labels.notReached),
                      );
                  }
                  const pct = BlockCohortRetentionData.pctOf(cohorts, r, m);
                  const active = heatFocused && heat.cohort === r && heat.month === m;
                  return h.div
                    .key(`m${m}`)
                    .attr('role', 'gridcell')
                    .class(css(web.cellWrap))
                    .children(
                      h.button
                        .key('cell')
                        .attrs({
                          type: 'button',
                          'data-r': String(r),
                          'data-c': String(m),
                          tabindex: r === 0 && m === 0 ? '0' : '-1',
                          'aria-label': v.cellLabel(r, m),
                        })
                        .class(css(web.cellBtn))
                        .style({
                          background: `var(--data-scale-${BlockCohortRetentionData.shadeOf(pct)})`,
                        })
                        .on(
                          'pointerenter',
                          BlockCohortRetentionState.BlockCohortRetentionMessage.CellFocused({
                            cohort: r,
                            month: m,
                          }),
                        )
                        .on(
                          'focus',
                          BlockCohortRetentionState.BlockCohortRetentionMessage.CellFocused({
                            cohort: r,
                            month: m,
                          }),
                        )
                        .on(
                          'pointerleave',
                          BlockCohortRetentionState.BlockCohortRetentionMessage.CellFocused({
                            cohort: -1,
                            month: -1,
                          }),
                        )
                        .on(
                          'blur',
                          BlockCohortRetentionState.BlockCohortRetentionMessage.CellFocused({
                            cohort: -1,
                            month: -1,
                          }),
                        )
                        .children(v.whole(pct)),
                      active &&
                        h.div
                          .key('tip')
                          .attr('role', 'tooltip')
                          .class(css(web.tipBox, m >= months / 2 ? web.tipLeft : web.tipRight))
                          .children(renderCohortTooltip(h, v, summaryFor(r, m))),
                    );
                }),
              ),
          ),
        ),
      h.div
        .class(css(web.legend))
        .attr('aria-hidden', 'true')
        .children(
          ...BlockCohortRetentionData.SHADE_LABELS.map((label, i) =>
            h.span
              .key(label)
              .class(css(web.legendItem))
              .children(
                h.span
                  .key('sw')
                  .class(css(web.legendSwatch))
                  .style({ background: `var(--data-scale-${i + 1})` }),
                label,
              ),
          ),
        ),
    );
}

const movedCurveKey = ({ key }: { readonly key: string }) => {
  let msg: typeof BlockCohortRetentionState.BlockCohortRetentionMessage.Type | undefined;
  if (key === 'ArrowRight') {
    msg = BlockCohortRetentionState.BlockCohortRetentionMessage.CurveMoved({
      dCohort: 0,
      dMonth: 1,
    });
  } else if (key === 'ArrowLeft') {
    msg = BlockCohortRetentionState.BlockCohortRetentionMessage.CurveMoved({
      dCohort: 0,
      dMonth: -1,
    });
  } else if (key === 'ArrowDown') {
    msg = BlockCohortRetentionState.BlockCohortRetentionMessage.CurveMoved({
      dCohort: 1,
      dMonth: 0,
    });
  } else if (key === 'ArrowUp') {
    msg = BlockCohortRetentionState.BlockCohortRetentionMessage.CurveMoved({
      dCohort: -1,
      dMonth: 0,
    });
  } else if (key === 'Escape') {
    msg = BlockCohortRetentionState.BlockCohortRetentionMessage.CurveLeft();
  }
  return msg;
};

export function renderCohortCurves(
  h: H,
  v: CohortView,
  focus: { readonly cohort: number; readonly month: number },
) {
  const { cohorts, months, headline, curveFocused, summaryFor } = v;
  const { cohort, month } = focus;
  const fx = curveFocused ? BlockCohortRetentionData.curveXOf(month, months) : 0;
  const fy = curveFocused
    ? BlockCohortRetentionData.curveYOf(BlockCohortRetentionData.pctOf(cohorts, cohort, month))
    : 0;
  const ticks = [100, 80, 60, 40, 20];

  return h.div
    .key('curves')
    .class(css(web.panel))
    .children(
      h.p.class(css(web.headline)).attr('aria-live', 'polite').children(headline),
      h.div.class(css(web.plotOuter)).children(
        h.div
          .key('plot')
          .class(css(web.plot))
          .attrs({
            role: 'application',
            tabindex: '0',
            'aria-label': v.labels.curvesHelp,
          })
          .on('keydown', movedCurveKey, { preventDefault: true })
          .on(
            'focus',
            BlockCohortRetentionState.BlockCohortRetentionMessage.CurveMoved({
              dCohort: 0,
              dMonth: 0,
            }),
          )
          .on('blur', BlockCohortRetentionState.BlockCohortRetentionMessage.CurveLeft())
          .onMount(
            BlockCohortRetentionMount.cohortCurveHover({
              geo: BlockCohortRetentionData.curveGeoOf(cohorts),
            }),
          )
          .children(
            ...ticks.map((t) =>
              h.div
                .key(`tick-${t}`)
                .attr('aria-hidden', 'true')
                .class(css(web.tickLine))
                .style({ top: `${BlockCohortRetentionData.curveYOf(t) * 100}%` }),
            ),
            h.svg
              .key('lines')
              .attrs({
                viewBox: '0 0 100 100',
                preserveAspectRatio: 'none',
                'aria-hidden': 'true',
                class: css(web.svgLines),
              })
              .children(
                ...cohorts
                  .map((c, i) => ({ row: c.kept, i }))
                  .toSorted((a, b) => Number(a.i === cohort) - Number(b.i === cohort))
                  .map(({ row, i }) => {
                    const baseOpacity = cohort >= 0 ? '0.4' : '0.75';
                    return h.path.key(cohorts[i]?.id ?? String(i)).attrs({
                      d: `M ${row.map((_, m) => `${BlockCohortRetentionData.curveXOf(m, months) * 100} ${BlockCohortRetentionData.curveYOf(BlockCohortRetentionData.pctOf(cohorts, i, m)) * 100}`).join(' L ')}`,
                      fill: 'none',
                      stroke: i === cohort ? 'var(--data-1-ink)' : 'var(--fg-muted)',
                      'stroke-opacity': i === cohort ? '1' : baseOpacity,
                      'stroke-width': i === cohort ? '2.25' : '1',
                      'stroke-linejoin': 'round',
                      'vector-effect': 'non-scaling-stroke',
                    });
                  }),
              ),
            ...ticks.map((t) =>
              h.span
                .key(`ylabel-${t}`)
                .attr('aria-hidden', 'true')
                .class(css(web.yLabel))
                .style({ top: `${BlockCohortRetentionData.curveYOf(t) * 100}%` })
                .children(`${t}%`),
            ),
            ...globalThis.Array.from({ length: months }, (_, m) =>
              h.span
                .key(`xlabel-${m}`)
                .attr('aria-hidden', 'true')
                .class(css(web.xLabel))
                .style({ left: `${BlockCohortRetentionData.curveXOf(m, months) * 100}%` })
                .children(String(m)),
            ),
            h.span
              .key('axis-caption')
              .attr('aria-hidden', 'true')
              .class(css(web.axisCaption))
              .children(v.labels.monthsSince),
            curveFocused &&
              h.div
                .key('cross')
                .attr('aria-hidden', 'true')
                .class(css(web.crosshair))
                .style({ left: `${fx * 100}%` }),
            curveFocused &&
              h.span
                .key('dot')
                .attr('aria-hidden', 'true')
                .class(css(web.focusDot))
                .style({ left: `${fx * 100}%`, top: `${fy * 100}%` }),
            curveFocused &&
              h.div
                .key('tip')
                .attr('role', 'status')
                .class(css(web.tipBox))
                .style({
                  left: fx > 0.6 ? `calc(${fx * 100}% - 16px)` : `calc(${fx * 100}% + 16px)`,
                  top: `max(0px, calc(${fy * 100}% - 60px))`,
                  transform: fx > 0.6 ? 'translateX(-100%)' : undefined,
                })
                .children(renderCohortTooltip(h, v, summaryFor(cohort, month))),
          ),
      ),
    );
}
