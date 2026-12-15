import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockActivityTerrainOptions } from '@repo/design-system/ui/block-activity-terrain-options';
import * as BlockActivityTerrainState from '@repo/design-system/ui/block-activity-terrain-state';
import { blockActivityTerrainView } from '@repo/design-system/ui/block-activity-terrain-view';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as BlockTerrainSvg from '@repo/design-system/ui/native/internal/block-terrain-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockActivityTerrain as blockActivityTerrainStyles,
  blockActivityTerrainNative,
  terrainDelta,
  terrainScale,
} from '@repo/design-system/ui/native/styles/block-activity-terrain';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, Maximize, Minus, Plus } from 'lucide';

const Control = Native.component({
  ...BlockActivityTerrainState.blockActivityTerrainSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockActivityTerrainState.blockActivityTerrainState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockActivityTerrainStyles(theme);
    const over = blockActivityTerrainNative(theme);
    const s = {
      ...own,
      top: { ...own.top, view: { ...own.top.view, ...over.top.view } },
      controls: { ...own.controls, view: { ...own.controls.view, ...over.controls.view } },
      stage: { ...own.stage, view: { ...own.stage.view, ...over.stage.view } },
      stats: { ...own.stats, view: { ...own.stats.view, ...over.stats.view } },
      stat: { ...own.stat, view: { ...own.stat.view, ...over.stat.view } },
    };
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = blockActivityTerrainView(p, model);
    const { labels: words, figure, status, day, dayTotal, total, peak, delta, up, scene } = v;
    const scale = terrainScale(theme);
    const swatches = [scale.s1, scale.s2, scale.s3, scale.s4, scale.s5];
    const deltaColor = (up ? terrainDelta(theme).up : terrainDelta(theme).down).text.color;
    const { width, height } = model.size;
    const dim = model.flown && model.mode === 'terrain';

    const square = (
      key: string,
      label: string,
      message: typeof BlockActivityTerrainState.BlockActivityTerrainMessage.Type,
      icon: typeof Plus,
    ) =>
      Pressable(h, { onPress: message, props: { pressedStyle: { opacity: 0.85 } } })
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({
          ...chrome.button.view,
          ...chrome.outline.view,
          ...chrome.roundedLg.view,
          ...s.square.view,
        })
        .children(uiIcon(h, { icon, size: 16, color: theme.fg }));

    // Taking the touch turns the terrain; a touch that stays put is a tap on a column.
    const touch = Pan(h, {
      element: h.view
        .key('touch')
        .style({ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 })
        .prop('accessible', true)
        .prop('accessibilityRole', 'adjustable')
        .prop('accessibilityLabel', `${v.gridLabel} ${words.touchHelp}`)
        .prop('accessibilityValue', { text: status })
        .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
        .on('accessibilityAction', ({ actionName }) =>
          BlockActivityTerrainState.BlockActivityTerrainMessage.ZoomBy({
            factor: actionName === 'increment' ? 1.3 : 1 / 1.3,
          }),
        )
        .on('pointerDown', ({ offsetX, offsetY }) =>
          BlockActivityTerrainState.BlockActivityTerrainMessage.Press({ x: offsetX, y: offsetY }),
        )
        .on('pointerUp', ({ offsetX, offsetY }) =>
          BlockActivityTerrainState.BlockActivityTerrainMessage.Lift({ x: offsetX, y: offsetY }),
        ),
      props: { threshold: 6 },
      onMove: (g) =>
        BlockActivityTerrainState.BlockActivityTerrainMessage.Drag({ dx: g.dx, dy: g.dy }),
      onEnd: BlockActivityTerrainState.BlockActivityTerrainMessage.Drop(),
      onCancel: BlockActivityTerrainState.BlockActivityTerrainMessage.Drop(),
    }).children(
      width > 0 &&
        height > 0 &&
        BlockTerrainSvg.terrainSurface(
          scene(width, height, {
            stops: swatches.map((sw) => sw.view.backgroundColor),
            dimTo: theme.surface,
            days: v.dayShort,
            hour: (hour) => v.axisHours[hour] ?? '',
          }),
          width,
          height,
          {
            fg: theme.fg,
            muted: dim
              ? BlockTerrainSvg.blendHex(theme.fgMuted, theme.surface, 0.6)
              : theme.fgMuted,
          },
        ),
    );

    const stat = (id: string, last: boolean) =>
      h.view.key(id).style({ ...s.stat.view, ...(!last && s.statRuleBelow.view) });
    const statLabel = (text: string) => h.text.style(s.statLabel.text).children(text);
    const line = () => h.view.style(s.statLine.view);

    const header = h.view.style(s.top.view).children(
      h.view
        .style(s.lead.view)
        .children(
          h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
          p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
        ),
      blockRangePicker(h, {
        key: 'activity-terrain-view',
        label: words.view,
        options: v.modeOptions,
        value: model.mode,
        onChange: (value) => {
          const mode = BlockActivityTerrainState.modeOf(value);
          return mode === undefined
            ? undefined
            : BlockActivityTerrainState.BlockActivityTerrainMessage.SetMode({ mode });
        },
      }),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.view
        .key('activity-terrain')
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockActivityTerrainState.BlockActivityTerrainMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view
      .key('activity-terrain')
      .style(chrome.card.view)
      .children(
        header,
        h.view.style(s.controls.view).children(
          blockRangePicker(h, {
            key: 'activity-terrain-figure',
            label: words.figure,
            options: v.figureOptions,
            value: figure.id,
            onChange: (value) =>
              BlockActivityTerrainState.BlockActivityTerrainMessage.SetFigure({ figure: value }),
          }),
          h.view
            .prop('accessible', false)
            .style(s.legend.view)
            .children(
              h.text.style(s.legend.text).children(words.fewer),
              swatches.map((sw, i) =>
                h.view.key(`legend-${i}`).style({ ...s.swatch.view, ...sw.view }),
              ),
              h.text.style(s.legend.text).children(words.more),
            ),
        ),
        h.view
          .style(s.stage.view)
          .on('layout', ({ layout }) =>
            BlockActivityTerrainState.BlockActivityTerrainMessage.Measured({
              width: layout.width,
              height: layout.height,
            }),
          )
          .children(
            touch,
            h.text.prop('pointerEvents', 'none').style(s.hint.text).children(words.touchHint),
            h.view
              .prop('accessibilityRole', 'toolbar')
              .prop('accessibilityLabel', words.view)
              .style(s.zoom.view)
              .children(
                square(
                  'zoom-out',
                  words.zoomOut,
                  BlockActivityTerrainState.BlockActivityTerrainMessage.ZoomBy({ factor: 1 / 1.3 }),
                  Minus,
                ),
                square(
                  'zoom-in',
                  words.zoomIn,
                  BlockActivityTerrainState.BlockActivityTerrainMessage.ZoomBy({ factor: 1.3 }),
                  Plus,
                ),
                square(
                  'fit',
                  words.fit,
                  BlockActivityTerrainState.BlockActivityTerrainMessage.Reset(),
                  Maximize,
                ),
              ),
          ),
        h.text.prop('accessibilityLiveRegion', 'polite').style(s.status.text).children(status),
        h.view.style(s.stats.view).children(
          stat('total', false).children(
            statLabel(v.thisWeek),
            line().children(
              h.text
                .style(s.big.text)
                .children(rollingNumber(h, { key: 'terrain-total', text: total })),
              h.view
                .prop('accessible', true)
                .prop('accessibilityLabel', `${up ? words.up : words.down} ${delta}`)
                .style(s.delta.view)
                .children(
                  uiIcon(h, {
                    icon: up ? ArrowUp : ArrowDown,
                    size: 12,
                    color: deltaColor,
                  }),
                  h.text
                    .style({
                      ...s.delta.text,
                      color: deltaColor,
                    })
                    .children(delta),
                ),
            ),
          ),
          stat('peak', false).children(
            statLabel(words.peakHour),
            line().children(
              h.text
                .style(s.mid.text)
                .children(rollingNumber(h, { key: 'terrain-peak', text: peak })),
            ),
          ),
          stat('busiest', true).children(
            statLabel(words.busiestDay),
            line().children(
              h.text.style(s.mid.text).children(day),
              h.text.style(s.statSub.text).children(`${dayTotal} ${figure.noun}`),
            ),
          ),
        ),
      );
  },
});

/**
 * A week of hourly activity as a 3D terrain. Drag to turn it, tap a column to
 * fly in to that hour, use the buttons to zoom, or flatten the terrain into a
 * heatmap.
 */
export function blockActivityTerrain<M>(h: ThemedH<M>, options: BlockActivityTerrainOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockActivityTerrainState.blockActivityTerrainProps(
      options,
      h.reads.theme.reducedMotion === true,
    ),
    onEmit: BlockActivityTerrainState.blockActivityTerrainEmit(options),
  });
}
