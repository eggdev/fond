import { Pressable } from '@effect/ui-native/kit';
import type {
  OnboardingLabelMode,
  OnboardingProgressStyle,
  OnboardingStepperStep,
} from '@repo/design-system/ui/ix-onboarding-options';
import * as IxOnboardingOptions from '@repo/design-system/ui/ix-onboarding-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as OnboardingLabels from '@repo/design-system/ui/native/internal/onboarding-labels';
import { onboardingMarkers } from '@repo/design-system/ui/native/styles/onboarding-markers.stylex';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';

export type OnboardingMarkerState = { readonly index: number; readonly furthest: number };
export type OnboardingMarkerOptions = {
  readonly steps: ReadonlyArray<OnboardingStepperStep>;
  readonly style: OnboardingProgressStyle;
  readonly labelMode?: OnboardingLabelMode;
  readonly progressLabel?: string;
  /** Draws "Step N of M" over the shape. A bare indicator leaves it out. */
  readonly caption?: boolean;
};
type MarkerView<M> = ReturnType<ThemedH<M>['view']['style']>;
export type OnboardingMarkerHandlers<M = unknown> = {
  readonly decorate?: (node: MarkerView<M>, index: number) => MarkerView<M>;
  readonly onSelect?: (index: number) => M | undefined;
};
const stateAt = (i: number, current: number) => {
  if (i === current) {
    return 'current';
  }
  return i < current ? 'completed' : 'upcoming';
};
const stateColor = (state: string, completed: string, current: string, upcoming: string) => {
  if (state === 'completed') {
    return completed;
  }
  if (state === 'current') {
    return current;
  }
  return upcoming;
};

const markerProgress = (index: number, count: number) => (count > 1 ? index / (count - 1) : 1);
const linePath = (list: ReadonlyArray<{ readonly x: number; readonly y: number }>) =>
  list.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');

/** Native renderer for the nine onboarding progress layouts. */
export function renderOnboardingMarkers<M>(
  h: ThemedH<M>,
  state: OnboardingMarkerState,
  options: OnboardingMarkerOptions,
  handlers: OnboardingMarkerHandlers<M> = {},
) {
  const { steps } = options;
  if (!steps.length) {
    return null;
  }
  const t = h.reads.theme;
  const n = NativeTokens.nativeMetrics;
  const styles = onboardingMarkers(t);
  const index = Math.max(0, Math.min(steps.length - 1, state.index));
  const mode = IxOnboardingOptions.resolveOnboardingLabelMode(
    options.style,
    options.labelMode ?? 'current',
  );
  const text = (value: string, style: globalThis.Record<string, unknown> = {}) =>
    OnboardingLabels.nativeText(h, value, style);
  const labels = (vertical = false) =>
    OnboardingLabels.renderOnboardingLabels(h, { steps, index, mode, vertical });
  const stepPress = (i: number, child: MarkerView<M>) => {
    if (!handlers.decorate && !handlers.onSelect) {
      return child;
    }
    const target = handlers.decorate
      ? handlers.decorate(child, i)
      : Pressable(h, {
          onPress: () => handlers.onSelect?.(i),
          props: { disabled: i > state.furthest },
        }).children(child);
    return target
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop(
        'accessibilityLabel',
        `${steps[i]?.label ?? `Step ${i + 1}`}, ${stateAt(i, index)} step`,
      )
      .prop('accessibilityState', { selected: i === index, disabled: i > state.furthest });
  };
  const circle = (i: number, diameter: number, current = false) =>
    h.view
      .style({
        width: diameter,
        height: diameter,
        borderRadius: diameter / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: i <= index ? t.accent : t.line,
        borderWidth: current ? 2 : 0,
        borderColor: t.surface,
      })
      .children(
        text(String(i + 1), { color: i <= index ? t.onAccent : t.fgMuted, fontWeight: '600' }),
      );
  const progress = markerProgress(index, steps.length);
  const shape = Match.value(options.style).pipe(
    Match.when('dots', () =>
      h.view.style(styles.dots.view).children(
        steps.map((step, i) =>
          stepPress(
            i,
            h.view.key(step.id).style({
              width: i === index ? 24 : 8,
              ...styles.dot.view,
              backgroundColor: i <= index ? t.accent : t.line,
            }),
          ),
        ),
      ),
    ),
    Match.when('segments', () =>
      h.view.style({ ...styles.segments.view }).children(
        steps.map((step, i) =>
          stepPress(
            i,
            h.view
              .key(step.id)
              .style({ ...styles.segment.view })
              .children(
                h.view.style({
                  width: i <= index ? '100%' : 0,
                  ...styles.segmentFill.view,
                  opacity: i < index ? 0.65 : 1,
                }),
              ),
          ),
        ),
      ),
    ),
    Match.when('numbers', () =>
      h.view.style({ height: 48, flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
        steps.map((step, i) =>
          h.view
            .key(step.id)
            .style({ flex: 1, alignItems: 'center' })
            .children(stepPress(i, circle(i, 32, i === index))),
        ),
      ),
    ),
    Match.when('rail', () =>
      h.view
        .style({
          height: 48,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 8,
        })
        .children(
          h.view
            .style({
              position: 'absolute',
              left: 8,
              right: 8,
              height: 4,
              backgroundColor: t.line,
              borderRadius: 4,
            })
            .children(
              h.view.style({
                width: `${progress * 100}%`,
                height: '100%',
                backgroundColor: t.accent,
                borderRadius: 4,
              }),
            ),
          steps.map((step, i) =>
            h.view.key(step.id).children(
              stepPress(
                i,
                h.view.style({
                  width: i === index ? 16 : 12,
                  height: i === index ? 16 : 12,
                  borderRadius: 12,
                  backgroundColor: i <= index ? t.accent : t.line,
                  borderWidth: 2,
                  borderColor: t.surface,
                }),
              ),
            ),
          ),
        ),
    ),
    Match.when('fraction', () =>
      h.view.style({ gap: 12, paddingVertical: 8 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
          })
          .children(
            text(String(index + 1).padStart(2, '0'), {
              fontSize: 24,
              fontWeight: '600',
              color: t.fg,
            }),
            text(`of ${String(steps.length).padStart(2, '0')}`),
          ),
        h.view.style({ height: 6, backgroundColor: t.line, borderRadius: 6 }).children(
          h.view.style({
            width: `${((index + 1) / steps.length) * 100}%`,
            height: '100%',
            backgroundColor: t.accent,
            borderRadius: 6,
          }),
        ),
        labels(),
      ),
    ),
    Match.when('circle', () => {
      const circumference = 2 * Math.PI * 23;
      const dash = circumference * (1 - (index + 1) / steps.length);
      const svg = ChartSvg.chartSurface
        .style({ width: 56, height: 56 })
        .prop('vbWidth', 56)
        .prop('vbHeight', 56)
        .prop('bbWidth', 56)
        .prop('bbHeight', 56)
        .children(
          ChartSvg.chartPath
            .prop('d', `M 28 5 A 23 23 0 1 1 27.99 5`)
            .prop('fill', 'none')
            .prop('stroke', t.line)
            .prop('strokeWidth', 5),
          ChartSvg.chartPath
            .prop('d', `M 28 5 A 23 23 0 1 1 27.99 5`)
            .prop('fill', 'none')
            .prop('stroke', t.accent)
            .prop('strokeWidth', 5)
            .prop('strokeDasharray', `${circumference} ${circumference}`)
            .prop('strokeDashoffset', dash),
        );
      return h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
        h.view
          .style({ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' })
          .children(
            svg,
            h.view
              .style({
                position: 'absolute',
                inset: 0,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(text(`${index + 1}/${steps.length}`, { color: t.fg, fontWeight: '600' })),
          ),
        mode !== 'none' &&
          text(steps[index]?.label ?? '', { color: t.fg, fontSize: 14, fontWeight: '600' }),
      );
    }),
    Match.when('underline', () =>
      h.view
        .style({
          minHeight: 40,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 8,
        })
        .children(
          steps.map((step, i) =>
            stepPress(
              i,
              h.view
                .key(step.id)
                .style({
                  minWidth: 24,
                  paddingBottom: 8,
                  alignItems: 'center',
                  borderBottomWidth: i === index ? 2 : 0,
                  borderBottomColor: t.accent,
                })
                .children(
                  text(
                    mode === 'all' || (mode === 'current' && i === index)
                      ? step.label
                      : String(i + 1),
                    { color: i === index ? t.accentText : t.fgMuted },
                  ),
                ),
            ),
          ),
        ),
    ),
    Match.when('vertical', () =>
      h.view.style({ position: 'relative' }).children(
        h.view.style({
          position: 'absolute',
          left: 4,
          top: 8,
          bottom: 8,
          width: n.hairline,
          backgroundColor: t.line,
        }),
        h.view.style({
          position: 'absolute',
          left: 4,
          top: 8,
          width: n.hairline,
          height: `${progress * 100}%`,
          backgroundColor: t.accent,
        }),
        h.view.style({ gap: 8, paddingVertical: 4 }).children(
          steps.map((step, i) =>
            h.view
              .key(step.id)
              .style({ minHeight: 20, flexDirection: 'row', alignItems: 'center', gap: 12 })
              .children(
                h.view.style({
                  width: i === index ? 12 : 8,
                  height: i === index ? 12 : 8,
                  borderRadius: 8,
                  backgroundColor: stateColor(stateAt(i, index), t.accent, t.surface, t.line),
                  borderWidth: i === index ? 2 : 0,
                  borderColor: t.accent,
                }),
                text(step.label, { color: i === index ? t.fg : t.fgMuted }),
              ),
          ),
        ),
      ),
    ),
    Match.when('path', () => {
      const heights = [62, 24, 58, 18, 52];
      const pts = steps.map((_, i) => ({
        x: steps.length > 1 ? 6 + (i * 88) / (steps.length - 1) : 50,
        y: heights[i] ?? 50,
      }));
      const d = linePath(pts);
      const progressD = linePath(pts.slice(0, index + 1));
      return h.view.style({ height: 80, position: 'relative' }).children(
        ChartSvg.chartSurface
          .style({ position: 'absolute', inset: 0, width: '100%', height: '100%' })
          .prop('vbWidth', 100)
          .prop('vbHeight', 80)
          .prop('bbWidth', '100%')
          .prop('bbHeight', '100%')
          .children(
            ChartSvg.chartPath
              .prop('d', d)
              .prop('fill', 'none')
              .prop('stroke', t.line)
              .prop('strokeWidth', 2),
            ChartSvg.chartPath
              .prop('d', progressD)
              .prop('fill', 'none')
              .prop('stroke', t.accent)
              .prop('strokeWidth', 3),
          ),
        steps.map((step, i) =>
          h.view
            .key(step.id)
            .style({
              position: 'absolute',
              left: `${(pts[i] ?? { x: 50, y: 50 }).x}%`,
              top: `${((pts[i] ?? { x: 50, y: 50 }).y / 80) * 100}%`,
              transform: [{ translateX: -18 }, { translateY: -18 }],
            })
            .children(stepPress(i, circle(i, 36, i === index))),
        ),
      );
    }),
    Match.exhaustive,
  );
  return h.view
    .prop('accessible', !handlers.onSelect && !handlers.decorate)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', options.progressLabel ?? `Step ${index + 1} of ${steps.length}`)
    .prop('accessibilityValue', { min: 1, max: steps.length, now: index + 1 })
    .children(
      OnboardingLabels.renderOnboardingCaption(
        h,
        options.caption,
        `Step ${index + 1} of ${steps.length}`,
      ),
      shape,
      !(options.style === 'circle' || options.style === 'vertical') && labels(),
    );
}
