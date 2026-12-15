import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  InsightCard,
  InsightCardsOptions,
  InsightColumn,
  InsightProse,
  InsightTone,
} from '@repo/design-system/ui/insight-cards-options';
import * as InsightCardsState from '@repo/design-system/ui/insight-cards-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { insightCards as insightCardsStyles } from '@repo/design-system/ui/native/styles/insight-cards';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUp, ChevronLeft, ChevronRight } from 'lucide';

type Msg = typeof InsightCardsState.InsightCardsMessage.Type;
type Styles = ReturnType<typeof insightCardsStyles>;

function toneMaps(s: Styles) {
  const text: globalThis.Record<InsightTone, object> = {
    info: s.toneInfo.text,
    warn: s.toneWarn.text,
    success: s.toneSuccess.text,
    error: s.toneError.text,
    accent: s.toneAccent.text,
  };
  const fill: globalThis.Record<InsightTone, object> = {
    info: s.fillInfo.view,
    warn: s.fillWarn.view,
    success: s.fillSuccess.view,
    error: s.fillError.view,
    accent: s.fillAccent.view,
  };
  return { text, fill };
}

function renderProse(h: ThemedH<Msg>, s: Styles, parts: ReadonlyArray<InsightProse>) {
  const { text } = toneMaps(s);
  return h.text.style(s.prose.text).children(
    parts.map((part, index) => {
      const key = String(index);
      if (part.kind === 'strong') {
        return h.text.key(key).style(s.proseStrong.text).children(part.text);
      }
      if (part.kind === 'entity') {
        return h.text
          .key(key)
          .style({ ...s.entity.text, ...text[part.tone ?? 'warn'] })
          .children(`@${part.text}`);
      }
      if (part.kind === 'mono') {
        return h.text
          .key(key)
          .style({ ...s.mono.text, ...text[part.tone ?? 'error'] })
          .children(part.text);
      }
      return part.text;
    }),
  );
}

function renderColumns(h: ThemedH<Msg>, s: Styles, columns: ReadonlyArray<InsightColumn>) {
  const { fill } = toneMaps(s);
  return h.view.style(s.plot.view).children(
    columns.map((column) =>
      Pressable(h, {
        onPress: InsightCardsState.InsightCardsMessage.ColumnPicked({
          index: column.active ? null : column.index,
        }),
        props: { pressedStyle: { backgroundColor: h.reads.theme.press } },
      })
        .key(String(column.index))
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', column.label)
        .prop('accessibilityState', { selected: column.active })
        .style({ ...s.column.view, ...(column.active && s.columnActive.view) })
        .children(
          column.bars.map((bar, barIndex) =>
            h.view
              .key(String(barIndex))
              .style({ ...s.bar.view, ...fill[bar.tone], height: `${bar.pct}%` }),
          ),
        ),
    ),
  );
}

function renderCard(h: ThemedH<Msg>, s: Styles, card: InsightCard) {
  const { text, fill } = toneMaps(s);
  if (card.kind === 'compare') {
    return h.view.style(s.card.view).children(
      h.view.style(s.summaryRow.view).children(
        card.summary.map((item) =>
          h.view
            .key(item.name)
            .style(s.summaryItem.view)
            .children(
              h.view
                .style(s.summaryHead.view)
                .children(
                  h.view.style({ ...s.dot.view, ...fill[item.dotTone] }),
                  h.text.style(s.summaryName.text).children(item.name),
                ),
              h.text
                .style({ ...s.summaryDelta.text, ...text[item.deltaTone] })
                .children(item.delta),
              h.text.style({ ...s.mono.text, ...text[item.deltaTone] }).children(item.sub),
            ),
        ),
      ),
      h.view
        .style(s.chartPanel.view)
        .children(
          h.view
            .style(s.chartHead.view)
            .children(
              h.text.style(s.readout.text).children(card.readout),
              h.view
                .style(s.snapshotTag.view)
                .children(h.text.style(s.snapshotTag.text).children('Snapshot')),
            ),
          renderColumns(h, s, card.columns),
        ),
    );
  }

  if (card.kind === 'anomaly') {
    return h.view.style(s.card.view).children(
      h.view
        .style(s.anomalyHead.view)
        .children(
          h.view
            .style(s.anomalyTitle.view)
            .children(
              icon(h, { icon: ArrowUp, size: 12, strokeWidth: 2.5, color: h.reads.theme.errorFg }),
              h.text.style(s.anomalyLabel.text).children(card.title),
            ),
          h.view
            .style(s.snapshotTag.view)
            .children(h.text.style(s.snapshotTag.text).children('Snapshot')),
        ),
      h.view.style(s.chartPanel.view).children(
        h.view.style(s.chartHead.view).children(
          h.text.style(s.readout.text).children(card.readout),
          h.view.style(s.metricSwitch.view).children(
            (['spend', 'usage'] as const).map((metric) => {
              const on = card.metric === metric;
              const label = metric === 'spend' ? 'Spend' : 'Usage';
              return Pressable(h, {
                onPress: InsightCardsState.InsightCardsMessage.MetricChanged({ metric }),
                props: { pressedStyle: { backgroundColor: h.reads.theme.press } },
              })
                .key(metric)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', label)
                .prop('accessibilityState', { selected: on })
                .style({ ...s.metricButton.view, ...(on && s.metricActive.view) })
                .children(
                  h.text
                    .style({ ...s.metricButton.text, ...(on && s.metricActive.text) })
                    .children(label),
                );
            }),
          ),
        ),
        renderColumns(h, s, card.columns),
      ),
      h.view
        .style(s.anomalyFoot.view)
        .children(
          h.text.style(s.total.text).children(card.total),
          h.text.style({ ...s.mono.text, ...s.toneError.text }).children(card.delta),
          h.text.style(s.note.text).children(card.note),
        ),
    );
  }

  return h.view.style(s.card.view).children(
    h.view
      .style(s.anomalyTitle.view)
      .children(
        h.view.style(s.allocBadge.view).children(h.text.style(s.allocBadgeText.text).children('V')),
        h.text.style(s.anomalyLabel.text).children(card.title),
      ),
    h.text.style(s.amount.text).children(card.amount),
    h.view
      .prop('accessibilityLabel', 'Allocation segments')
      .style(s.barGroup.view)
      .children(
        card.segments.map((segment) =>
          Pressable(h, {
            onPress: InsightCardsState.InsightCardsMessage.SegmentPicked({ name: segment.name }),
          })
            .key(segment.name)
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', segment.aria)
            .prop('accessibilityState', { selected: segment.on })
            .style({
              ...s.segmentButton.view,
              ...fill[segment.tone],
              ...(segment.on && s.segmentActive.view),
              flex: segment.pct,
            }),
        ),
      ),
    h.view.style(s.legend.view).children(
      card.segments.map((segment) =>
        Pressable(h, {
          onPress: InsightCardsState.InsightCardsMessage.SegmentPicked({ name: segment.name }),
          props: { pressedStyle: { backgroundColor: h.reads.theme.press } },
        })
          .key(segment.name)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `${segment.name} ${segment.pct}%`)
          .prop('accessibilityState', { selected: segment.on })
          .style({ ...s.legendButton.view, ...(segment.on && s.legendActive.view) })
          .children(
            h.view.style({ ...s.dotSmall.view, ...fill[segment.tone] }),
            h.text
              .style({ ...s.legendButton.text, ...(segment.on && s.legendActive.text) })
              .children(`${segment.name} ${segment.pct}%`),
          ),
      ),
    ),
    h.view
      .style(s.detailBox.view)
      .children(
        h.text.style(s.detailTitle.text).children(card.detailTitle),
        h.text.style(s.detailText.text).children(card.detail),
      ),
  );
}

const Control = Native.component({
  ...InsightCardsState.insightCardsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...InsightCardsState.insightCardsState,
  view: (h, model) => {
    const view = InsightCardsState.insightCardsView(model);
    const s = insightCardsStyles(h.reads.theme);
    const root = h.view.style(s.root.view);
    const withClass = h.props.className ? root.prop('className', h.props.className) : root;
    return withClass.children(
      h.view.style(s.header.view).children(
        h.view
          .style(s.titleGroup.view)
          .children(
            h.text.style(s.heading.text).children(h.props.label),
            h.text.style(s.count.text).children(String(view.count)),
          ),
        h.view.style(s.nav.view).children(
          Pressable(h, {
            onPress: InsightCardsState.InsightCardsMessage.Moved({ direction: -1 }),
            props: { pressedStyle: { backgroundColor: h.reads.theme.press } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Previous insight')
            .style(s.navButton.view)
            .children(
              icon(h, {
                icon: ChevronLeft,
                size: 13,
                strokeWidth: 2.2,
                color: h.reads.theme.fgMuted,
              }),
            ),
          Pressable(h, {
            onPress: InsightCardsState.InsightCardsMessage.Moved({ direction: 1 }),
            props: { pressedStyle: { backgroundColor: h.reads.theme.press } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Next insight')
            .style(s.navButton.view)
            .children(
              icon(h, {
                icon: ChevronRight,
                size: 13,
                strokeWidth: 2.2,
                color: h.reads.theme.fgMuted,
              }),
            ),
        ),
      ),
      h.view.key(view.key).children(
        renderProse(h, s, view.prose),
        h.view.style(s.cardWrap.view).children(renderCard(h, s, view.card)),
        Pressable(h, {
          onPress: InsightCardsState.InsightCardsMessage.Prompted({ prompt: view.pill }),
          props: { pressedStyle: { backgroundColor: h.reads.theme.press } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', view.pill)
          .style(s.pill.view)
          .children(h.text.style(s.pill.text).children(view.pill)),
      ),
    );
  },
});

/** Embedded mini-visualizations in an interactive Insights carousel. */
export function insightCards<M>(h: ThemedH<M>, options: InsightCardsOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: InsightCardsState.insightCardsProps(options),
    onEmit: { Prompt: ({ prompt }) => options.onPrompt?.(prompt) },
  });
}
