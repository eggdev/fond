import type { IxLikeBurstOptions } from '@repo/design-system/ui/ix-like-burst-options';
import * as IxLikeBurstState from '@repo/design-system/ui/ix-like-burst-state';
import { ixLikeBurst as ixLikeBurstStyles } from '@repo/design-system/ui/styles/ix-like-burst';
import { ixActionsWeb } from '@repo/design-system/ui/web/internal/ix-actions.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxLikeBurstControl = Html.component(IxLikeBurstState.ixLikeBurstSpec).make({
  init: ($) => IxLikeBurstState.ixLikeBurstInit($.props),
  update: {
    Pressed: ($) => {
      if ($.props.disabled) {
        return $.model;
      }
      const next = !$.model.liked;
      const count = $.model.count + (next ? 1 : -1);
      const token = $.model.timerSeq + 1;
      return $.evolve({
        liked: next,
        count,
        pending: true,
        burst: next ? $.model.burst + 1 : $.model.burst,
        timerSeq: token,
      })
        .emit(IxLikeBurstState.ixLikeBurstEvents.Toggled({ liked: next }))
        .run(IxLikeBurstState.settleLikeBurst.make({ ms: $.props.settle, token }));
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
      button: p.part('button', (button) =>
        button.on('click', () =>
          derived.disabled ? undefined : IxLikeBurstState.ixLikeBurstMessage.Pressed(),
        ),
      ),
    };
  },
});

export function ixLikeBurst<M>(h: Html.H<M>, options: IxLikeBurstOptions<M>) {
  IxLikeBurstState.registerLikeBurstCallbacks(options.key, {
    onCommit: options.onCommit,
    onError: options.onError,
    format: options.format ?? IxLikeBurstState.defaultFormatLikeCount,
  });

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
      const sparks =
        parts.burst > 0
          ? h.span
              .key(`burst-${parts.burst}`)
              .attr('aria-hidden', 'true')
              .class(stylex.props(ixActionsWeb.sparkOrigin).className)
              .children(
                IxLikeBurstState.LIKE_SPARKS.map((spark, index) =>
                  h.span
                    .key(`spark-${index}`)
                    .class(
                      stylex.props(ixLikeBurstStyles.sparkDot, ixActionsWeb.sparkParticle)
                        .className,
                    )
                    .style({
                      width: `${spark.size}px`,
                      height: `${spark.size}px`,
                      marginLeft: `${-spark.size / 2}px`,
                      marginTop: `${-spark.size / 2}px`,
                      animationDelay: `${spark.delayMs}ms`,
                      '--spark-x': `${spark.x}px`,
                      '--spark-y': `${spark.y}px`,
                    }),
                ),
              )
          : null;

      return h.span
        .class(stylex.props(ixLikeBurstStyles.root).className, options.className)
        .children(
          parts
            .button(
              h.button
                .attrs({
                  type: 'button',
                  disabled: parts.disabled ? '' : undefined,
                  'aria-pressed': `${parts.liked}`,
                  'aria-busy': `${parts.pending}`,
                  'data-liked': parts.liked ? 'true' : 'false',
                  'data-burst': String(parts.burst),
                })
                .class(
                  stylex.props(
                    ixLikeBurstStyles.button,
                    ixActionsWeb.interactive,
                    parts.liked && ixLikeBurstStyles.buttonLiked,
                    parts.disabled && ixLikeBurstStyles.buttonDisabled,
                    parts.disabled && ixActionsWeb.disabled,
                  ).className,
                ),
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(ixLikeBurstStyles.heartBox).className)
                .children(
                  h.svg
                    .key('outline')
                    .attrs({
                      viewBox: '0 0 24 24',
                      fill: 'none',
                      stroke: 'currentColor',
                      'stroke-width': '1.7',
                      'stroke-linejoin': 'round',
                    })
                    .class(
                      stylex.props(
                        ixActionsWeb.heartLayer,
                        ixActionsWeb.heartOutline,
                        parts.liked ? ixActionsWeb.faceHidden : ixActionsWeb.faceVisible,
                      ).className,
                    )
                    .children(h.path.attr('d', IxLikeBurstState.LIKE_HEART_PATH)),
                  h.svg
                    .key('fill')
                    .attrs({
                      viewBox: '0 0 24 24',
                      fill: 'currentColor',
                    })
                    .class(
                      stylex.props(
                        ixActionsWeb.heartLayer,
                        ixActionsWeb.heartFill,
                        parts.liked ? ixActionsWeb.faceVisible : ixActionsWeb.faceHidden,
                        parts.liked && parts.burst > 0 && ixActionsWeb.heartPop,
                      ).className,
                    )
                    .children(h.path.attr('d', IxLikeBurstState.LIKE_HEART_PATH)),
                  sparks,
                ),
              h.span
                .class(stylex.props(ixLikeBurstStyles.label).className)
                .children(parts.activeText),
              h.span.class(stylex.props(ixActionsWeb.srOnly).className).children(' '),
              h.span
                .class(
                  stylex.props(
                    ixLikeBurstStyles.count,
                    ixActionsWeb.tabular,
                    parts.liked && ixLikeBurstStyles.countLiked,
                  ).className,
                )
                .children(parts.formattedCount),
            ),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixActionsWeb.srOnly).className)
            .children(parts.settledText),
        );
    },
  });
}
