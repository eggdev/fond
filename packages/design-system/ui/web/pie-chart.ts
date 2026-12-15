import type { PieChartOptions } from '@repo/design-system/ui/chart-options';
import * as PieChart from '@repo/design-system/ui/pie-chart';
import type { PieScene } from '@repo/design-system/ui/pie-chart';
import * as SelectState from '@repo/design-system/ui/select-state';
import { card } from '@repo/design-system/ui/styles/card';
import { select } from '@repo/design-system/ui/styles/select';
import { selectInput } from '@repo/design-system/ui/styles/select-input';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import { selectOpening } from '@repo/design-system/ui/web/internal/select-opening';
import { selectList } from '@repo/design-system/ui/web/internal/select.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Select } from 'effect/ui/kit';
import { ChevronDown, TrendingUp } from 'lucide';

const styles = stylex.create({
  card: { width: 960, maxWidth: '100%', display: 'flex', flexDirection: 'column' },
  header: { alignItems: 'center', paddingBottom: 0 },
  interactiveHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 0,
  },
  titles: { display: 'grid', gap: 4 },
  content: { paddingBottom: 0 },
  plot: {
    position: 'relative',
    width: 250,
    aspectRatio: '1',
    maxWidth: '100%',
    marginInline: 'auto',
    fontSize: 12,
    lineHeight: '16px',
  },
  wide: { width: 300 },
  svg: { width: '100%', height: '100%', overflow: 'visible', display: 'block' },
  label: { pointerEvents: 'none', fill: 'var(--fg)' },
  inside: { fill: 'var(--bg)' },
  centerValue: { fontSize: 30, fontWeight: 600 },
  muted: { fill: 'var(--fg-muted)' },
  footer: { flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1 },
  trend: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 },
  note: { color: 'var(--fg-muted)' },
  legend: {
    position: 'absolute',
    bottom: 13,
    insetInline: 5,
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    color: 'var(--fg-muted)',
  },
  legendItem: {
    flexBasis: '25%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 2, flexShrink: 0 },
  tooltip: {
    position: 'absolute',
    zIndex: 1,
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderRadius: 10,
    backgroundColor: 'var(--bg)',
    paddingBlock: 8,
    paddingInline: 12,
    boxShadow: '0 4px 16px rgb(0 0 0 / 8%)',
  },
  tooltipRow: { display: 'flex', alignItems: 'center', gap: 12 },
  indicator: { display: 'flex', alignItems: 'center', gap: 6, color: 'var(--fg-muted)' },
  tooltipTitle: { marginBottom: 4, fontWeight: 500 },
  value: { fontWeight: 500, fontVariantNumeric: 'tabular-nums' },
  line: { height: 10, width: 2 },
  select: {
    width: 130,
    height: 28,
    minHeight: 28,
    borderRadius: 8,
    borderColor: 'var(--line)',
    fontSize: 12,
    paddingInline: 10,
  },
  swatch: { height: 12, width: 12, borderRadius: 2, flexShrink: 0 },
  option: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, lineHeight: '16px' },
});

function monthSelect<M>(
  h: Html.H<M>,
  value: string,
  open: boolean,
  change: (key: string) => M,
  setOpen: (open: boolean) => M,
) {
  const inner = (item: (typeof PieChart.monthOptions)[number]) =>
    h.span
      .class(stylex.props(styles.option).className)
      .children(
        h.span.class(stylex.props(styles.swatch).className).style({ backgroundColor: item.color }),
        item.label,
      );
  return Select(h, {
    key: 'month',
    props: {
      value,
      open,
      items: PieChart.monthOptions,
      placeholder: 'Select month',
      // The source's popup hangs 4px under the trigger, flush with its right edge.
      alignItemWithTrigger: false,
      side: 'bottom',
      align: 'end',
      sideOffset: 4,
      collisionPadding: 10,
    },
    onEmit: {
      Picked: ({ value: picked }) => (typeof picked === 'string' ? change(picked) : undefined),
      RequestedOpen: () => setOpen(true),
      RequestedClose: () => setOpen(false),
      Settled: () => {
        // The month selection is committed by Picked.
      },
    },
    view: (s) =>
      h.div.children(
        s
          .trigger(
            h.button
              .attr('type', 'button')
              .attr('aria-label', 'Select a value')
              .class(stylex.props(select.trigger, styles.select).className),
          )
          .children(inner(PieChart.monthOption(value)), icon(h, { icon: ChevronDown, size: 14 })),
        s.mounted &&
          h.div
            .class(stylex.props(selectInput.scope).className)
            .onMount(selectOpening())
            .children(
              s.backdrop(h.div.class(stylex.props(selectInput.backdrop).className)),
              s.positioner(h.div.class(stylex.props(selectInput.positioner).className)).children(
                s.popup(h.div.class(stylex.props(selectInput.popup).className)).children(
                  s
                    .list(h.div.class(stylex.props(selectInput.list, selectList.list).className))
                    .children(
                      PieChart.monthOptions.map((m) =>
                        s
                          .item({
                            value: m.value,
                            element: h.div
                              .key(m.value)
                              .class(stylex.props(selectInput.item).className),
                          })
                          .children(
                            h.span
                              .class(stylex.props(selectInput.itemMark).className)
                              .children(
                                s
                                  .itemIndicator({ element: h.span, value: m.value })
                                  ?.children(icon(h, { icon: SelectState.selectCheck, size: 16 })),
                              ),
                            s.itemText(h.div).children(inner(m)),
                          ),
                      ),
                    ),
                ),
              ),
            ),
      ),
  });
}

function plot<M>(h: Html.H<M>, scene: PieScene, focus: (index: number) => M) {
  const { size, center } = scene;
  const tooltip = PieChart.pieTooltip(scene);
  return h.div.class(stylex.props(styles.plot, size === 300 && styles.wide).className).children(
    h.svg
      .class(stylex.props(styles.svg).className)
      .attrs({ viewBox: `0 0 ${size} ${size}`, role: 'group', 'aria-label': scene.title })
      .on('pointerleave', focus(-1))
      .children(
        scene.sectors.map((s, i) => {
          const shape = (d: string) =>
            h.path
              .attrs({
                d,
                fill: s.color,
                role: 'img',
                'aria-label': `${s.name}: ${s.value}`,
                tabindex: scene.legend ? undefined : '0',
              })
              .on('pointerenter', focus(i))
              .on('pointerleave', focus(-1))
              .on('focus', focus(i))
              .on('blur', focus(-1))
              .on('click', focus(i));
          return h.g.key(s.series + s.name).children(shape(s.d), s.extra && shape(s.extra));
        }),
        scene.labelsVisible &&
          scene.labelMode &&
          scene.sectors.map((s) => {
            const inside = scene.labelMode === 'inside';
            const pos = inside ? s.anchor : s.tip;
            return h.g
              .key(`label${s.name}`)
              .class(stylex.props(styles.label).className)
              .children(
                scene.labelMode === 'line' &&
                  h.line.attrs({
                    x1: String(s.edge.x),
                    y1: String(s.edge.y),
                    x2: String(pos.x),
                    y2: String(pos.y),
                    stroke: s.color,
                  }),
                h.svgText
                  .class(stylex.props(styles.label, inside && styles.inside).className)
                  .attrs({
                    x: String(pos.x),
                    y: String(pos.y),
                    'text-anchor': PieChart.labelAnchor(inside, pos.x, center.x),
                    'alignment-baseline': scene.labelMode === 'line' ? 'middle' : undefined,
                    dy: inside ? '0.355em' : undefined,
                  })
                  .children(inside ? s.name : String(s.value)),
              );
          }),
        scene.centerValue !== undefined &&
          h.svgText
            .attrs({
              x: String(center.x),
              y: String(center.y),
              'text-anchor': 'middle',
              'dominant-baseline': 'middle',
            })
            .class(stylex.props(styles.label).className)
            .children(
              h.tspan
                .class(stylex.props(styles.centerValue).className)
                .attrs({ x: String(center.x), y: String(center.y) })
                .children(scene.centerValue.toLocaleString('en-US')),
              h.tspan
                .class(stylex.props(styles.muted).className)
                .attrs({ x: String(center.x), y: String(center.y + 24) })
                .children('Visitors'),
            ),
      ),
    scene.legend &&
      h.div.class(stylex.props(styles.legend).className).children(
        scene.sectors.map((s) =>
          h.div
            .key(s.name)
            .class(stylex.props(styles.legendItem).className)
            .children(
              h.span.class(stylex.props(styles.dot).className).style({ backgroundColor: s.color }),
              s.name,
            ),
        ),
      ),
    tooltip &&
      h.div
        .attr('role', 'tooltip')
        .class(stylex.props(styles.tooltip).className)
        .style({
          [tooltip.right ? 'right' : 'left']:
            `${(tooltip.right ? size - tooltip.x : tooltip.x) + 10}px`,
          [tooltip.bottom ? 'bottom' : 'top']:
            `${(tooltip.bottom ? size - tooltip.y : tooltip.y) + 10}px`,
        })
        .children(
          tooltip.heading &&
            h.div.class(stylex.props(styles.tooltipTitle).className).children(tooltip.heading),
          h.div
            .class(stylex.props(styles.tooltipRow).className)
            .children(
              h.span
                .class(stylex.props(styles.indicator).className)
                .children(
                  h.span
                    .class(stylex.props(styles.dot, scene.stacked && styles.line).className)
                    .style({ backgroundColor: tooltip.color }),
                  tooltip.label,
                ),
              h.span.class(stylex.props(styles.value).className).children(String(tooltip.value)),
            ),
        ),
  );
}

const Chart = Html.component(PieChart.pieSpec).make({
  ...PieChart.pieBehavior,
  view: (h, model) => {
    const scene = PieChart.pieScene(h.props.name, model);
    const title = WebCard.cardTitle(h).children(scene.title);
    const description = WebCard.cardDescription(h).children(PieChart.pieDescription);
    return WebCard.card(h, { className: stylex.props(styles.card).className }).children(
      WebCard.cardHeader(h, {
        className: stylex.props(scene.interactive ? styles.interactiveHeader : styles.header)
          .className,
      }).children(
        scene.interactive
          ? h.div.class(stylex.props(styles.titles).className).children(title, description)
          : [title, description],
        scene.interactive &&
          monthSelect(
            h,
            model.month,
            model.open,
            (month) => PieChart.PieMessage.Select({ month }),
            (open) => PieChart.PieMessage.Open({ open }),
          ),
      ),
      h.div
        .class(stylex.props(card.content, styles.content).className)
        .children(plot(h, scene, (index) => PieChart.PieMessage.Focus({ index }))),
      scene.footer &&
        WebCard.cardFooter(h, { className: stylex.props(styles.footer).className }).children(
          h.div
            .class(stylex.props(styles.trend).className)
            .children(
              PieChart.pieTrend,
              scene.trendIcon && icon(h, { icon: TrendingUp, size: 16 }),
            ),
          h.div.class(stylex.props(styles.note).className).children(PieChart.pieNote),
        ),
    );
  },
});
export function pieChart<M>(h: Html.H<M>, { name }: PieChartOptions) {
  return Chart(h, { key: name, props: { name } });
}
