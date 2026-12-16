import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockOnboardingIllustrationData from '@repo/design-system/ui/block-onboarding-illustration-data';
import type { BlockOnboardingIllustrationOptions } from '@repo/design-system/ui/block-onboarding-illustration-options';
import * as BlockOnboardingIllustrationState from '@repo/design-system/ui/block-onboarding-illustration-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const DEFAULT_PALETTE = { stroke: '#60a5fa', fill: 'rgba(96, 165, 250, 0.15)' } as const;

const Control = Native.component({
  ...BlockOnboardingIllustrationState.blockOnboardingIllustrationSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockOnboardingIllustrationState.blockOnboardingIllustrationState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { scene, copy, activeDot, stepText, nextLabel } =
      BlockOnboardingIllustrationState.blockOnboardingIllustrationView(model);

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const svgWidth = 280;
    const svgHeight = 154;

    return h.view
      .key('onboarding-illustration')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            position: 'relative',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingTop: 36,
            paddingBottom: 16,
            backgroundColor: theme.surfaceRaised,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ position: 'absolute', top: 8, right: 8 }).children(
              button(h, {
                variant: 'ghost',
                size: 'sm',
                disabled: model.step === BlockOnboardingIllustrationData.LAST_SCENE_INDEX,
                onPress: BlockOnboardingIllustrationState.BlockOnboardingIllustrationMessage.Skip(),
              })
                .prop('accessibilityLabel', 'Skip')
                .children(h.text.style(bodyText).children('Skip')),
            ),
            ChartSvg.chartSurface
              .style({ width: svgWidth, height: svgHeight })
              .prop('vbWidth', 200)
              .prop('vbHeight', 110)
              .prop('bbWidth', svgWidth)
              .prop('bbHeight', svgHeight)
              .children(
                scene.shapes.flatMap((s, i) => {
                  const d = BlockOnboardingIllustrationData.roundedRectPath(s);
                  const palette =
                    BlockOnboardingIllustrationData.SHAPE_PALETTE[i] ?? DEFAULT_PALETTE;
                  if (d === '') {
                    return [];
                  }
                  return [
                    ChartSvg.chartPath
                      .key(`shape-${i}`)
                      .prop('d', d)
                      .prop('stroke', nativeColor(palette.stroke))
                      .prop('strokeWidth', 2)
                      .prop('fill', nativeColor(palette.fill)),
                  ];
                }),
                scene.check > 0 &&
                  ChartSvg.chartPath
                    .key('check')
                    .prop('d', 'M88 46l8 8 16-17')
                    .prop('stroke', nativeColor(BlockOnboardingIllustrationData.CHECK_STROKE))
                    .prop('strokeWidth', 3)
                    .prop('strokeLinecap', 1)
                    .prop('strokeLinejoin', 1)
                    .prop('fill', 'none'),
              ),
          ),
        h.view.style({ padding: 20, gap: 20 }).children(
          h.view.style({ gap: 6, minHeight: 84 }).children(
            h.text.style(smallMuted).children(stepText),
            h.text
              .prop('accessibilityRole', 'header')
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 18,
                lineHeight: 24,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(copy.title),
            h.text.style(mutedText).children(copy.body),
          ),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                BlockOnboardingIllustrationData.SCENES.map((s, i) => {
                  const active = i === activeDot;
                  return Pressable(h, {
                    onPress: () =>
                      BlockOnboardingIllustrationState.BlockOnboardingIllustrationMessage.Went({
                        index: i,
                      }),
                  })
                    .key(`dot-${i}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', `Step ${i + 1}: ${s.title}`)
                    .style({
                      padding: 4,
                      alignItems: 'center',
                      justifyContent: 'center',
                    })
                    .children(
                      h.view.style({
                        height: 6,
                        width: active ? 16 : 6,
                        borderRadius: 3,
                        backgroundColor: active ? theme.accent : theme.lineStrong,
                      }),
                    );
                }),
              ),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                button(h, {
                  variant: 'outline',
                  size: 'sm',
                  disabled: model.step === 0 && !model.done,
                  onPress:
                    BlockOnboardingIllustrationState.BlockOnboardingIllustrationMessage.Back(),
                })
                  .key('back')
                  .prop('accessibilityLabel', 'Back')
                  .children(h.text.style(bodyText).children('Back')),
                button(h, {
                  variant: 'primary',
                  size: 'sm',
                  onPress:
                    BlockOnboardingIllustrationState.BlockOnboardingIllustrationMessage.Next(),
                })
                  .key('next')
                  .prop('accessibilityLabel', nextLabel)
                  .children(
                    h.text
                      .style({ ...chrome.button.text, ...chrome.primary.text })
                      .children(nextLabel),
                  ),
              ),
            ),
        ),
      );
  },
});

/**
 * Four-screen onboarding illustration tour: shapes transition across clinic
 * setup scenes with dot navigation, Back/Next, and Skip.
 */
export function blockOnboardingIllustration<M>(
  h: ThemedH<M>,
  options: BlockOnboardingIllustrationOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
