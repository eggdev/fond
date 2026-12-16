import type {
  InsightCard,
  InsightCardsOptions,
  InsightColumn,
  InsightProse,
  InsightTone,
} from '@repo/design-system/ui/insight-cards-options';
import * as InsightCardsState from '@repo/design-system/ui/insight-cards-state';
import { insightCards as s } from '@repo/design-system/ui/styles/insight-cards';
import { icon } from '@repo/design-system/ui/web/icon';
import { insightCardsWeb as w } from '@repo/design-system/ui/web/internal/insight-cards.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUp, ChevronLeft, ChevronRight } from 'lucide';

type Msg = typeof InsightCardsState.InsightCardsMessage.Type;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const toneText: globalThis.Record<InsightTone, typeof s.toneAccent> = {
  info: s.toneInfo,
  warn: s.toneWarn,
  success: s.toneSuccess,
  error: s.toneError,
  accent: s.toneAccent,
};

const toneFill: globalThis.Record<InsightTone, typeof s.fillAccent> = {
  info: s.fillInfo,
  warn: s.fillWarn,
  success: s.fillSuccess,
  error: s.fillError,
  accent: s.fillAccent,
};

function renderProse(h: Html.H<Msg>, parts: ReadonlyArray<InsightProse>) {
  return parts.map((part, index) => {
    const key = String(index);
    if (part.kind === 'strong') {
      return h.span.key(key).class(css(s.proseStrong)).children(part.text);
    }
    if (part.kind === 'entity') {
      return h.span
        .key(key)
        .class(css(s.entity, w.entityInline))
        .children(
          h.span.class(css(s.entityDot, w.dotInline, toneFill[part.tone ?? 'warn'])),
          `@${part.text}`,
        );
    }
    if (part.kind === 'mono') {
      return h.code
        .key(key)
        .class(css(s.mono, toneText[part.tone ?? 'error']))
        .children(part.text);
    }
    return part.text;
  });
}

function renderColumns(h: Html.H<Msg>, columns: ReadonlyArray<InsightColumn>) {
  return h.div
    .class(css(s.plot))
    .on('pointerleave', InsightCardsState.InsightCardsMessage.ColumnPicked({ index: null }))
    .children(
      columns.map((column) =>
        h.button
          .key(String(column.index))
          .attr('type', 'button')
          .attr('aria-label', column.label)
          .attr('aria-pressed', column.active ? 'true' : 'false')
          .class(css(s.column, w.interactive, column.active && s.columnActive))
          .on(
            'pointerenter',
            InsightCardsState.InsightCardsMessage.ColumnPicked({ index: column.index }),
          )
          .on(
            'click',
            InsightCardsState.InsightCardsMessage.ColumnPicked({
              index: column.active ? null : column.index,
            }),
          )
          .children(
            column.bars.map((bar, barIndex) =>
              h.span
                .key(String(barIndex))
                .class(css(s.bar, toneFill[bar.tone]))
                .style({ height: `${bar.pct}%` }),
            ),
          ),
      ),
    );
}

function renderCard(h: Html.H<Msg>, card: InsightCard) {
  if (card.kind === 'compare') {
    return h.div.class(css(s.card)).children(
      h.div.class(css(s.summaryRow)).children(
        card.summary.map((item) =>
          h.div
            .key(item.name)
            .class(css(s.summaryItem))
            .children(
              h.span
                .class(css(s.summaryHead))
                .children(
                  h.span.class(css(s.dot, toneFill[item.dotTone])),
                  h.span.class(css(s.summaryName)).children(item.name),
                ),
              h.span
                .class(css(s.summaryDelta, w.tabular, toneText[item.deltaTone]))
                .children(item.delta),
              h.code.class(css(s.mono, toneText[item.deltaTone])).children(item.sub),
            ),
        ),
      ),
      h.div
        .class(css(s.chartPanel))
        .children(
          h.div
            .class(css(s.chartHead))
            .children(
              h.span.class(css(s.readout, w.tabular)).children(card.readout),
              h.span.class(css(s.snapshotTag)).children('Snapshot'),
            ),
          renderColumns(h, card.columns),
        ),
    );
  }

  if (card.kind === 'anomaly') {
    return h.div.class(css(s.card)).children(
      h.div
        .class(css(s.anomalyHead))
        .children(
          h.span
            .class(css(s.anomalyTitle))
            .children(
              h.span
                .class(css(s.toneError))
                .children(icon(h, { icon: ArrowUp, size: 12, strokeWidth: 2.5 })),
              h.span.class(css(s.anomalyLabel)).children(card.title),
            ),
          h.span.class(css(s.snapshotTag)).children('Snapshot'),
        ),
      h.div.class(css(s.chartPanel)).children(
        h.div.class(css(s.chartHead)).children(
          h.span.class(css(s.readout, w.tabular)).children(card.readout),
          h.span.class(css(s.metricSwitch)).children(
            (['spend', 'usage'] as const).map((metric) =>
              h.button
                .key(metric)
                .attr('type', 'button')
                .attr('aria-pressed', card.metric === metric ? 'true' : 'false')
                .class(css(s.metricButton, w.interactive, card.metric === metric && s.metricActive))
                .on('click', InsightCardsState.InsightCardsMessage.MetricChanged({ metric }))
                .children(metric === 'spend' ? 'Spend' : 'Usage'),
            ),
          ),
        ),
        renderColumns(h, card.columns),
      ),
      h.div
        .class(css(s.anomalyFoot))
        .children(
          h.span.class(css(s.total, w.tabular)).children(card.total),
          h.code.class(css(s.mono, s.toneError)).children(card.delta),
          h.span.class(css(s.note)).children(card.note),
        ),
    );
  }

  return h.div.class(css(s.card)).children(
    h.span
      .class(css(s.anomalyTitle))
      .children(
        h.span.class(css(s.allocBadge)).children(h.span.class(css(s.allocBadgeText)).children('V')),
        h.span.class(css(s.anomalyLabel)).children(card.title),
      ),
    h.span.class(css(s.amount, w.tabular)).children(card.amount),
    h.div
      .attr('role', 'group')
      .attr('aria-label', 'Allocation segments')
      .class(css(s.barGroup))
      .children(
        card.segments.map((segment) =>
          h.button
            .key(segment.name)
            .attr('type', 'button')
            .attr('aria-pressed', segment.on ? 'true' : 'false')
            .attr('aria-label', segment.aria)
            .class(
              css(
                s.segmentButton,
                w.interactive,
                toneFill[segment.tone],
                segment.on && s.segmentActive,
              ),
            )
            .style({ width: `${segment.pct}%` })
            .on(
              'click',
              InsightCardsState.InsightCardsMessage.SegmentPicked({ name: segment.name }),
            ),
        ),
      ),
    h.div.class(css(s.legend)).children(
      card.segments.map((segment) =>
        h.button
          .key(segment.name)
          .attr('type', 'button')
          .attr('aria-pressed', segment.on ? 'true' : 'false')
          .class(css(s.legendButton, w.interactive, segment.on && s.legendActive))
          .on('click', InsightCardsState.InsightCardsMessage.SegmentPicked({ name: segment.name }))
          .children(
            h.span.class(css(s.dotSmall, toneFill[segment.tone])),
            `${segment.name} `,
            h.span.class(css(w.tabular)).children(`${segment.pct}%`),
          ),
      ),
    ),
    h.div
      .class(css(s.detailBox))
      .children(
        h.span.class(css(s.detailTitle)).children(card.detailTitle),
        h.span.class(css(s.detailText)).children(card.detail),
      ),
  );
}

const Control = Html.component(InsightCardsState.insightCardsSpec).make({
  ...InsightCardsState.insightCardsState,
  view: (h, model) => {
    const view = InsightCardsState.insightCardsView(model);
    return h.div.class(css(s.root), h.props.className).children(
      h.div.class(css(s.header)).children(
        h.span
          .class(css(s.titleGroup))
          .children(
            h.span.class(css(s.heading)).children(h.props.label),
            h.span.class(css(s.count, w.tabular)).children(String(view.count)),
          ),
        h.span.class(css(s.nav)).children(
          h.button
            .attr('type', 'button')
            .attr('aria-label', 'Previous insight')
            .class(css(s.navButton, w.interactive))
            .on('click', InsightCardsState.InsightCardsMessage.Moved({ direction: -1 }))
            .children(icon(h, { icon: ChevronLeft, size: 13, strokeWidth: 2.2 })),
          h.button
            .attr('type', 'button')
            .attr('aria-label', 'Next insight')
            .class(css(s.navButton, w.interactive))
            .on('click', InsightCardsState.InsightCardsMessage.Moved({ direction: 1 }))
            .children(icon(h, { icon: ChevronRight, size: 13, strokeWidth: 2.2 })),
        ),
      ),
      h.div
        .key(view.key)
        .class(css(w.pageEnter))
        .children(
          h.p.class(css(s.prose, w.proseReset)).children(renderProse(h, view.prose)),
          h.div.class(css(s.cardWrap)).children(renderCard(h, view.card)),
          h.button
            .attr('type', 'button')
            .class(css(s.pill, w.interactive))
            .on('click', InsightCardsState.InsightCardsMessage.Prompted({ prompt: view.pill }))
            .children(view.pill),
        ),
    );
  },
});

/** Embedded mini-visualizations in an interactive Insights carousel. */
export function insightCards<M>(h: Html.H<M>, options: InsightCardsOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: InsightCardsState.insightCardsProps(options),
    onEmit: { Prompt: ({ prompt }) => options.onPrompt?.(prompt) },
  });
}
