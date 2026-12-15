import { Animation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { ImageGenerationOptions } from '@repo/design-system/ui/image-generation-options';
import * as ImageGenerationState from '@repo/design-system/ui/image-generation-state';
import { imageGeneration as styles } from '@repo/design-system/ui/native/styles/image-generation';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const breatheFrames = [
  { at: 0, value: 0.45 },
  { at: 950, value: 0.9 },
  { at: 1900, value: 0.45 },
] as const;

const stageAction = {
  shimmer: { label: 'Render', message: ImageGenerationState.ImageGenerationMessage.Progressed() },
  progress: { label: 'Reveal', message: ImageGenerationState.ImageGenerationMessage.Revealed() },
  revealed: {
    label: 'Regenerate',
    message: ImageGenerationState.ImageGenerationMessage.Regenerated(),
  },
} as const;

const Control = Native.component({
  ...ImageGenerationState.imageGenerationSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...ImageGenerationState.imageGenerationState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = styles(theme);
    const { prompt, resolution, className } = h.props;
    const { stage, progress } = model;
    const revealed = stage === 'revealed';
    const still = theme.reducedMotion === true;
    const status = ImageGenerationState.stageLabel(stage, progress);
    const { label: actionLabel, message: actionMessage } = stageAction[stage];
    const glowBase = h.view
      .key('glow')
      .prop('accessibilityElementsHidden', true)
      .prop('importantForAccessibility', 'no-hide-descendants')
      .style(s.glowLayer.view);
    const glow = still
      ? glowBase
      : glowBase.pipe(
          Animation.style(
            { opacity: 0.9 },
            { config: { type: 'frames', frames: [...breatheFrames], iterations: -1 } },
            { opacity: 0.45 },
          ),
        );
    const root = h.view.style(s.root.view);
    return (className ? root.prop('className', className) : root).children(
      h.view
        .prop('accessible', true)
        .prop('accessibilityRole', 'image')
        .prop(
          'accessibilityLabel',
          revealed ? `Generated image: ${prompt}` : `Generating image: ${prompt}`,
        )
        .style({ ...s.canvas.view, ...(revealed && s.canvasRevealed.view) })
        .children(
          revealed
            ? h.view
                .key('reveal')
                .style(s.revealScene.view)
                .children(
                  h.view.style(s.revealSky.view),
                  h.view.style(s.revealSun.view),
                  h.view.style(s.revealLake.view),
                  h.view
                    .style(s.revealBadge.view)
                    .children(h.text.style(s.revealBadge.text).children('Generated')),
                )
            : glow,
          h.view
            .style(s.resolution.view)
            .children(h.text.style(s.resolution.text).children(resolution)),
          stage === 'progress' &&
            h.view
              .key('progress')
              .prop('accessible', true)
              .prop('accessibilityRole', 'progressbar')
              .prop('accessibilityLabel', 'Image generation progress')
              .prop('accessibilityValue', { min: 0, max: 100, now: progress })
              .style(s.progressTrack.view)
              .children(h.view.style({ ...s.progressFill.view, width: `${progress}%` })),
        ),
      h.view.style(s.meta.view).children(
        h.view.style(s.metaRow.view).children(
          h.text.prop('accessibilityLiveRegion', 'polite').style(s.label.text).children(status),
          Pressable(h, {
            onPress: actionMessage,
            props: { pressedStyle: { backgroundColor: theme.press } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', actionLabel)
            .style(s.action.view)
            .children(h.text.style(s.action.text).children(actionLabel)),
        ),
        h.text.style(s.prompt.text).children(`\u201C${prompt}\u201D`),
      ),
    );
  },
});

/**
 * Image generation preview with shimmer, progress, and reveal states, a
 * resolution badge, and accessible stage transitions.
 */
export function imageGeneration<M>(h: ThemedH<M>, options: ImageGenerationOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: ImageGenerationState.imageGenerationProps(options),
  });
}
