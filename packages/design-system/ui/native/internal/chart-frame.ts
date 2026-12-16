import { Pressable } from '@effect/ui-native/kit';
import type { CartesianChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import type { CartesianProps } from '@repo/design-system/ui/cartesian-state';
import type { ChartFrame } from '@repo/design-system/ui/chart-frame';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';
import type { View } from 'effect/ui';
import { TrendingDown, TrendingUp, TriangleAlert } from 'lucide';

type Theme<M> = ThemedH<M>['reads']['theme'];

/** A role of theme.css, such as `data-1-fill` or `fg-muted`, as the palette color. */
export function themeRole<M>(t: Theme<M>, role: string): string {
  const key = role.replaceAll(/-([a-z\d])/gu, (_, c: string) => c.toUpperCase());
  const value: unknown = Reflect.get(t, key);
  return typeof value === 'string' ? value : t.fg;
}

export function chartLabel<M>(h: ThemedH<M>, text: string, color: string, size = 12) {
  return h.text
    .style({
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: size,
      lineHeight: size + 4,
      color,
    })
    .children(text);
}

/** The plot box: 16:9, or the caller's fixed height. */
export function plotBox<M>(h: ThemedH<M>, height: number | undefined) {
  return h.view.style({
    width: '100%',
    ...(height === undefined ? { aspectRatio: 16 / 9 } : { height }),
  });
}

const BONES = [0.55, 0.8, 0.4, 0.95, 0.65, 0.75];

function body<M, R>(
  h: ThemedH<M>,
  options: CartesianChartOptions<M>,
  frame: ChartFrame<M>,
  plot: () => Exclude<View.Content<M, R>, View.Text>,
) {
  const t = h.reads.theme;
  return Match.value(frame.state).pipe(
    Match.when('loading', () =>
      plotBox(h, options.height)
        .prop('accessible', true)
        .prop('accessibilityLabel', frame.labels.loading)
        .prop('accessibilityState', { busy: true })
        .style({ flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingHorizontal: 8 })
        .children(
          BONES.map((part, i) =>
            skeleton(h)
              .key(String(i))
              .style({ flexGrow: 1, flexBasis: 0, height: `${part * 100}%` }),
          ),
        ),
    ),
    Match.when('error', () =>
      plotBox(h, options.height)
        .style({ alignItems: 'center', justifyContent: 'center', gap: 12 })
        .children(
          NativeAlert.alert(h, {
            variant: 'destructive',
            icon: TriangleAlert,
            title: frame.errorText,
          }),
          options.onRetry !== undefined &&
            button(h, {
              label: frame.labels.retry,
              variant: 'secondary',
              onPress: options.onRetry,
            }),
        ),
    ),
    Match.when('empty', () =>
      plotBox(h, options.height)
        .style({ alignItems: 'center', justifyContent: 'center' })
        .children(
          emptyState(h, {
            title: options.emptyMessage,
            action:
              options.emptyAction &&
              button(h, {
                label: options.emptyAction.label,
                variant: 'secondary',
                onPress: options.emptyAction.onPress,
              }),
          }),
        ),
    ),
    Match.orElse(() =>
      h.view.children(
        plot(),
        frame.legend.length > 0 &&
          h.view
            .style({
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 16,
              paddingTop: 12,
            })
            .children(
              frame.legend.map((s) =>
                h.view
                  .key(s.key)
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
                  .children(
                    h.view.style({
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      backgroundColor: themeRole(t, CartesianState.dataRole(s.token)),
                    }),
                    chartLabel(h, s.label, t.fgMuted),
                  ),
              ),
            ),
      ),
    ),
  );
}

/** The rows of the data table, as one sentence a screen reader reads. */
export function tableText<M>(frame: ChartFrame<M>) {
  const [, ...series] = frame.table.head;
  return frame.table.rows
    .map(([category, ...values]) =>
      [category, ...values.map((v, i) => `${series[i] ?? ''} ${v}`)].join(', '),
    )
    .join('; ');
}

/**
 * The data table as its own element, which a screen reader reaches after the
 * plot, as web's hidden table. The plot's hint keeps only the summary, so the
 * rows are read once, when asked for, not each time the plot takes focus.
 */
export function chartTable<M>(h: ThemedH<M>, frame: ChartFrame<M>, title: string) {
  return h.view
    .key('chart-table')
    .prop('accessible', true)
    .prop('accessibilityLabel', `${frame.labels.table}: ${title}. ${tableText(frame)}`)
    .style({ position: 'absolute', left: 0, bottom: 0, width: 1, height: 1 });
}

/** The caller's periods as chips; the chosen one is selected. */
function ranges<M>(h: ThemedH<M>, frame: ChartFrame<M>) {
  const t = h.reads.theme;
  if (frame.ranges.length === 0) {
    return null;
  }
  return h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
    frame.ranges.map((range) =>
      Pressable(h, { onPress: range.onPress })
        .key(range.key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', range.label)
        .prop('accessibilityState', { selected: range.active })
        .style({
          minHeight: 44,
          justifyContent: 'center',
          paddingHorizontal: 16,
          borderRadius: NativeTokens.nativeMetrics.radiusControl,
          borderWidth: 1,
          borderColor: range.active ? t.lineStrong : t.line,
          backgroundColor: range.active ? t.surfaceRaised : 'transparent',
        })
        .children(chartLabel(h, range.label, range.active ? t.fg : t.fgMuted, 14)),
    ),
  );
}

function picker<M>(h: ThemedH<M>, frame: ChartFrame<M>) {
  const t = h.reads.theme;
  if (frame.picker.length === 0) {
    return ranges(h, frame);
  }
  return h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
    frame.picker.map((choice) =>
      Pressable(h, { onPress: choice.onPress })
        .key(choice.key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${choice.label} ${choice.total}`)
        .prop('accessibilityState', { selected: choice.active })
        .style({
          flexGrow: 1,
          flexBasis: 112,
          minWidth: 0,
          minHeight: 44,
          gap: 4,
          paddingHorizontal: 16,
          paddingVertical: 8,
          borderRadius: NativeTokens.nativeMetrics.radiusControl,
          borderWidth: 1,
          borderColor: choice.active ? t.lineStrong : t.line,
          backgroundColor: choice.active ? t.surfaceRaised : 'transparent',
        })
        .children(
          chartLabel(h, choice.label, t.fgMuted).prop('numberOfLines', 1),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 20,
              lineHeight: 28,
              fontWeight: '600',
              fontVariant: ['tabular-nums'],
              color: t.fg,
            })
            .prop('numberOfLines', 1)
            .children(choice.total),
        ),
    ),
  );
}

/** A chart's card: title, picker, the plot or its state, and the footer note. */
export function chartCard<M, R>(
  h: ThemedH<M>,
  options: CartesianChartOptions<M>,
  frame: ChartFrame<M>,
  plot: () => Exclude<View.Content<M, R>, View.Text>,
) {
  const t = h.reads.theme;
  if (!frame.card) {
    return h.view.style({ gap: 12 }).children(picker(h, frame), body(h, options, frame, plot));
  }
  const { footer } = options;
  return NativeCard.card(h)
    .style({ width: '100%' })
    .children(
      NativeCard.cardHeader(h).children(
        NativeCard.cardTitle(h).children(options.title),
        options.description !== undefined &&
          NativeCard.cardDescription(h).children(options.description),
        picker(h, frame),
      ),
      NativeCard.cardContent(h).children(body(h, options, frame, plot)),
      footer !== undefined &&
        frame.state === 'ready' &&
        NativeCard.cardFooter(h)
          .style({ flexDirection: 'column', alignItems: 'flex-start', gap: 8 })
          .children(
            footer.trend !== undefined &&
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                chartLabel(h, footer.trend, t.fg, 14).style({ fontWeight: '500' }),
                footer.trendDirection !== undefined &&
                  icon(h, {
                    icon: footer.trendDirection === 'down' ? TrendingDown : TrendingUp,
                    size: 16,
                  }),
              ),
            footer.note !== undefined && chartLabel(h, footer.note, t.fgMuted, 14),
          ),
    );
}

type Row = CartesianProps['rows'][number];
type Place = { x: number; y: number; right: boolean; bottom: boolean };

/** The tooltip's size until it is measured: a heading and a line per value. */
export const tipEstimate = (row: Row) => ({
  width: 140,
  height: 24 + 20 * (row.values.length + 1),
});

/** The hovered category's tooltip: where it sits and what it lists. */
export function chartTooltip<M>(
  h: ThemedH<M>,
  options: CartesianChartOptions<M>,
  series: CartesianProps['series'],
  row: Row | undefined,
  place: Place | undefined,
  size: { width: number; height: number },
) {
  const t = h.reads.theme;
  const settings = options.tooltip === false ? undefined : (options.tooltip ?? {});
  if (row === undefined || settings === undefined || place === undefined) {
    return;
  }
  const indicator = settings.indicator ?? 'dot';
  const heading = settings.heading === false ? undefined : (settings.heading ?? row.heading);
  return {
    style: {
      ...(place.right ? { right: size.width - place.x + 10 } : { left: place.x + 10 }),
      ...(place.bottom ? { bottom: size.height - place.y + 10 } : { top: place.y + 10 }),
    },
    children: [
      heading !== undefined && chartLabel(h, heading, t.fg).style({ fontWeight: '500' }),
      ...series.map((one, j) => {
        const fill = themeRole(t, CartesianState.dataRole(row.token ?? one.token));
        let mark = null;
        if (indicator === 'dot') {
          mark = h.view.style({ width: 8, height: 8, borderRadius: 2, backgroundColor: fill });
        } else if (indicator === 'line') {
          mark = h.view.style({ width: 2, height: 10, backgroundColor: fill });
        } else if (indicator === 'dashed') {
          mark = h.view.style({
            width: 0,
            height: 10,
            borderLeftWidth: 2,
            borderStyle: 'dashed',
            borderColor: fill,
          });
        }
        return h.view
          .key(one.label)
          .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6, flexGrow: 1 })
              .children(mark, chartLabel(h, one.label, t.fgMuted)),
            chartLabel(h, row.texts[j] ?? '', t.fg).style({ fontWeight: '500' }),
          );
      }),
    ],
  };
}

/** The tooltip box, at the place `chartTooltip` picks. */
export const tipBox = <M>(h: ThemedH<M>, style: globalThis.Record<string, number>) =>
  h.view.style({
    position: 'absolute',
    pointerEvents: 'none',
    borderWidth: 1,
    borderColor: h.reads.theme.line,
    backgroundColor: h.reads.theme.bg,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
    minWidth: 128,
    ...style,
  });
