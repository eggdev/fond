import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockUsageForecastData from '@repo/design-system/ui/block-usage-forecast-data';
import { usageForecastLabels } from '@repo/design-system/ui/block-usage-forecast-options';
import type { BlockUsageForecastOptions } from '@repo/design-system/ui/block-usage-forecast-options';
import type { UsageView } from '@repo/design-system/ui/block-usage-forecast-state';
import * as BlockUsageForecastState from '@repo/design-system/ui/block-usage-forecast-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import { forecastSurfaceSvg } from '@repo/design-system/ui/native/internal/block-usage-forecast-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleAlert, GripVertical, Minus, Plus } from 'lucide';

const Control = Native.component({
  ...BlockUsageForecastState.blockUsageForecastSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockUsageForecastState.blockUsageForecastState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const view = BlockUsageForecastState.blockUsageForecastView(p, model);
    const labels = BlockAnalytics.withLabels(usageForecastLabels, p.labels);
    const labelText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fgMuted,
    };
    const valueText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '500' as const,
      color: theme.fg,
    };
    const subText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 18,
      color: theme.fgMuted,
    };

    const stat = (
      id: string,
      label: string,
      value: string,
      sub: string,
      unit: string,
      last = false,
    ) =>
      h.view
        .key(id)
        .style({
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderBottomWidth: last ? 0 : 1,
          borderColor: theme.line,
        })
        .children(
          h.text.style(labelText).children(label),
          h.text
            .style(valueText)
            .children(
              rollingNumber(h, { key: `usage-${id}`, text: value }),
              unit === '' ? '' : ` ${unit}`,
            ),
          h.text.style(subText).children(sub),
        );

    const stepButton = (key: string, label: string, delta: number, icon: typeof Plus) =>
      Pressable(h, {
        onPress: BlockUsageForecastState.BlockUsageForecastMessage.StepBudget({ delta }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({
          ...chrome.button.view,
          ...chrome.outline.view,
          width: NativeTokens.nativeMetrics.controlHeight,
          height: NativeTokens.nativeMetrics.controlHeight,
          borderRadius: 8,
        })
        .children(uiIcon(h, { icon, size: 14, color: theme.fg }));

    const indexAtX = (x: number, days: number) =>
      BlockUsageForecastData.clamp(
        Math.round((x / Math.max(1, model.plotWidth)) * (days - 1)),
        0,
        days - 1,
      );

    const body = (v: UsageView) => {
      const { t, usage, rows, budget, crossing, headline, usedPct, costMid, costLow, costHigh } = v;
      const { noExtra, ticks, activeIndex, activeRow, handleText, lastDate, today } = v;
      const firstDate = rows[0]?.date ?? lastDate;
      const todayDate = rows[today - 1]?.date ?? lastDate;
      return h.view.key('ready').children(
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({
            paddingHorizontal: 20,
            paddingVertical: 16,
            borderBottomWidth: 1,
            borderColor: theme.line,
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: NativeTokens.nativeMetrics.textTitle,
            lineHeight: 28,
            fontWeight: '600',
            color: theme.fg,
          })
          .children(headline),
        h.view
          .style({ borderBottomWidth: 1, borderColor: theme.line })
          .children(
            stat(
              'used',
              t.labels.usedSoFar,
              t.int(usage.used),
              `${t.pct(usedPct)} ${t.labels.ofBudget}`,
              usage.unit,
            ),
            stat(
              'projected',
              `${t.labels.by} ${t.monthDay(lastDate)}`,
              t.int(usage.projected),
              `${t.int(usage.low)} ${t.labels.to} ${t.int(usage.high)}`,
              usage.unit,
            ),
            stat(
              'cost',
              t.labels.extraCost,
              t.money(costMid),
              noExtra
                ? t.labels.noneExpected
                : `${t.money(costLow)} ${t.labels.to} ${t.money(costHigh)}`,
              '',
              true,
            ),
          ),
        h.view.style({ padding: 16, gap: 12 }).children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            })
            .children(
              h.view
                .prop('accessible', true)
                .prop('accessibilityRole', 'adjustable')
                .prop('accessibilityLabel', t.labels.budget)
                .prop(
                  'accessibilityHint',
                  BlockUsageForecastState.budgetFailed(p, usage.id) ? p.budgetError : undefined,
                )
                .prop('accessibilityState', { busy: p.pendingBudget === usage.id })
                .prop('accessibilityValue', {
                  min: usage.step,
                  max: usage.top,
                  now: budget,
                  text: handleText,
                })
                .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
                .on('accessibilityAction', ({ actionName }) =>
                  BlockUsageForecastState.BlockUsageForecastMessage.StepBudget({
                    delta: actionName === 'increment' ? usage.step : -usage.step,
                  }),
                )
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  height: 32,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  borderWidth: 1,
                  borderColor: BlockUsageForecastState.budgetFailed(p, usage.id)
                    ? theme.errorFg
                    : theme.line,
                  backgroundColor: theme.bg,
                })
                .children(
                  uiIcon(h, { icon: GripVertical, size: 12, color: theme.fgMuted }),
                  h.text
                    .style({
                      ...subText,
                      color: theme.fg,
                      fontWeight: '500',
                      fontVariant: ['tabular-nums'],
                    })
                    .children(
                      `${t.labels.budget} ${t.int(budget)}${p.pendingBudget === usage.id ? ` · ${t.labels.saving}` : ''}`,
                    ),
                ),
              h.view
                .style({ flexDirection: 'row', gap: 8 })
                .children(
                  stepButton('budget-down', t.labels.decreaseBudget, -usage.step, Minus),
                  stepButton('budget-up', t.labels.increaseBudget, usage.step, Plus),
                ),
            ),
          BlockUsageForecastState.budgetNoteShown(p) &&
            h.view
              .prop('accessibilityLiveRegion', 'assertive')
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
              .children(
                uiIcon(h, { icon: CircleAlert, size: 14, color: theme.errorFg }),
                h.text
                  .style({ ...subText, color: theme.errorFg, flexShrink: 1 })
                  .children(p.budgetError),
              ),
          h.view.style({ flexDirection: 'row', gap: 8 }).children(
            h.view
              .prop('accessible', false)
              .style({
                width: 40,
                height: 220,
                justifyContent: 'space-between',
                alignItems: 'flex-end',
              })
              .children(
                ticks
                  .toReversed()
                  .map((tick) => h.text.key(`y-${tick}`).style(subText).children(t.short(tick))),
              ),
            h.view.style({ flex: 1, gap: 6 }).children(
              Pan(h, {
                element: h.view
                  .style({ height: 220, width: '100%' })
                  .on('layout', ({ layout }) =>
                    BlockUsageForecastState.BlockUsageForecastMessage.Measured({
                      width: layout.width,
                      height: layout.height,
                    }),
                  )
                  .on('pointerDown', ({ offsetX }) =>
                    BlockUsageForecastState.BlockUsageForecastMessage.HoveredDay({
                      index: indexAtX(offsetX, rows.length),
                    }),
                  )
                  .on('pointerMove', ({ offsetX }) =>
                    BlockUsageForecastState.BlockUsageForecastMessage.HoveredDay({
                      index: indexAtX(offsetX, rows.length),
                    }),
                  ),
                props: { threshold: 2, axis: 'x' },
                onMove: (g) =>
                  BlockUsageForecastState.BlockUsageForecastMessage.HoveredDay({
                    index: indexAtX(g.moveX, rows.length),
                  }),
              }).children(
                forecastSurfaceSvg({
                  usage,
                  rows,
                  budget,
                  crossing,
                  today,
                  ticks,
                  activeIndex,
                  activeRow,
                  width: model.plotWidth,
                  height: model.plotHeight,
                  lineColor: theme.line,
                  fgColor: theme.fg,
                  surfaceColor: theme.surface,
                  fill: theme.data1Fill,
                  ink: theme.data1Ink,
                }),
              ),
              h.view
                .prop('accessible', false)
                .style({ flexDirection: 'row', justifyContent: 'space-between' })
                .children(
                  h.text.style(subText).children(t.monthDay(firstDate)),
                  h.text.style(subText).children(t.monthDay(todayDate)),
                  h.text.style(subText).children(t.monthDay(lastDate)),
                ),
            ),
          ),
          activeRow !== undefined &&
            h.view
              .style({
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.line,
                backgroundColor: theme.bg,
                padding: 12,
                gap: 4,
              })
              .children(
                h.text
                  .style(subText)
                  .children(
                    `${t.longDay(activeRow.date)}${activeRow.forecast ? `, ${t.labels.forecastDay}` : ''}`,
                  ),
                h.text
                  .style(valueText)
                  .children(
                    `${activeRow.forecast ? t.labels.forecast : t.labels.usedSoFar}: ${t.int(activeRow.y)} ${usage.unit} (${t.pct(budget === 0 ? 0 : (activeRow.y / budget) * 100)} ${t.labels.ofBudget})`,
                  ),
              ),
        ),
      );
    };

    return h.view
      .key('usage-forecast')
      .prop('accessibilityLabel', p.title)
      .prop('accessibilityState', { busy: p.status === 'loading' })
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            paddingHorizontal: 20,
            paddingVertical: 16,
            gap: 12,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children(p.title),
                p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
              ),
            p.meters.length > 1 &&
              blockRangePicker(h, {
                key: 'usage-forecast-tabs',
                label: labels.meter,
                options: p.meters.map((m) => ({ value: m.id, label: m.label })),
                value: view?.usage.id ?? model.tab,
                onChange: (value) =>
                  BlockUsageForecastState.BlockUsageForecastMessage.PickedTab({ tab: value }),
              }),
          ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockUsageForecastState.BlockUsageForecastMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: view === null,
          labels,
          rows: 4,
          ready: () => (view === null ? null : body(view)),
        }),
      );
  },
});

/**
 * Usage forecast: cumulative usage so far, linear projection with confidence band,
 * and an adjustable budget the caller owns (`onBudgetChange`); the crossing
 * date and extra cost follow it.
 */
export function blockUsageForecast<M>(h: ThemedH<M>, options: BlockUsageForecastOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockUsageForecastState.blockUsageForecastProps(options),
    onEmit: BlockUsageForecastState.blockUsageForecastEmit(options),
  });
}
