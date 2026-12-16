import type { ImageGenerationOptions } from '@repo/design-system/ui/image-generation-options';
import * as ImageGenerationState from '@repo/design-system/ui/image-generation-state';
import { imageGeneration as styles } from '@repo/design-system/ui/styles/image-generation';
import { imageGenerationWeb as web } from '@repo/design-system/ui/web/internal/image-generation.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className ?? '';

const stageAction = {
  shimmer: { label: 'Render', message: ImageGenerationState.ImageGenerationMessage.Progressed() },
  progress: { label: 'Reveal', message: ImageGenerationState.ImageGenerationMessage.Revealed() },
  revealed: {
    label: 'Regenerate',
    message: ImageGenerationState.ImageGenerationMessage.Regenerated(),
  },
} as const;

const Control = Html.component(ImageGenerationState.imageGenerationSpec).make({
  ...ImageGenerationState.imageGenerationState,
  view: (h, model) => {
    const { prompt, resolution, className } = h.props;
    const { stage, progress } = model;
    const revealed = stage === 'revealed';
    const status = ImageGenerationState.stageLabel(stage, progress);
    const { label: actionLabel, message: actionMessage } = stageAction[stage];
    return h.div.class(css(styles.root), className).children(
      h.div
        .attrs({
          role: 'img',
          'aria-label': revealed ? `Generated image: ${prompt}` : `Generating image: ${prompt}`,
        })
        .class(css(styles.canvas, revealed && styles.canvasRevealed))
        .children(
          revealed
            ? h.div
                .key('reveal')
                .class(css(styles.revealScene, web.revealScene))
                .children(
                  h.span.attr('aria-hidden', 'true').class(css(styles.revealSky)),
                  h.span.attr('aria-hidden', 'true').class(css(styles.revealSun)),
                  h.span.attr('aria-hidden', 'true').class(css(styles.revealLake)),
                  h.span.class(css(styles.revealBadge)).children('Generated'),
                )
            : h.span.key('dots').attr('aria-hidden', 'true').class(css(styles.dotLayer, web.dots)),
          !revealed &&
            h.span.key('glow').attr('aria-hidden', 'true').class(css(styles.glowLayer, web.glow)),
          h.span.class(css(styles.resolution, web.resolution)).children(resolution),
          stage === 'progress' &&
            h.div
              .key('progress')
              .attrs({
                role: 'progressbar',
                'aria-label': 'Image generation progress',
                'aria-valuemin': '0',
                'aria-valuemax': '100',
                'aria-valuenow': String(progress),
              })
              .class(css(styles.progressTrack))
              .children(
                h.div
                  .class(css(styles.progressFill, web.progressFill))
                  .style({ width: `${progress}%` }),
              ),
        ),
      h.div.class(css(styles.meta)).children(
        h.div.class(css(styles.metaRow)).children(
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(css(styles.label, !revealed && web.shimmerLabel))
            .children(status),
          h.button
            .attr('type', 'button')
            .class(css(styles.action, web.action))
            .on('click', actionMessage)
            .children(actionLabel),
        ),
        h.span.class(css(styles.prompt)).children(`\u201C${prompt}\u201D`),
      ),
    );
  },
});

/**
 * Image generation preview with shimmer, progress, and reveal states, a
 * resolution badge, and keyboard-accessible stage transitions.
 */
export function imageGeneration<M>(h: Html.H<M>, options: ImageGenerationOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: ImageGenerationState.imageGenerationProps(options),
  });
}
