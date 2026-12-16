import type { CartesianChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import type { CartesianProps } from '@repo/design-system/ui/cartesian-state';
import type { ChartFrame } from '@repo/design-system/ui/chart-frame';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { chartFrameStyles as styles } from '@repo/design-system/ui/web/internal/chart-frame.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { TrendingDown, TrendingUp, TriangleAlert } from 'lucide';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className;

/** A role of theme.css as a CSS color. */
export const roleColor = (role: string) => `var(--${role})`;

/** The plot box: 16:9, or the caller's fixed height. */
export function plotBox<M>(h: Html.H<M>, height: number | undefined) {
  const box = h.div.class(css(styles.plot, height !== undefined && styles.fixed));
  return height === undefined ? box : box.style({ height: `${height}px` });
}

/** Bars of a loading plot: the chart's shape without its data. */
const BONES = [0.55, 0.8, 0.4, 0.95, 0.65, 0.75];

function body<M, R>(
  h: Html.H<M>,
  options: CartesianChartOptions<M>,
  frame: ChartFrame<M>,
  plot: () => View.Content<M, R>,
) {
  return Match.value(frame.state).pipe(
    Match.when('loading', () =>
      plotBox(h, options.height)
        .attrs({ role: 'status', 'aria-label': frame.labels.loading })
        .children(
          h.div.class(css(styles.bones)).children(
            BONES.map((part, i) =>
              h.div
                .key(String(i))
                .class(css(styles.bone))
                .style({ height: `${part * 100}%` })
                .children(skeleton(h, { className: css(styles.bone) })),
            ),
          ),
        ),
    ),
    Match.when('error', () =>
      plotBox(h, options.height)
        .class(css(styles.state))
        .children(
          WebAlert.alert(h, {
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
        .class(css(styles.state))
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
      h.div.children(
        plot(),
        frame.legend.length > 0 &&
          h.div.class(css(styles.legend)).children(
            frame.legend.map((s) =>
              h.div
                .key(s.key)
                .class(css(styles.key))
                .children(
                  h.span
                    .class(css(styles.swatch))
                    .style({ backgroundColor: roleColor(CartesianState.dataRole(s.token)) }),
                  s.label,
                ),
            ),
          ),
        // A table ignores a 1px box, so a hidden wrapper clips it.
        h.div
          .class(css(a11y.hidden))
          .children(
            h.table.children(
              h.caption.children(`${frame.labels.table}: ${options.title}`),
              h.thead.children(
                h.tr.children(
                  frame.table.head.map((cell, i) =>
                    h.th.key(String(i)).attr('scope', 'col').children(cell),
                  ),
                ),
              ),
              h.tbody.children(
                frame.table.rows.map((row, r) =>
                  h.tr
                    .key(String(r))
                    .children(
                      row.map((cell, i) =>
                        i === 0
                          ? h.th.key('0').attr('scope', 'row').children(cell)
                          : h.td.key(String(i)).children(cell),
                      ),
                    ),
                ),
              ),
            ),
          ),
      ),
    ),
  );
}

/** The caller's periods as chips; the chosen one is pressed. */
function ranges<M>(h: Html.H<M>, frame: ChartFrame<M>) {
  if (frame.ranges.length === 0) {
    return null;
  }
  return h.div.class(css(styles.picker)).children(
    frame.ranges.map((range) =>
      h.button
        .key(range.key)
        .attrs({ type: 'button', 'aria-pressed': range.active ? 'true' : 'false' })
        .class(css(styles.choice, styles.chip, range.active && styles.chosen))
        .on('click', range.onPress)
        .children(h.span.class(css(styles.clip)).children(range.label)),
    ),
  );
}

function picker<M>(h: Html.H<M>, frame: ChartFrame<M>) {
  if (frame.picker.length === 0) {
    return ranges(h, frame);
  }
  return h.div.class(css(styles.picker)).children(
    frame.picker.map((choice) =>
      h.button
        .key(choice.key)
        .attrs({
          type: 'button',
          'aria-pressed': choice.active ? 'true' : 'false',
          'aria-label': `${choice.label} ${choice.total}`,
        })
        .class(css(styles.choice, choice.active && styles.chosen))
        .on('click', choice.onPress)
        .children(
          h.span.class(css(styles.choiceLabel, styles.clip)).children(choice.label),
          h.span.class(css(styles.choiceTotal, styles.clip)).children(choice.total),
        ),
    ),
  );
}

/** A chart's card: title, picker, the plot or its state, and the footer note. */
export function chartCard<M, R>(
  h: Html.H<M>,
  options: CartesianChartOptions<M>,
  frame: ChartFrame<M>,
  plot: () => View.Content<M, R>,
) {
  if (!frame.card) {
    return h.div.class(css(styles.bare)).children(picker(h, frame), body(h, options, frame, plot));
  }
  const { footer } = options;
  return WebCard.card(h, { className: css(styles.card) }).children(
    WebCard.cardHeader(h).children(
      h.div
        .class(css(styles.header))
        .children(
          h.div.children(
            WebCard.cardTitle(h).children(options.title),
            options.description !== undefined &&
              WebCard.cardDescription(h).children(options.description),
          ),
          picker(h, frame),
        ),
    ),
    WebCard.cardContent(h).children(body(h, options, frame, plot)),
    footer !== undefined &&
      frame.state === 'ready' &&
      WebCard.cardFooter(h).children(
        h.div.class(css(styles.footer)).children(
          footer.trend !== undefined &&
            h.div.class(css(styles.trend)).children(
              footer.trend,
              footer.trendDirection !== undefined &&
                icon(h, {
                  icon: footer.trendDirection === 'down' ? TrendingDown : TrendingUp,
                  size: 16,
                }),
            ),
          footer.note !== undefined && h.div.class(css(styles.muted)).children(footer.note),
        ),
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
  h: Html.H<M>,
  options: CartesianChartOptions<M>,
  series: CartesianProps['series'],
  row: Row | undefined,
  place: Place | undefined,
  size: { width: number; height: number },
) {
  const settings = options.tooltip === false ? undefined : (options.tooltip ?? {});
  if (row === undefined || settings === undefined || place === undefined) {
    return null;
  }
  const indicator = settings.indicator ?? 'dot';
  const heading = settings.heading === false ? undefined : (settings.heading ?? row.heading);
  return {
    style: {
      [place.right ? 'right' : 'left']: `${(place.right ? size.width - place.x : place.x) + 10}px`,
      [place.bottom ? 'bottom' : 'top']:
        `${(place.bottom ? size.height - place.y : place.y) + 10}px`,
    },
    children: [
      heading !== undefined && h.div.class(css(styles.tipHeading)).children(heading),
      series.map((one, j) => {
        const fill = roleColor(CartesianState.dataRole(row.token ?? one.token));
        return h.div
          .key(one.label)
          .class(css(styles.tipLine))
          .children(
            h.span
              .class(css(styles.key, styles.muted))
              .children(
                indicator !== 'none' &&
                  h.span
                    .class(
                      css(
                        styles.swatch,
                        indicator === 'line' && styles.line,
                        indicator === 'dashed' && styles.dashed,
                      ),
                    )
                    .style(
                      indicator === 'dashed' ? { borderColor: fill } : { backgroundColor: fill },
                    ),
                h.span.class(css(styles.keyText)).children(one.label),
              ),
            h.span.class(css(styles.value)).children(row.texts[j] ?? ''),
          );
      }),
    ],
  };
}
