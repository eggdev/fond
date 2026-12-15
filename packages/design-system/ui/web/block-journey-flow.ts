import * as BlockJourneyFlowData from '@repo/design-system/ui/block-journey-flow-data';
import type { JourneyLink, JourneyNode } from '@repo/design-system/ui/block-journey-flow-data';
import type { BlockJourneyFlowOptions } from '@repo/design-system/ui/block-journey-flow-options';
import * as BlockJourneyFlowState from '@repo/design-system/ui/block-journey-flow-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockJourneyFlowWeb as web } from '@repo/design-system/ui/web/internal/block-journey-flow.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const NAV_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'Enter',
  ' ',
  'Escape',
]);

const MINUS = '\u2212';
const fillOf = (slot: number) => `var(--data-${slot}-fill)`;
const inkOf = (slot: number) => `var(--data-${slot}-ink)`;

const Control = Html.component(BlockJourneyFlowState.blockJourneyFlowSpec).make({
  ...BlockJourneyFlowState.blockJourneyFlowState,
  view: (h, model) => {
    const p = h.props;
    const v = BlockJourneyFlowState.blockJourneyFlowView(p, model);
    const { j, labels: words, tab, trace, tracedChannel } = v;
    const titleId = h.id('journey-flow-title');
    const optionId = (hit: string) => h.id(`journey-${hit.replace(':', '-')}`);

    const lit = (l: JourneyLink): boolean => {
      if (trace === '') {
        return true;
      }
      if (trace.startsWith('c:')) {
        return false;
      }
      if (trace.startsWith('l:')) {
        return trace === l.hit;
      }
      return l.from === trace || l.to === trace;
    };

    const linkShapes = j.links.flatMap((l) => {
      const full = lit(l);
      let dim = 0.12;
      if (trace === '') {
        dim = 0.4;
      } else if (full) {
        dim = 0.5;
      }
      const shapes = [
        h.path
          .key(`link-${l.hit}-${l.to}`)
          .attrs({ d: j.linkPath(l), fill: fillOf(l.slot), 'fill-opacity': String(dim) })
          .on('pointerenter', BlockJourneyFlowState.BlockJourneyFlowMessage.Hovered({ hit: l.hit }))
          .on('pointerleave', BlockJourneyFlowState.BlockJourneyFlowMessage.Hovered({ hit: '' }))
          .on('click', BlockJourneyFlowState.BlockJourneyFlowMessage.Clicked({ hit: l.hit })),
      ];
      if (tracedChannel !== undefined) {
        const d = j.subPath(l, tracedChannel);
        if (d !== '') {
          shapes.push(
            h.path
              .key(`sub-${l.hit}-${l.to}`)
              .attrs({ d, fill: fillOf(l.slot), 'fill-opacity': '0.55' })
              .on(
                'pointerenter',
                BlockJourneyFlowState.BlockJourneyFlowMessage.Hovered({ hit: l.hit }),
              )
              .on(
                'pointerleave',
                BlockJourneyFlowState.BlockJourneyFlowMessage.Hovered({ hit: '' }),
              )
              .on('click', BlockJourneyFlowState.BlockJourneyFlowMessage.Clicked({ hit: l.hit })),
          );
        }
      }
      return shapes;
    });

    const nodeOption = (n: JourneyNode, color: string) =>
      h.div
        .key(`node-${n.hit}`)
        .attr('id', optionId(n.hit))
        .attr('role', 'option')
        .attr('aria-label', j.optionLabel(n.hit))
        .attr('aria-selected', trace === n.hit ? 'true' : 'false')
        .class(css(web.nodeOption, model.focused && model.active === n.hit && web.nodeFocused))
        .style({
          left: `${n.x}%`,
          top: `${n.top}%`,
          width: `${BlockJourneyFlowData.NODE_W}%`,
          height: `${n.height}%`,
          background: color,
        })
        .on('pointerenter', BlockJourneyFlowState.BlockJourneyFlowMessage.Hovered({ hit: n.hit }))
        .on('pointerleave', BlockJourneyFlowState.BlockJourneyFlowMessage.Hovered({ hit: '' }))
        .on('click', BlockJourneyFlowState.BlockJourneyFlowMessage.Clicked({ hit: n.hit }));

    const valueLine = (count: string, pct: string | undefined) =>
      h.span
        .class(css(web.valueLine))
        .children(
          h.span.class(css(web.valueCount)).children(count),
          pct === undefined ? '' : h.span.class(css(web.valuePct)).children(pct),
        );

    const labelBox = (
      hit: string,
      posStyle: globalThis.Record<string, string>,
      rightAlign: boolean,
      name: string,
      color: string | undefined,
      value: View.Content<typeof BlockJourneyFlowState.BlockJourneyFlowMessage.Type, never>,
    ) =>
      h.div
        .key(`label-${hit}`)
        .attr('aria-hidden', 'true')
        .class(css(web.labelBox, rightAlign ? web.textRight : web.textLeft))
        .style(posStyle)
        .on('pointerenter', BlockJourneyFlowState.BlockJourneyFlowMessage.Hovered({ hit }))
        .on('pointerleave', BlockJourneyFlowState.BlockJourneyFlowMessage.Hovered({ hit: '' }))
        .on('click', BlockJourneyFlowState.BlockJourneyFlowMessage.Clicked({ hit }))
        .children(
          h.span
            .class(css(web.labelName))
            .style(color === undefined ? {} : { color })
            .children(name),
          value,
        );

    const nodeLabels = [
      ...j.channelIds.map((c, idx) => {
        const n = j.sourceNodes[idx];
        const ch = j.channels[c];
        return n === undefined || ch === undefined
          ? ''
          : labelBox(
              n.hit,
              {
                left: '0%',
                top: `${n.top + n.height / 2}%`,
                transform: 'translate(calc(-100% - 10px), -50%)',
              },
              true,
              ch.name,
              inkOf(ch.slot),
              valueLine(j.fmt(ch.steps[0] ?? 0), j.percent(ch.steps[0] ?? 0, j.totals[0] ?? 0)),
            );
      }),
      ...j.stepNodes.map((n, k) =>
        k < j.last
          ? labelBox(
              n.hit,
              {
                left: `calc(${n.x + BlockJourneyFlowData.NODE_W}% - 6px)`,
                top: `${n.top}%`,
                transform: 'translate(-100%, calc(-100% - 6px))',
              },
              true,
              j.stepNames[k] ?? '',
              k === 0 ? undefined : inkOf(BlockJourneyFlowData.STEP_SLOT),
              valueLine(
                j.fmt(j.totals[k] ?? 0),
                k === 0 ? undefined : j.percent(j.totals[k] ?? 0, j.totals[0] ?? 0),
              ),
            )
          : labelBox(
              n.hit,
              {
                left: `calc(${n.x + BlockJourneyFlowData.NODE_W}% + 10px)`,
                top: `${n.top + n.height / 2}%`,
                transform: 'translateY(-50%)',
              },
              false,
              j.stepNames[k] ?? '',
              inkOf(BlockJourneyFlowData.STEP_SLOT),
              valueLine(j.fmt(j.totals[k] ?? 0), j.percent(j.totals[k] ?? 0, j.totals[0] ?? 0)),
            ),
      ),
      ...j.dropNodes.map((n, k) =>
        labelBox(
          n.hit,
          {
            left: `calc(${n.x + BlockJourneyFlowData.NODE_W}% + 10px)`,
            top: `${n.top + n.height / 2}%`,
            transform: 'translateY(-50%)',
          },
          false,
          j.dropNames[k] ?? '',
          inkOf(BlockJourneyFlowData.DROP_SLOT),
          valueLine(
            `${MINUS}${j.fmt((j.totals[k] ?? 0) - (j.totals[k + 1] ?? 0))}`,
            j.dropPercent(j.totals[k + 1] ?? 0, j.totals[k] ?? 1),
          ),
        ),
      ),
    ];

    const kpi = (key: string, label: string, text: string, border: boolean) =>
      h.div
        .key(`kpi-${key}`)
        .class(css(web.kpiCell, border && web.kpiRule))
        .children(
          h.p.class(css(web.kpiLabel)).children(label),
          h.p
            .class(css(web.kpiValue, blockChromeWeb.tabular))
            .children(rollingNumber(h, { key: `kpi-${key}`, text })),
        );

    const header = h.header.class(css(blockChrome.header)).children(
      h.div
        .class(css(blockChrome.headerLead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
        ),
      p.channels.length > 1 &&
        blockRangePicker(h, {
          key: 'journey-channel',
          label: words.channel,
          options: v.channelOptions,
          value: tab,
          onChange: (value) =>
            BlockJourneyFlowState.BlockJourneyFlowMessage.PickedChannel({ value }),
        }),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.section
        .attr('role', 'region')
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? BlockJourneyFlowState.BlockJourneyFlowMessage.Retried() : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 4,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('role', 'region')
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), p.className)
      .children(
        header,
        h.div
          .key('kpis')
          .class(css(web.kpis))
          .children(
            kpi('first', j.stepNames[0] ?? '', j.fmt(v.reached), true),
            kpi('last', j.stepNames[j.last] ?? '', j.fmt(v.finished), true),
            kpi('rate', words.conversion, j.percent(v.finished, v.reached), false),
          ),
        h.p.key('caption').class(css(web.caption)).children(j.journeyCaption(trace)),
        h.div
          .key('diagram')
          .class(css(web.diagram))
          .children(
            h.div
              .key('plot')
              .class(css(web.plot))
              .children(
                h.svg
                  .key('svg')
                  .attrs({
                    viewBox: '0 0 100 100',
                    preserveAspectRatio: 'none',
                    'aria-hidden': 'true',
                  })
                  .class(css(web.svg))
                  .children(...linkShapes),
                h.div
                  .key('options')
                  .attr('role', 'listbox')
                  .attr('tabindex', '0')
                  .attr('aria-label', `${p.diagramLabel}. ${words.keysHelp}`)
                  .attr(
                    'aria-activedescendant',
                    model.focused && model.active !== '' ? optionId(model.active) : '',
                  )
                  .class(css(web.listbox))
                  .on('focus', BlockJourneyFlowState.BlockJourneyFlowMessage.Focused())
                  .on('blur', BlockJourneyFlowState.BlockJourneyFlowMessage.Blurred())
                  .on(
                    'keydown',
                    ({ key }: { readonly key: string }) => {
                      let msg:
                        | typeof BlockJourneyFlowState.BlockJourneyFlowMessage.Type
                        | undefined;
                      if (NAV_KEYS.has(key)) {
                        msg = BlockJourneyFlowState.BlockJourneyFlowMessage.Key({ key });
                      }
                      return msg;
                    },
                    { preventDefault: true },
                  )
                  .children(
                    h.div
                      .key('nodes')
                      .class(css(web.nodesWrap))
                      .children(
                        ...j.sourceNodes.map((n, i) =>
                          nodeOption(n, fillOf(j.channels[j.channelIds[i] ?? '']?.slot ?? 1)),
                        ),
                        ...j.stepNodes.map((n) =>
                          nodeOption(n, fillOf(BlockJourneyFlowData.STEP_SLOT)),
                        ),
                        ...j.dropNodes.map((n) =>
                          nodeOption(n, fillOf(BlockJourneyFlowData.DROP_SLOT)),
                        ),
                      ),
                  ),
                h.div
                  .key('labels')
                  .class(css(web.labelsWrap))
                  .children(...nodeLabels),
              ),
          ),
      );
  },
});

/**
 * A booking or sign-up funnel as a flow: people from each channel through
 * each step, with the drop before each step. Arrow keys trace a node.
 */
export function blockJourneyFlow<M>(h: Html.H<M>, options: BlockJourneyFlowOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockJourneyFlowState.blockJourneyFlowProps(options),
    onEmit: BlockJourneyFlowState.blockJourneyFlowEmit(options),
  });
}
