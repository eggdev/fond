import { Pressable } from '@effect/ui-native/kit';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { SlidersHorizontal } from 'lucide';

const { nativeMetrics: m } = NativeTokens;

export type RackGlyphKind =
  | 'dumbbell'
  | 'kettlebell'
  | 'barbell'
  | 'band'
  | 'med_ball'
  | 'vest'
  | 'plyo_box';

export type RackSlotTone = 'accent' | 'emerald' | 'sky' | 'amber' | 'coral';

function resolveToneColor(t: NativePalette, tone: RackSlotTone | undefined): string {
  if (tone === 'emerald') {
    return t.data5Fill;
  }
  if (tone === 'sky') {
    return t.data1Fill;
  }
  if (tone === 'amber') {
    return t.data2Fill;
  }
  if (tone === 'coral') {
    return t.data3Fill;
  }
  return t.accent;
}

function renderDumbbellGlyph<M>(h: ThemedH<M>, ratio: number, active: boolean, fill: string) {
  const t = h.reads.theme;
  const plateW = Math.round(m.spacing * (3.5 + ratio * 3.5));
  const plateH = Math.round(m.spacing * (1.5 + ratio * 1.4));
  const handleH = m.spacing * 2;
  const surfaceColor = active ? fill : t.surfaceRaised;
  const borderColor = active ? t.fg : t.fgMuted;

  return h.view
    .style({
      height: m.spacing * 11.5,
      width: m.spacing * 8.5,
      alignItems: 'center',
      justifyContent: 'flex-end',
      opacity: active ? 1 : 0.56,
    })
    .children(
      h.view.style({
        width: plateW,
        height: plateH,
        borderRadius: m.spacing,
        backgroundColor: surfaceColor,
        borderWidth: m.hairline,
        borderColor,
      }),
      h.view.style({
        width: m.spacing,
        height: handleH,
        backgroundColor: active ? t.fg : t.fgMuted,
      }),
      h.view.style({
        width: plateW,
        height: plateH,
        borderRadius: m.spacing,
        backgroundColor: surfaceColor,
        borderWidth: m.hairline,
        borderColor,
      }),
    );
}

function renderKettlebellGlyph<M>(h: ThemedH<M>, ratio: number, active: boolean, fill: string) {
  const t = h.reads.theme;
  const bell = Math.round(m.spacing * (4.2 + ratio * 3.8));
  const surfaceColor = active ? fill : t.surfaceRaised;
  const borderColor = active ? t.fg : t.fgMuted;

  return h.view
    .style({
      height: m.spacing * 11.5,
      width: m.spacing * 9,
      alignItems: 'center',
      justifyContent: 'flex-end',
      opacity: active ? 1 : 0.56,
    })
    .children(
      h.view.style({
        width: m.spacing * 4,
        height: m.spacing * 2.2,
        borderTopLeftRadius: m.spacing * 2,
        borderTopRightRadius: m.spacing * 2,
        borderWidth: m.spacing * 0.65,
        borderBottomWidth: 0,
        borderColor: active ? t.fg : t.fgMuted,
      }),
      h.view.style({
        width: bell,
        height: bell,
        borderRadius: Math.round(bell * 0.46),
        backgroundColor: surfaceColor,
        borderWidth: m.hairline,
        borderColor,
        marginTop: -m.hairline,
      }),
    );
}

function renderBandGlyph<M>(h: ThemedH<M>, ratio: number, active: boolean, fill: string) {
  const t = h.reads.theme;
  const loopW = Math.round(m.spacing * (3.6 + ratio * 2.8));
  const loopH = Math.round(m.spacing * (7.2 + ratio * 3.2));
  const thickness = Math.round(m.spacing * (0.75 + ratio * 0.9));

  return h.view
    .style({
      height: m.spacing * 11.5,
      width: m.spacing * 9,
      alignItems: 'center',
      justifyContent: 'flex-end',
      opacity: active ? 1 : 0.45,
    })
    .children(
      h.view.style({
        width: loopW,
        height: loopH,
        borderRadius: m.radiusPill,
        borderWidth: thickness,
        borderColor: active ? fill : t.fgMuted,
        backgroundColor: 'transparent',
      }),
    );
}

function renderBarbellPlateGlyph<M>(h: ThemedH<M>, ratio: number, active: boolean, fill: string) {
  const t = h.reads.theme;
  const diameter = Math.round(m.spacing * (5.2 + ratio * 4.8));
  const hole = m.spacing * 2.2;

  return h.view
    .style({
      height: m.spacing * 11.5,
      width: m.spacing * 10.5,
      alignItems: 'center',
      justifyContent: 'flex-end',
      opacity: active ? 1 : 0.56,
    })
    .children(
      h.view
        .style({
          width: diameter,
          height: diameter,
          borderRadius: m.radiusPill,
          backgroundColor: active ? fill : t.surfaceRaised,
          borderWidth: m.hairline,
          borderColor: active ? t.fg : t.fgMuted,
          alignItems: 'center',
          justifyContent: 'center',
        })
        .children(
          h.view.style({
            width: hole,
            height: hole,
            borderRadius: m.radiusPill,
            backgroundColor: t.surface,
            borderWidth: m.hairline,
            borderColor: active ? t.fg : t.fgMuted,
          }),
        ),
    );
}

function renderMedBallGlyph<M>(h: ThemedH<M>, ratio: number, active: boolean, fill: string) {
  const t = h.reads.theme;
  const size = Math.round(m.spacing * (4.8 + ratio * 4.4));

  return h.view
    .style({
      height: m.spacing * 11.5,
      width: m.spacing * 9.5,
      alignItems: 'center',
      justifyContent: 'flex-end',
      opacity: active ? 1 : 0.56,
    })
    .children(
      h.view
        .style({
          width: size,
          height: size,
          borderRadius: m.radiusPill,
          backgroundColor: active ? fill : t.surfaceRaised,
          borderWidth: m.hairline,
          borderColor: active ? t.fg : t.fgMuted,
          alignItems: 'center',
          justifyContent: 'center',
        })
        .children(
          h.view.style({
            width: Math.round(size * 0.65),
            height: m.hairline,
            backgroundColor: active ? t.bg : t.line,
            opacity: 0.45,
          }),
        ),
    );
}

function renderVestGlyph<M>(h: ThemedH<M>, ratio: number, active: boolean, fill: string) {
  const t = h.reads.theme;
  const width = Math.round(m.spacing * (5.2 + ratio * 2.4));
  const height = Math.round(m.spacing * (6.2 + ratio * 3.4));

  return h.view
    .style({
      height: m.spacing * 11.5,
      width: m.spacing * 9,
      alignItems: 'center',
      justifyContent: 'flex-end',
      opacity: active ? 1 : 0.56,
    })
    .children(
      h.view
        .style({
          width,
          height,
          borderRadius: m.spacing * 1.5,
          backgroundColor: active ? fill : t.surfaceRaised,
          borderWidth: m.hairline,
          borderColor: active ? t.fg : t.fgMuted,
          alignItems: 'center',
          justifyContent: 'center',
          gap: m.spacing,
        })
        .children(
          h.view.style({
            width: Math.round(width * 0.55),
            height: m.spacing * 0.6,
            borderRadius: m.radiusPill,
            backgroundColor: active ? t.bg : t.fgMuted,
            opacity: 0.5,
          }),
          h.view.style({
            width: Math.round(width * 0.55),
            height: m.spacing * 0.6,
            borderRadius: m.radiusPill,
            backgroundColor: active ? t.bg : t.fgMuted,
            opacity: 0.5,
          }),
        ),
    );
}

function renderPlyoBoxGlyph<M>(h: ThemedH<M>, ratio: number, active: boolean, fill: string) {
  const t = h.reads.theme;
  const width = Math.round(m.spacing * (5.8 + ratio * 1.8));
  const height = Math.round(m.spacing * (4 + ratio * 6.5));

  return h.view
    .style({
      height: m.spacing * 11.5,
      width: m.spacing * 9,
      alignItems: 'center',
      justifyContent: 'flex-end',
      opacity: active ? 1 : 0.56,
    })
    .children(
      h.view.style({
        width,
        height,
        borderRadius: m.spacing,
        backgroundColor: active ? fill : t.surfaceRaised,
        borderWidth: m.hairline,
        borderColor: active ? t.fg : t.fgMuted,
      }),
    );
}

function renderRackGlyph<M>(
  h: ThemedH<M>,
  kind: RackGlyphKind,
  ratio: number,
  active: boolean,
  tone: RackSlotTone | undefined,
) {
  const fill = resolveToneColor(h.reads.theme, tone);
  if (kind === 'kettlebell') {
    return renderKettlebellGlyph(h, ratio, active, fill);
  }
  if (kind === 'band') {
    return renderBandGlyph(h, ratio, active, fill);
  }
  if (kind === 'barbell') {
    return renderBarbellPlateGlyph(h, ratio, active, fill);
  }
  if (kind === 'med_ball') {
    return renderMedBallGlyph(h, ratio, active, fill);
  }
  if (kind === 'vest') {
    return renderVestGlyph(h, ratio, active, fill);
  }
  if (kind === 'plyo_box') {
    return renderPlyoBoxGlyph(h, ratio, active, fill);
  }
  return renderDumbbellGlyph(h, ratio, active, fill);
}

/** Tactile physical equipment silhouette button placed on a horizontal rack shelf. */
export function rackSlot<M>(
  h: ThemedH<M>,
  options: {
    readonly key: string;
    readonly kind: RackGlyphKind;
    readonly ratio: number;
    readonly label: string;
    readonly accessibleName: string;
    readonly active: boolean;
    readonly tone?: RackSlotTone | undefined;
    readonly onPress: M;
  },
) {
  const t = h.reads.theme;
  const clampedRatio = Math.max(0.1, Math.min(1, options.ratio));

  return Pressable(h, {
    onPress: options.onPress,
    props: { pressedStyle: { opacity: 0.72, transform: [{ scale: 0.92 }] } },
  })
    .key(options.key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.accessibleName)
    .prop('accessibilityState', { selected: options.active })
    .style({
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: m.spacing * 1.5,
      paddingHorizontal: m.spacing,
      paddingVertical: m.spacing,
    })
    .children(
      renderRackGlyph(h, options.kind, clampedRatio, options.active, options.tone),
      h.text
        .prop('numberOfLines', 1)
        .style({
          fontFamily: m.fontFamily,
          fontSize: m.textCaption - 1,
          lineHeight: m.captionLineHeight,
          fontWeight: options.active ? '600' : '400',
          color: options.active ? t.fg : t.fgMuted,
        })
        .children(options.label),
    );
}

/** Recessed inline segmented rail for choosing an equipment item's physical style. */
export function styleRail<M>(
  h: ThemedH<M>,
  options: {
    readonly items: ReadonlyArray<{
      readonly label: string;
      readonly active: boolean;
      readonly accessibleName?: string;
      readonly onPress: M;
    }>;
  },
) {
  const t = h.reads.theme;
  return h.scroll
    .prop('horizontal', true)
    .prop('showsHorizontalScrollIndicator', false)
    .style({
      backgroundColor: t.bg,
      borderRadius: m.radiusControl,
      borderWidth: m.hairline,
      borderColor: t.line,
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: m.spacing,
          padding: m.spacing,
        })
        .children(
          options.items.map((entry) =>
            Pressable(h, {
              onPress: entry.onPress,
              props: { pressedStyle: { opacity: 0.75 } },
            })
              .key(entry.label)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', entry.accessibleName ?? entry.label)
              .prop('accessibilityState', { selected: entry.active })
              .style({
                paddingHorizontal: m.spacing * 2,
                paddingVertical: m.spacing * 1.5,
                borderRadius: m.spacing * 1.5,
                ...(entry.active ? { backgroundColor: t.selected } : {}),
              })
              .children(
                h.text
                  .prop('numberOfLines', 1)
                  .style({
                    fontFamily: m.fontFamily,
                    fontSize: m.textCaption,
                    lineHeight: m.captionLineHeight,
                    fontWeight: entry.active ? '600' : '500',
                    color: entry.active ? t.fg : t.fgMuted,
                  })
                  .children(entry.label),
              ),
          ),
        ),
    );
}

/** Renders accessory/catalog tiles in balanced two-column rows without orphan stretching. */
export function tileGrid<M, T>(
  h: ThemedH<M>,
  items: ReadonlyArray<T>,
  renderItem: (item: T) => ReturnType<typeof accessoryTile<M>>,
) {
  const pairs: [T, T | undefined][] = [];
  for (let i = 0; i < items.length; i += 2) {
    const left = items[i];
    if (left !== undefined) {
      pairs.push([left, items[i + 1]]);
    }
  }
  return h.view.style({ gap: m.spacing * 2.5 }).children(
    pairs.map(([left, right], rowIndex) =>
      h.view
        .key(`grid-row-${rowIndex}`)
        .style({ flexDirection: 'row', gap: m.spacing * 2.5 })
        .children(
          renderItem(left),
          right === undefined ? h.view.style({ flex: 1 }) : renderItem(right),
        ),
    ),
  );
}

/** Tactile 2-column spatial tile for accessories, machines, and catalog items. */
export function accessoryTile<M>(
  h: ThemedH<M>,
  options: {
    readonly key: string;
    readonly title: string;
    readonly subtitle: string;
    readonly active: boolean;
    readonly onPress: M;
    readonly accessibleName: string;
    readonly onEdit?: M | undefined;
    readonly editAriaLabel?: string | undefined;
  },
) {
  const t = h.reads.theme;
  return h.view
    .key(options.key)
    .style({
      flex: 1,
      backgroundColor: options.active ? t.surface : t.bg,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      borderStyle: options.active ? 'solid' : 'dashed',
      overflow: 'hidden',
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          paddingLeft: m.spacing * 3.5,
          paddingRight: m.spacing * 2,
          paddingTop: m.spacing * 3,
          paddingBottom: m.spacing * 3,
          gap: m.spacing * 1.5,
        })
        .children(
          Pressable(h, {
            onPress: options.onPress,
            props: { pressedStyle: { opacity: 0.7 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', options.accessibleName)
            .style({ flex: 1, gap: m.spacing })
            .children(
              h.text
                .prop('numberOfLines', 1)
                .style({
                  fontFamily: m.fontFamily,
                  fontSize: m.textLabel,
                  lineHeight: m.labelLineHeight,
                  fontWeight: '600',
                  color: options.active ? t.fg : t.fgMuted,
                })
                .children(options.title),
              h.text
                .prop('numberOfLines', 1)
                .style({
                  fontFamily: m.fontFamily,
                  fontSize: m.textCaption,
                  lineHeight: m.captionLineHeight,
                  fontWeight: '500',
                  color: options.active ? t.accentText : t.fgMuted,
                })
                .children(options.subtitle),
            ),
          options.onEdit !== undefined &&
            iconButton(h, {
              variant: 'ghost',
              size: 'sm',
              ariaLabel: options.editAriaLabel ?? `Edit ${options.title}`,
              onPress: options.onEdit,
            }).children(
              icon(h, { icon: SlidersHorizontal, size: m.spacing * 4, color: t.fgMuted }),
            ),
        ),
    );
}
