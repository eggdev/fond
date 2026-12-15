import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxLikeBurstOptions } from '@repo/design-system/ui/ix-like-burst-options';
import * as IxLikeBurstState from '@repo/design-system/ui/ix-like-burst-state';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { ixLikeBurst as ixLikeBurstStyles } from '@repo/design-system/ui/native/styles/ix-like-burst';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxLikeBurstControl = Native.component({
  ...IxLikeBurstState.ixLikeBurstSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => IxLikeBurstState.ixLikeBurstInit($.props),
  update: {
    Pressed: ($) => {
      if ($.props.disabled) {
        return $.model;
      }
      const next = !$.model.liked;
      const count = $.model.count + (next ? 1 : -1);
      const token = $.model.timerSeq + 1;
      const step = $.evolve({
        liked: next,
        count,
        pending: true,
        burst: next ? $.model.burst + 1 : $.model.burst,
        timerSeq: token,
      })
        .emit(IxLikeBurstState.ixLikeBurstEvents.Toggled({ liked: next }))
        .run(IxLikeBurstState.settleLikeBurst.make({ ms: $.props.settle, token }));
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    Settled: ($, { token }) => {
      if (token !== $.model.timerSeq) {
        return $.model;
      }
      const m = $.model;
      const seq = m.seq + 1;
      if (m.liked === m.truthLiked) {
        return $.evolve({
          seq,
          commit: null,
          liked: m.truthLiked,
          count: m.truthCount,
          pending: false,
        });
      }
      const target = { liked: m.liked, count: m.count };
      if (!IxLikeBurstState.getLikeBurstCallbacks($.props.callbackKey)?.onCommit) {
        return $.evolve({
          seq,
          commit: null,
          truthLiked: target.liked,
          truthCount: target.count,
          settledLiked: target.liked,
          settledCount: target.count,
          pending: false,
        });
      }
      return $.evolve({
        seq,
        pending: true,
        commit: { seq, ...target },
      }).run(
        IxLikeBurstState.commitLikeBurst.make({
          callbackKey: $.props.callbackKey,
          seq,
          liked: target.liked,
        }),
      );
    },
    Committed: ($, { seq }) => {
      const m = $.model;
      if (seq !== m.seq || m.commit === null) {
        return $.model;
      }
      return $.evolve({
        commit: null,
        truthLiked: m.commit.liked,
        truthCount: m.commit.count,
        settledLiked: m.commit.liked,
        settledCount: m.commit.count,
        pending: false,
      });
    },
    Failed: ($, { seq }) => {
      const m = $.model;
      if (seq !== m.seq) {
        return $.model;
      }
      return $.evolve({
        commit: null,
        liked: m.truthLiked,
        count: m.truthCount,
        pending: false,
      });
    },
  },
  parts: (p, model) => {
    const derived = IxLikeBurstState.deriveIxLikeBurst(p.props, model);
    return {
      ...derived,
      button: p.part('view', (view) =>
        derived.disabled
          ? view
          : Pressable(
              { view },
              {
                onPress: IxLikeBurstState.ixLikeBurstMessage.Pressed(),
                props: { pressedStyle: { opacity: 0.92 } },
              },
            ),
      ),
    };
  },
});

export function ixLikeBurst<M>(h: ThemedH<M>, options: IxLikeBurstOptions<M>) {
  IxLikeBurstState.registerLikeBurstCallbacks(options.key, {
    onCommit: options.onCommit,
    onError: options.onError,
    format: options.format ?? IxLikeBurstState.defaultFormatLikeCount,
  });

  const styles = ixLikeBurstStyles(h.reads.theme);
  const label = options.label ?? 'Like';
  const activeLabel = options.activeLabel ?? 'Liked';

  return IxLikeBurstControl(h, {
    key: options.key,
    props: {
      callbackKey: options.key,
      initialLiked: options.initialLiked ?? false,
      initialCount: options.initialCount ?? 0,
      settle: options.settle ?? 400,
      label,
      activeLabel,
      disabled: options.disabled ?? false,
    },
    onEmit: {
      Toggled: ({ liked }) => options.onToggle?.(liked),
    },
    view: (parts) => {
      const heartColor = parts.liked ? h.reads.theme.accentText : h.reads.theme.fgMuted;
      return h.view.style(styles.root.view).children(
        parts
          .button(h.view)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', {
            selected: parts.liked,
            busy: parts.pending,
            disabled: parts.disabled,
          })
          .style({
            ...styles.button.view,
            ...(parts.liked && styles.buttonLiked.view),
            ...(parts.disabled && styles.buttonDisabled.view),
          })
          .children(
            h.view.style(styles.heartBox.view).children(
              ChartSvg.chartSurface
                .prop('vbWidth', 24)
                .prop('vbHeight', 24)
                .prop('bbWidth', 18)
                .prop('bbHeight', 18)
                .style({ width: 18, height: 18 })
                .children(
                  ChartSvg.chartPath
                    .prop('d', IxLikeBurstState.LIKE_HEART_PATH)
                    .prop('fill', parts.liked ? heartColor : 'none')
                    .prop('stroke', heartColor)
                    .prop('strokeWidth', 1.7),
                ),
              parts.liked &&
                parts.burst > 0 &&
                h.view
                  .key(`burst-${parts.burst}`)
                  .prop('pointerEvents', 'none')
                  .style({
                    position: 'absolute',
                    top: 9,
                    left: 9,
                    width: 0,
                    height: 0,
                  })
                  .children(
                    IxLikeBurstState.LIKE_SPARKS.slice(0, 4).map((spark, index) =>
                      h.view.key(`spark-${index}`).style({
                        ...styles.sparkDot.view,
                        width: spark.size,
                        height: spark.size,
                        left: Math.round(spark.x * 0.45),
                        top: Math.round(spark.y * 0.45),
                        opacity: 0.65,
                      }),
                    ),
                  ),
            ),
            h.text.style(styles.label.text).children(parts.activeText),
            h.text
              .style({
                ...styles.count.text,
                ...(parts.liked && styles.countLiked.text),
              })
              .children(parts.formattedCount),
          ),
      );
    },
  });
}
