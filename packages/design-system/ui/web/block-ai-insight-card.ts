import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiInsightCardData from '@repo/design-system/ui/block-ai-insight-card-data';
import type { BlockAiInsightCardOptions } from '@repo/design-system/ui/block-ai-insight-card-options';
import * as BlockAiInsightCardState from '@repo/design-system/ui/block-ai-insight-card-state';
import { blockAiInsightCard as styles } from '@repo/design-system/ui/styles/block-ai-insight-card';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockAiInsightCardChart from '@repo/design-system/ui/web/internal/block-ai-insight-card-chart';
import { blockAiInsightCardWeb as web } from '@repo/design-system/ui/web/internal/block-ai-insight-card.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Html } from 'effect/ui/html';
import { ArrowUp, RotateCcw, Sparkles } from 'lucide';

type H = Html.H<typeof BlockAiInsightCardState.InsightMessage.Type>;
type View = ReturnType<typeof BlockAiInsightCardState.insightView>;

const action = (h: H, v: View) => {
  if (v.streaming) {
    return InternalAgentKit.agentButton(h, { variant: 'primary', height: 8, pad: 3 })
      .key('act')
      .attr('aria-label', 'Stop explaining')
      .on('click', BlockAiInsightCardState.InsightMessage.Stopped())
      .children(InternalAgentKit.stopGlyph(h), 'Stop');
  }
  return v.open
    ? InternalAgentKit.agentButton(h, { variant: 'outline', height: 8, pad: 3 })
        .key('act')
        .on('click', BlockAiInsightCardState.InsightMessage.Hidden())
        .children(icon(h, { icon: Sparkles, size: 16 }), 'Hide')
    : InternalAgentKit.agentButton(h, { variant: 'primary', height: 8, pad: 3 })
        .key('act')
        .attr('aria-label', 'Explain why booked visits moved')
        .on('click', BlockAiInsightCardState.InsightMessage.Explained())
        .children(icon(h, { icon: Sparkles, size: 16 }), 'Explain');
};

const driver = (h: H, i: number, tick: number, v: View) => {
  const d = BlockAiInsightCardData.DRIVERS[i];
  if (d === undefined) {
    return '';
  }
  const titleAt = 1 + i * 2;
  const detailAt = 2 + i * 2;
  const started = BlockAiInsightCardData.wordsOf(tick, titleAt) > 0;
  const done = v.done(i);
  return h.li
    .key(`driver-${i}`)
    .class(InternalAgentKit.css(styles.driver, web.driver, !started && web.driverHidden))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(InternalAgentKit.css(styles.number, web.number, done && styles.numberDone))
        .style(done ? { backgroundColor: BlockAiInsightCardData.driverColor(d) } : {})
        .children(String(i + 1)),
      h.div.class(InternalAgentKit.css(styles.driverBody)).children(
        h.div.class(InternalAgentKit.css(styles.driverRow)).children(
          h.div
            .class(InternalAgentKit.css(styles.driverText))
            .children(
              h.p
                .class(InternalAgentKit.css(styles.driverTitle))
                .children(BlockAiInsightCardData.shown(tick, titleAt)),
              h.p
                .class(InternalAgentKit.css(styles.driverDetail))
                .children(BlockAiInsightCardData.shown(tick, detailAt)),
            ),
          h.span
            .class(InternalAgentKit.css(styles.driverValue, web.value, !done && web.valueHidden))
            .style({
              color:
                d.value < 0 ? AgentKit.toneColors.orange.solid : AgentKit.toneColors.green.solid,
            })
            .children(
              BlockAiInsightCardData.signed(d.value),
              h.span.class(InternalAgentKit.srOnly).children(' visits'),
            ),
        ),
        h.div
          .attr('aria-hidden', 'true')
          .class(InternalAgentKit.css(styles.bar))
          .children(
            h.div.class(InternalAgentKit.css(styles.barFill, web.barFill)).style({
              backgroundColor: BlockAiInsightCardData.driverColor(d),
              width: done
                ? BlockAiInsightCardChart.percent(
                    (Math.abs(d.value) / BlockAiInsightCardData.WIDEST) * 100,
                  )
                : '0%',
            }),
          ),
      ),
    );
};

const explanation = (h: H, v: View, model: { tick: number; follow: number; followOn: boolean }) =>
  h.div
    .key('explanation')
    .class(InternalAgentKit.css(styles.explanation))
    .children(
      h.div.class(InternalAgentKit.css(styles.lead)).children(
        icon(h, {
          icon: Sparkles,
          size: 16,
          color: 'var(--accent)',
          className: InternalAgentKit.css(styles.sparkle),
        }),
        h.p
          .class(InternalAgentKit.css(styles.summary))
          .children(
            BlockAiInsightCardData.shown(model.tick, 0),
            v.streaming &&
              BlockAiInsightCardData.wordsOf(model.tick, 0) <
                (BlockAiInsightCardData.SEGMENTS[0]?.length ?? 0)
              ? InternalAgentKit.caret(h)
              : '',
          ),
      ),
      h.div
        .class(InternalAgentKit.css(styles.movers))
        .children(
          h.p.class(InternalAgentKit.css(styles.moversLabel)).children('What moved it'),
          h.ol
            .class(InternalAgentKit.css(styles.drivers, web.plain))
            .children(BlockAiInsightCardData.DRIVERS.map((_, i) => driver(h, i, model.tick, v))),
        ),
      h.div.class(InternalAgentKit.css(styles.asks)).children(
        BlockAiInsightCardData.FOLLOW_UPS.map((f, i) =>
          InternalAgentKit.agentButton(h, {
            variant: 'outline',
            height: 9,
            pad: 3,
            disabled: !v.askable,
            extra: [model.follow === i && styles.asked],
          })
            .key(`follow-${i}`)
            .attr('aria-pressed', model.follow === i ? 'true' : 'false')
            .attr('disabled', v.askable ? undefined : '')
            .on('click', BlockAiInsightCardState.InsightMessage.Asked({ index: i }))
            .children(f.q),
        ),
        h.span.class(InternalAgentKit.css(styles.retry)).children(
          InternalAgentKit.agentButton(h, { variant: 'ghost', height: 9, pad: 3 })
            .attr('aria-disabled', v.streaming ? 'true' : undefined)
            .on('click', BlockAiInsightCardState.InsightMessage.Explained())
            .children(icon(h, { icon: RotateCcw, size: 16 }), 'Retry'),
        ),
      ),
      model.follow >= 0
        ? h.p
            .key(`answer-${model.follow}`)
            .attr('aria-live', 'polite')
            .class(InternalAgentKit.css(styles.answer))
            .children(v.followText, model.followOn ? InternalAgentKit.caret(h) : '')
        : '',
    );

const Control = Html.component(BlockAiInsightCardState.insightSpec).make({
  ...BlockAiInsightCardState.insightState,
  view: (h, model) => {
    const v = BlockAiInsightCardState.insightView(model);
    return h.section
      .attr('aria-label', 'Booked visits this week')
      .class(InternalAgentKit.css(blockChrome.card), h.props.className)
      .on(
        'keydown',
        ({ key }) =>
          key === 'Escape' && v.busy ? BlockAiInsightCardState.InsightMessage.Stopped() : undefined,
        {
          preventDefault: false,
        },
      )
      .children(
        h.div.class(InternalAgentKit.css(styles.top)).children(
          h.div.class(InternalAgentKit.css(styles.headRow)).children(
            h.div.children(
              h.p.class(InternalAgentKit.css(styles.label)).children('Booked visits this week'),
              h.div.class(InternalAgentKit.css(styles.figures)).children(
                rollingNumber(h, {
                  key: 'total',
                  text: new Intl.NumberFormat('en-US').format(BlockAiInsightCardData.TOTAL),
                  className: InternalAgentKit.css(styles.total),
                }),
                h.span
                  .class(InternalAgentKit.css(styles.change))
                  .style({ color: AgentKit.toneColors.green.solid })
                  .children(
                    icon(h, { icon: ArrowUp, size: 14 }),
                    h.span.class(InternalAgentKit.srOnly).children('Up'),
                    `${BlockAiInsightCardData.CHANGE.toFixed(1)}%`,
                  ),
                h.span.class(InternalAgentKit.css(styles.note)).children('on last week'),
              ),
            ),
            action(h, v),
          ),
          BlockAiInsightCardChart.chart(h, v, model.tick, v.hoverDay),
          BlockAiInsightCardChart.legend(h),
        ),
        h.p.attr('role', 'status').class(InternalAgentKit.srOnly).children(v.status),
        v.open ? explanation(h, v, model) : '',
      );
  },
});

/**
 * An explained figure: a headline number and a two-week chart, and a button
 * that asks why the number moved. The explanation is canned sample text that
 * arrives one word at a time on a beat the model asks for only while a reply
 * is coming; Stop or Escape ends the beat at once. Each reason fills in with
 * its bar as its words arrive, and three follow-up questions have answers of
 * their own. Arrow keys read each day of the chart.
 */
export function blockAiInsightCard<M>(h: Html.H<M>, options: BlockAiInsightCardOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      reducedMotion,
    },
  });
}
