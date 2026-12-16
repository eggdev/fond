import type {
  IxActivityPhase,
  IxLiveActivityOptions,
} from '@repo/design-system/ui/ix-live-activity-options';
import * as IxLiveActivityState from '@repo/design-system/ui/ix-live-activity-state';
import { ixLiveActivity as ixLiveActivityStyles } from '@repo/design-system/ui/styles/ix-live-activity';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixLiveWeb } from '@repo/design-system/ui/web/internal/ix-live.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const escapeRegion = Mount.makeStream(
  'IxLiveActivityEscape',
  { args: { active: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof IxLiveActivityState.ixLiveActivityMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          let isActive = args.active;
          const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || !isActive) {
              return;
            }
            event.preventDefault();
            Queue.offerUnsafe(queue, IxLiveActivityState.ixLiveActivityMessage.Escaped());
          };
          node.addEventListener('keydown', onKeyDown);
          yield* Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                isActive = next.active;
              }),
            ),
          );
          return () => node.removeEventListener('keydown', onKeyDown);
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

const IxLiveActivityControl = Html.component(IxLiveActivityState.ixLiveActivitySpec).make({
  init: ($) => ({ internalExpanded: $.props.defaultExpanded }),
  update: {
    Toggled: ($) => {
      const next = !IxLiveActivityState.currentIxLiveActivityExpanded($.props, $.model);
      return ($.props.expanded === undefined ? $.evolve({ internalExpanded: next }) : $).emit(
        IxLiveActivityState.ixLiveActivityEvents.ExpandedChanged({ expanded: next }),
      );
    },
    Collapsed: ($) =>
      ($.props.expanded === undefined ? $.evolve({ internalExpanded: false }) : $).emit(
        IxLiveActivityState.ixLiveActivityEvents.ExpandedChanged({ expanded: false }),
      ),
    Escaped: ($) => {
      const phase = $.props.activity?.phase ?? 'running';
      if (phase === 'running') {
        return ($.props.expanded === undefined ? $.evolve({ internalExpanded: false }) : $).emit(
          IxLiveActivityState.ixLiveActivityEvents.ExpandedChanged({ expanded: false }),
        );
      }
      return $.props.dismissible ? $.emit(IxLiveActivityState.ixLiveActivityEvents.Dismissed()) : $;
    },
    ClickedAction: ($) => $.emit(IxLiveActivityState.ixLiveActivityEvents.ActionClicked()),
    ClickedDismiss: ($) => $.emit(IxLiveActivityState.ixLiveActivityEvents.Dismissed()),
  },
  parts: (p, model) => {
    const expanded = IxLiveActivityState.currentIxLiveActivityExpanded(p.props, model);
    return {
      expanded,
      region: p.part((el) => el.onMount(escapeRegion({ active: p.props.activity !== null }))),
      toggle: p.part('button', (button) =>
        button.on('click', IxLiveActivityState.ixLiveActivityMessage.Toggled()),
      ),
      action: p.part('button', (button) =>
        button.on('click', IxLiveActivityState.ixLiveActivityMessage.ClickedAction()),
      ),
      dismiss: p.part('button', (button) =>
        button.on('click', IxLiveActivityState.ixLiveActivityMessage.ClickedDismiss()),
      ),
    };
  },
});

function phaseGlyph<M>(h: Html.H<M>, phase: IxActivityPhase) {
  const tones = {
    running: ixLiveActivityStyles.glyphRunning,
    success: ixLiveActivityStyles.glyphSuccess,
    error: ixLiveActivityStyles.glyphError,
  } as const;
  const icons = {
    running: IxLiveActivityState.ixActivitySpinnerIcon,
    success: IxLiveActivityState.ixActivityCheckIcon,
    error: IxLiveActivityState.ixActivityAlertIcon,
  } as const;
  return h.span
    .attr('aria-hidden', 'true')
    .class(
      stylex.props(
        ixLiveActivityStyles.glyphBox,
        tones[phase],
        phase === 'running' && ixLiveWeb.spinner,
      ).className,
    )
    .children(icon(h, { icon: icons[phase], size: 13, strokeWidth: 2 }));
}

export function ixLiveActivity<M>(h: Html.H<M>, options: IxLiveActivityOptions<M>) {
  const width = options.width ?? 300;
  const dismissLabel = options.dismissLabel ?? 'Dismiss activity';
  const label = options.label ?? 'Activity';
  const dismissible = options.onDismiss !== undefined;

  return IxLiveActivityControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      activity: options.activity,
      ...(options.expanded === undefined ? {} : { expanded: options.expanded }),
      defaultExpanded: options.defaultExpanded ?? false,
      dismissible,
    },
    onEmit: {
      ExpandedChanged: ({ expanded }) => options.onExpandedChange?.(expanded),
      Dismissed: () => options.onDismiss?.(),
      ActionClicked: () => options.onAction?.(),
    },
    view: (parts) => {
      const { activity } = options;
      const expanded = activity !== null && parts.expanded;
      const percent = IxLiveActivityState.activityPercent(activity);
      const spoken = IxLiveActivityState.describeActivityPhase(activity);
      let dataState: 'idle' | 'expanded' | 'compact' = 'idle';
      if (activity !== null) {
        dataState = expanded ? 'expanded' : 'compact';
      }

      return parts
        .region(
          h.div
            .attrs({
              role: 'region',
              'aria-label': label,
              'data-state': dataState,
            })
            .class(stylex.props(ixLiveActivityStyles.region).className, options.className),
        )
        .children(
          activity !== null &&
            h.div
              .class(stylex.props(ixLiveActivityStyles.card, ixLiveWeb.cardShadow).className)
              .style(expanded ? { width: `${width}px` } : {})
              .children(
                expanded
                  ? h.div.class(stylex.props(ixLiveActivityStyles.expandedBody).className).children(
                      h.div
                        .class(stylex.props(ixLiveActivityStyles.expandedHeader).className)
                        .children(
                          parts
                            .toggle(
                              h.button
                                .attrs({
                                  type: 'button',
                                  'aria-expanded': 'true',
                                  'aria-label': `Collapse ${activity.title}`,
                                })
                                .class(
                                  stylex.props(
                                    ixLiveActivityStyles.headerToggle,
                                    ixLiveWeb.interactive,
                                    ixLiveWeb.focusRing,
                                  ).className,
                                ),
                            )
                            .children(
                              phaseGlyph(h, activity.phase),
                              h.span
                                .class(
                                  stylex.props(ixLiveActivityStyles.title, ixLiveWeb.truncate)
                                    .className,
                                )
                                .children(activity.title),
                              h.span
                                .attr('aria-hidden', 'true')
                                .class(
                                  stylex.props(ixLiveActivityStyles.caret, ixLiveWeb.caretExpanded)
                                    .className,
                                )
                                .children(
                                  icon(h, {
                                    icon: IxLiveActivityState.ixActivityChevronIcon,
                                    size: 12,
                                    strokeWidth: 2,
                                  }),
                                ),
                            ),
                          activity.action &&
                            parts
                              .action(
                                h.button
                                  .attrs({ type: 'button' })
                                  .class(
                                    stylex.props(
                                      ixLiveActivityStyles.actionButton,
                                      ixLiveWeb.interactive,
                                      ixLiveWeb.actionHover,
                                    ).className,
                                  ),
                              )
                              .children(activity.action.label),
                          dismissible &&
                            activity.phase !== 'running' &&
                            parts
                              .dismiss(
                                h.button
                                  .attrs({ type: 'button', 'aria-label': dismissLabel })
                                  .class(
                                    stylex.props(
                                      ixLiveActivityStyles.dismissButton,
                                      ixLiveWeb.interactive,
                                      ixLiveWeb.dismissHover,
                                    ).className,
                                  ),
                              )
                              .children(
                                icon(h, {
                                  icon: IxLiveActivityState.ixActivityCloseIcon,
                                  size: 11,
                                  strokeWidth: 2,
                                }),
                              ),
                        ),
                      activity.detail &&
                        h.p
                          .class(
                            stylex.props(ixLiveActivityStyles.detail, ixLiveWeb.truncate).className,
                          )
                          .children(activity.detail),
                      percent !== null &&
                        activity.phase !== 'error' &&
                        h.div
                          .class(stylex.props(ixLiveActivityStyles.progressRow).className)
                          .children(
                            h.div
                              .attrs({
                                role: 'progressbar',
                                'aria-valuenow': String(percent),
                                'aria-valuemin': '0',
                                'aria-valuemax': '100',
                              })
                              .class(stylex.props(ixLiveActivityStyles.progressTrack).className)
                              .children(
                                h.span
                                  .attr('aria-hidden', 'true')
                                  .class(
                                    stylex.props(
                                      ixLiveActivityStyles.progressFill,
                                      ixLiveWeb.progressFillMotion,
                                    ).className,
                                  )
                                  .style({ width: `${percent}%` }),
                              ),
                            h.span
                              .class(
                                stylex.props(ixLiveActivityStyles.progressValue, ixLiveWeb.tabular)
                                  .className,
                              )
                              .children(`${percent}%`),
                          ),
                    )
                  : parts
                      .toggle(
                        h.button
                          .attrs({
                            type: 'button',
                            'aria-expanded': 'false',
                            'aria-label': `Expand ${activity.title}`,
                          })
                          .class(
                            stylex.props(
                              ixLiveActivityStyles.compactButton,
                              ixLiveWeb.interactive,
                              ixLiveWeb.hoverSurface,
                              ixLiveWeb.focusRing,
                            ).className,
                          ),
                      )
                      .children(
                        phaseGlyph(h, activity.phase),
                        percent !== null && activity.phase === 'running'
                          ? h.span
                              .class(
                                stylex.props(ixLiveActivityStyles.compactPercent, ixLiveWeb.tabular)
                                  .className,
                              )
                              .children(IxLiveActivityState.activityCompactLabel(activity))
                          : h.span
                              .class(
                                stylex.props(ixLiveActivityStyles.compactTitle, ixLiveWeb.truncate)
                                  .className,
                              )
                              .children(IxLiveActivityState.activityCompactLabel(activity)),
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(stylex.props(ixLiveActivityStyles.caret).className)
                          .children(
                            icon(h, {
                              icon: IxLiveActivityState.ixActivityChevronIcon,
                              size: 12,
                              strokeWidth: 2,
                            }),
                          ),
                      ),
              ),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixLiveWeb.srOnly).className)
            .children(spoken),
        );
    },
  });
}
