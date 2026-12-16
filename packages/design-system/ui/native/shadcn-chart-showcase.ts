import * as Native from '@effect/ui-native/Native';
import type { MiniScene, MiniTooltip } from '@repo/design-system/ui/chart-chrome-options';
import * as MiniChart from '@repo/design-system/ui/native/internal/mini-chart';
import { chartsChrome } from '@repo/design-system/ui/native/styles/charts-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { showcaseCells } from '@repo/design-system/ui/shadcn-chart-showcase-cells';
import type {
  ShadcnChartShowcaseOptions,
  ShowcaseCell,
  ShowcaseModel,
} from '@repo/design-system/ui/shadcn-chart-showcase-options';
import * as UiShadcnChartShowcaseOptions from '@repo/design-system/ui/shadcn-chart-showcase-options';
import * as ShadcnChartShowcaseScene from '@repo/design-system/ui/shadcn-chart-showcase-scene';

type Msg = typeof UiShadcnChartShowcaseOptions.ShadcnShowcaseMessage.Type;
type H = ThemedH<Msg>;
type Tip = MiniTooltip & { readonly compact: boolean; readonly separator: string };

const dim = 0.4;

/** What a screen reader hears for an inspected row, such as "Jan: Desktop 186, Mobile 80". */
function spoken(tip: Tip) {
  const rows = tip.rows.map((row) => `${row.name} ${row.value}`).join(', ');
  return tip.label === '' ? rows : `${tip.label}: ${rows}`;
}

/** The tooltip over the inspected row: it opens toward the middle of the chart, so it stays inside. */
function tooltip(h: H, scene: MiniScene, index: number, tip: Tip) {
  const s = chartsChrome(h.reads.theme);
  const anchor = ShadcnChartShowcaseScene.tooltipAnchor(scene, index);
  const side = anchor.right
    ? { right: `${100 - anchor.left}%` as const }
    : { left: `${anchor.left}%` as const };
  return h.view
    .key('tooltip')
    .style({ ...s.anchor.view, top: `${anchor.top}%`, ...side })
    .prop('pointerEvents', 'none')
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .children(
      h.view.style({ ...s.panel.view, ...(tip.compact ? s.panelCompact.view : {}) }).children(
        tip.label !== '' &&
          h.text
            .key('label')
            .style({ ...s.tipLabel.text, ...(tip.compact ? s.tipLabelCompact.text : {}) })
            .children(tip.label),
        h.view
          .key('rows')
          .style(s.tipRows.view)
          .children(
            tip.rows.map((row) =>
              h.view
                .key(row.key)
                .style(s.tipRow.view)
                .children(
                  h.view.style({ ...s.tipDot.view, backgroundColor: row.color }),
                  h.text
                    .style({
                      ...s.tipName.text,
                      ...(tip.separator === '' ? s.tipName.view : s.tipNameTight.view),
                    })
                    .children(`${row.name}${tip.separator}`),
                  h.text
                    .style({ ...s.tipValue.text, ...(tip.compact ? s.tipValueStrong.text : {}) })
                    .children(row.value),
                ),
            ),
          ),
      ),
    );
}

/** The legend of a cell. An interactive one is a row of buttons: pressing one hides its series, and pressing it again shows it. */
function legend(h: H, cell: ShowcaseCell, model: ShowcaseModel) {
  const s = chartsChrome(h.reads.theme);
  const rows = ShadcnChartShowcaseScene.legendRows(cell, model);
  const config = cell.legend;
  if (config === undefined || rows.length === 0) {
    return null;
  }
  const interactive = config.interactive === true;
  return h.view
    .key('legend')
    .style({
      ...s.legend.view,
      ...(config.align === 'end' ? s.legendEnd.view : {}),
      ...(config.position === 'right' ? s.legendColumn.view : {}),
    })
    .children(
      rows.map((row) => {
        const item = h.view
          .key(row.key)
          .style({ ...s.legendItem.view, ...(row.off ? { opacity: dim } : {}) })
          .children(
            MiniChart.legendGlyph(h, row.icon, row.color),
            h.text
              .style({ ...s.legendLabel.text, ...(row.off ? s.legendOffText.text : {}) })
              .children(row.name),
          );
        return interactive
          ? item
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', row.name)
              .prop('accessibilityState', { checked: !row.off })
              .on('press', () =>
                UiShadcnChartShowcaseOptions.ShadcnShowcaseMessage.Toggled({ key: row.key }),
              )
          : item.prop('accessible', true).prop('accessibilityLabel', row.name);
      }),
    );
}

function card(h: H, cell: ShowcaseCell, model: ShowcaseModel) {
  const s = chartsChrome(h.reads.theme);
  const scene = ShadcnChartShowcaseScene.cellScene(cell, model);
  const tip = ShadcnChartShowcaseScene.cellTooltip(cell, model);
  const inspected = model.cell === cell.id ? model.index : -1;
  const chart = MiniChart.miniChart(h, {
    scene,
    hovered: inspected,
    inspect: (index) =>
      UiShadcnChartShowcaseOptions.ShadcnShowcaseMessage.Inspected({ cell: cell.id, index }),
    clear: () => UiShadcnChartShowcaseOptions.ShadcnShowcaseMessage.Cleared(),
    announce: tip ? spoken(tip) : '',
    overlay: tip ? [tooltip(h, scene, inspected, tip)] : [],
  });
  const key = legend(h, cell, model);
  const side = cell.legend?.position === 'right';
  const top = cell.legend?.position === 'top';
  return h.view
    .key(cell.id)
    .style(s.card.view)
    .children(
      h.text.key('title').style(s.cardTitle.text).children(cell.title),
      h.view
        .key('body')
        .style(side ? s.body.view : s.bodyColumn.view)
        .children(
          top && key,
          side ? h.view.style(s.chart.view).children(chart) : chart,
          !top && key,
        ),
    );
}

const Showcase = Native.component({
  ...UiShadcnChartShowcaseOptions.shadcnShowcaseSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...UiShadcnChartShowcaseOptions.shadcnShowcaseBehavior,
  view: (h, model) =>
    h.view
      .style(chartsChrome(h.reads.theme).grid.view)
      .children(showcaseCells[h.props.name].map((cell) => card(h, cell, model))),
});

/**
 * The four shadcn chart pages as cards of mini charts: axis labels, the default legend, the default
 * tooltip, and a title with a description for assistive technology. A touch inspects a row.
 */
export function shadcnChartShowcase<M>(h: ThemedH<M>, options: ShadcnChartShowcaseOptions) {
  return Showcase(h, { key: options.name, props: { name: options.name } });
}
