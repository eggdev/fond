import { Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { HoloStickerOptions } from '@repo/design-system/ui/holo-sticker-options';
import * as HoloStickerState from '@repo/design-system/ui/holo-sticker-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { holoSticker as holoStickerStyles } from '@repo/design-system/ui/native/styles/micro-craft';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The peeled corner, on the sticker's 100-unit square: the fold's two ends and the corner's mirror image. */
const FLAP = 'M61 0 L100 31 L69.8 38 Z';
const PERSPECTIVE = 700;

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

const HoloStickerControl = Native.component(HoloStickerState.holoStickerSpec).make({
  init: () => HoloStickerState.holoStickerInit(),
  update: {
    Aimed: ($, { x, y }) => $.evolve(HoloStickerState.aimHoloSticker($.model, x, y)),
    Rested: ($) => $.evolve({ x: 0, y: 0, engaged: false }),
  },
  parts: (p, model) => ({
    ...HoloStickerState.deriveHoloSticker(p.props, model),
    stage: p.part('view', (view, half: number) =>
      Pan(
        { view },
        {
          props: { threshold: 4 },
          onMove: (g) =>
            HoloStickerState.holoStickerMessage.Aimed({
              x: clamp(g.dx / half),
              y: clamp(g.dy / half),
            }),
          onEnd: () => HoloStickerState.holoStickerMessage.Rested(),
          onCancel: () => HoloStickerState.holoStickerMessage.Rested(),
        },
      ),
    ),
  }),
});

export function holoSticker<M>(h: ThemedH<M>, options: HoloStickerOptions) {
  const { theme } = h.reads;
  const styles = holoStickerStyles(theme);
  const side = NativeTokens.nativeMetrics.spacing * (options.size ?? 32);
  const half = side / 2;
  const pitch = side / 12.5;
  const originX = (side - (HoloStickerState.HOLO_COLUMNS - 1) * pitch) / 2;
  const originY = (side - (HoloStickerState.HOLO_ROWS - 1) * pitch) / 2;
  const dot = pitch * 0.32;
  return HoloStickerControl(h, {
    key: options.key,
    props: { still: options.still ?? false },
    view: (parts) =>
      parts
        .stage(h.view, half)
        .prop('accessible', true)
        .prop('accessibilityRole', 'image')
        .prop('accessibilityLabel', options.label ?? 'Holographic foil sticker')
        .style(styles.stage.view)
        .children(
          h.view
            .key('sticker')
            .prop('accessibilityElementsHidden', true)
            .prop('importantForAccessibility', 'no-hide-descendants')
            .style({
              ...styles.sticker.view,
              width: side,
              height: side,
              transform: [
                { perspective: PERSPECTIVE },
                { rotateX: `${parts.rotateX}deg` },
                { rotateY: `${parts.rotateY}deg` },
              ],
            })
            .children(
              h.view
                .key('body')
                .style({ ...styles.body.view, borderTopRightRadius: side * 0.3 })
                .children(
                  h.view.key('face').style(styles.face.view),
                  // The foil's sheen and glare slide with the tilt, as the web's gradients do.
                  h.view
                    .key('sheen')
                    .prop('pointerEvents', 'none')
                    .style({
                      ...styles.layer.view,
                      backgroundColor: theme.successFg,
                      opacity: 0.16,
                      transform: [
                        { translateX: (parts.glareX - 50) * 0.6 },
                        { translateY: (parts.glareY - 50) * 0.6 },
                      ],
                    }),
                  ...HoloStickerState.HOLO_DOTS.map((cell) =>
                    h.view.key(`dot-${cell.col}-${cell.row}`).style({
                      ...styles.dot.view,
                      width: dot * 2,
                      height: dot * 2,
                      left: originX + cell.col * pitch - dot,
                      top: originY + cell.row * pitch - dot,
                      opacity: cell.on ? 0.98 : 0.1,
                    }),
                  ),
                  h.view
                    .key('glare')
                    .prop('pointerEvents', 'none')
                    .style({
                      ...styles.dot.view,
                      width: side * 0.6,
                      height: side * 0.6,
                      left: (side * parts.glareX) / 100 - side * 0.3,
                      top: (side * parts.glareY) / 100 - side * 0.3,
                      opacity: 0.16,
                    }),
                ),
              ChartSvg.chartSurface
                .key('flap')
                .prop('vbWidth', 100)
                .prop('vbHeight', 100)
                .prop('bbWidth', side)
                .prop('bbHeight', side)
                .style({ position: 'absolute', top: 0, left: 0, width: side, height: side })
                .children(
                  ChartSvg.chartPath.prop('d', FLAP).prop('fill', theme.fg).prop('opacity', 0.9),
                ),
            ),
        ),
  });
}
