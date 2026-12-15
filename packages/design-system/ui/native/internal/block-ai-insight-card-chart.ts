import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiInsightCardData from '@repo/design-system/ui/block-ai-insight-card-data';
import * as BlockAiInsightCardState from '@repo/design-system/ui/block-ai-insight-card-state';
import type { InsightModel, insightView } from '@repo/design-system/ui/block-ai-insight-card-state';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { blockAiInsightCard } from '@repo/design-system/ui/native/styles/block-ai-insight-card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type H = ThemedH<typeof BlockAiInsightCardState.InsightMessage.Type>;
type View = ReturnType<typeof insightView>;

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const roundCap = 1;
const FILL_ID = 'insight-card-fill';
const BLUE = AgentKit.toneColors.blue.solid;
/** The plot's size before the first layout reports it. */
const FIRST = { width: 300, height: 116 } as const;

const circle = (cx: number, cy: number, r: number) =>
  `M ${(cx - r).toFixed(1)},${cy.toFixed(1)} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;

/** The day a touch at `x` points at, across a plot `width` wide. */
const dayAt = (x: number, width: number) =>
  Math.min(
    BlockAiInsightCardData.DAYS.length - 1,
    Math.max(0, Math.round((x / Math.max(1, width)) * (BlockAiInsightCardData.DAYS.length - 1))),
  );

const lastColor = (h: H) =>
  nativeColor(
    `${h.reads.theme.fgMuted}${Math.round(BlockAiInsightCardData.PREVIOUS_OPACITY * 255).toString(16)}`,
  );

const surface = (h: H, width: number, height: number, day: number) => {
  const plot = BlockAiInsightCardData.insightPlot(width, height);
  const past = lastColor(h);
  return ChartSvg.chartSurface
    .key('surface')
    .style(fill)
    .prop('vbWidth', width)
    .prop('vbHeight', height)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%')
    .children(
      ChartSvg.chartDefs.children(
        ChartSvg.chartGradient(FILL_ID, false, [
          [0, BLUE, 0.14],
          [1, BLUE, 0.1],
        ]),
      ),
      ChartSvg.chartPath.key('area').prop('d', plot.area).prop('fill', `url(#${FILL_ID})`),
      ChartSvg.chartPath
        .key('last')
        .prop('d', plot.lastLine)
        .prop('fill', 'none')
        .prop('stroke', past)
        .prop('strokeWidth', 1.25)
        .prop('strokeDasharray', [3, 3])
        .prop('strokeLinecap', roundCap),
      ChartSvg.chartPath
        .key('this')
        .prop('d', plot.thisLine)
        .prop('fill', 'none')
        .prop('stroke', BLUE)
        .prop('strokeWidth', 1.75)
        .prop('strokeLinecap', roundCap),
      ...(day < 0
        ? []
        : [
            ChartSvg.chartPath
              .key('crosshair')
              .prop('d', `M ${plot.x(day).toFixed(1)},0 V ${height}`)
              .prop('fill', 'none')
              .prop('stroke', nativeColor(`${h.reads.theme.fgMuted}99`))
              .prop('strokeWidth', 1),
            ChartSvg.chartPath
              .key('dot-last')
              .prop('d', circle(plot.x(day), plot.y(BlockAiInsightCardData.LAST_WEEK[day] ?? 0), 5))
              .prop('fill', past),
            ChartSvg.chartPath
              .key('dot-this')
              .prop('d', circle(plot.x(day), plot.y(BlockAiInsightCardData.THIS_WEEK[day] ?? 0), 5))
              .prop('fill', BLUE),
          ]),
    );
};

const markers = (h: H, v: View, model: InsightModel, width: number, height: number) => {
  const s = blockAiInsightCard(h.reads.theme);
  const plot = BlockAiInsightCardData.insightPlot(width, height);
  return v.drivers.map((d, i) => {
    const done = v.done(i);
    const started = v.started(i) || BlockAiInsightCardData.wordsOf(model.tick, 1 + i * 2) > 0;
    const visible = v.open && started;
    return h.view
      .key(`marker-${i}`)
      .prop('accessibilityElementsHidden', true)
      .style({
        ...s.marker.view,
        left: plot.x(d.day) - 10,
        top: plot.y(BlockAiInsightCardData.THIS_WEEK[d.day] ?? 0) - 28,
        opacity: visible ? 1 : 0,
        ...(done ? { backgroundColor: nativeColor(BlockAiInsightCardData.driverColor(d)) } : {}),
      })
      .children(
        h.text
          .style({ ...s.marker.text, ...(done ? { color: h.reads.theme.bg } : {}) })
          .children(String(i + 1)),
      );
  });
};

const tooltip = (h: H, day: number, width: number, height: number) => {
  const s = blockAiInsightCard(h.reads.theme);
  const x = BlockAiInsightCardData.insightPlot(width, height).x(day);
  const row = (id: string, label: string, value: number, color: string, dashed: boolean) =>
    h.view
      .key(id)
      .style(s.tipRow.view)
      .children(
        h.view.style(s.tipLabel.view).children(
          h.view.style({
            ...(dashed ? s.swatchDashed.view : s.swatch.view),
            borderColor: color,
          }),
          h.text.style(s.tipLabel.text).children(label),
        ),
        h.text.style(s.tipValue.text).children(`${value} visits`),
      );
  return h.view
    .key('tip')
    .prop('accessibilityElementsHidden', true)
    .style({
      ...s.tip.view,
      ...(x > width * 0.55 ? { right: width - x + 12 } : { left: x + 12 }),
    })
    .children(
      h.text
        .style({ ...s.tipTitle.view, ...s.tipTitle.text })
        .children(BlockAiInsightCardData.DAYS[day] ?? ''),
      h.view
        .style(s.tipRows.view)
        .children(
          row(
            'this',
            'This week',
            BlockAiInsightCardData.THIS_WEEK[day] ?? 0,
            nativeColor(BLUE),
            false,
          ),
          row('last', 'Last week', BlockAiInsightCardData.LAST_WEEK[day] ?? 0, lastColor(h), true),
        ),
    );
};

/** The chart: two weeks of visits, the numbered markers of the reasons and a day under the finger. */
const dayPlacement = (i: number, x: number) => {
  if (i === 0) {
    return { alignItems: 'flex-start', left: 0 } as const;
  }
  if (i === BlockAiInsightCardData.DAYS.length - 1) {
    return { alignItems: 'flex-end', right: 0 } as const;
  }
  return { alignItems: 'center', left: x - 16 } as const;
};

export const chart = (h: H, v: View, model: InsightModel) => {
  const s = blockAiInsightCard(h.reads.theme);
  const width = model.plotWidth || FIRST.width;
  const height = model.plotHeight || FIRST.height;
  const day = v.hoverDay;
  const plot = BlockAiInsightCardData.insightPlot(width, height);
  return h.view
    .key('chart')
    .style(s.chart.view)
    .children(
      h.view
        .style(s.plot.view)
        .on('layout', ({ layout }) =>
          BlockAiInsightCardState.InsightMessage.Measured({
            width: layout.width,
            height: layout.height,
          }),
        )
        .children(
          surface(h, width, height, day),
          ...markers(h, v, model, width, height),
          !(day < 0) && tooltip(h, day, width, height),
          h.view
            .key('touch')
            .style(fill)
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', BlockAiInsightCardData.PLOT_LABEL)
            .prop('accessibilityValue', {
              text: day < 0 ? 'No day selected' : BlockAiInsightCardData.dayAnnouncement(day),
            })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('accessibilityAction', ({ actionName }) =>
              BlockAiInsightCardState.InsightMessage.Hovered({
                index:
                  actionName === 'decrement'
                    ? Math.max(0, day < 0 ? BlockAiInsightCardData.DAYS.length - 1 : day - 1)
                    : Math.min(BlockAiInsightCardData.DAYS.length - 1, day + 1),
              }),
            )
            .on('pointerMove', ({ offsetX }) =>
              BlockAiInsightCardState.InsightMessage.Hovered({ index: dayAt(offsetX, width) }),
            )
            .on('pointerLeave', BlockAiInsightCardState.InsightMessage.Hovered({ index: -1 })),
        ),
      BlockAiInsightCardData.DAYS.map((label, i) =>
        h.view
          .key(`day-${label}`)
          .prop('accessibilityElementsHidden', true)
          .style({
            position: 'absolute',
            top: s.dayLabel.view.top,
            width: 32,
            ...dayPlacement(i, plot.x(i)),
          })
          .children(h.text.style(s.dayLabel.text).children(label)),
      ),
    );
};
