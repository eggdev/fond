import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  IxActivityPhase,
  IxLiveActivityOptions,
} from '@repo/design-system/ui/ix-live-activity-options';
import * as IxLiveActivityState from '@repo/design-system/ui/ix-live-activity-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixLiveActivity as ixLiveActivityStyles } from '@repo/design-system/ui/native/styles/ix-live-activity';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxLiveActivityControl = Native.component({
  ...IxLiveActivityState.ixLiveActivitySpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({ internalExpanded: $.props.defaultExpanded }),
  update: {
    Toggled: ($) => {
      const next = !IxLiveActivityState.currentIxLiveActivityExpanded($.props, $.model);
      const step = ($.props.expanded === undefined ? $.evolve({ internalExpanded: next }) : $).emit(
        IxLiveActivityState.ixLiveActivityEvents.ExpandedChanged({ expanded: next }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    Collapsed: ($) => {
      const step = (
        $.props.expanded === undefined ? $.evolve({ internalExpanded: false }) : $
      ).emit(IxLiveActivityState.ixLiveActivityEvents.ExpandedChanged({ expanded: false }));
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    Escaped: ($) => {
      const phase = $.props.activity?.phase ?? 'running';
      if (phase === 'running') {
        const step = (
          $.props.expanded === undefined ? $.evolve({ internalExpanded: false }) : $
        ).emit(IxLiveActivityState.ixLiveActivityEvents.ExpandedChanged({ expanded: false }));
        return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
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
      toggle: p.part('view', (view, label: string, isExpanded: boolean) =>
        Pressable({ view }, { onPress: IxLiveActivityState.ixLiveActivityMessage.Toggled() })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { expanded: isExpanded }),
      ),
      action: p.part('view', (view, label: string) =>
        Pressable({ view }, { onPress: IxLiveActivityState.ixLiveActivityMessage.ClickedAction() })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label),
      ),
      dismiss: p.part('view', (view, label: string) =>
        Pressable({ view }, { onPress: IxLiveActivityState.ixLiveActivityMessage.ClickedDismiss() })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label),
      ),
    };
  },
});

function phaseGlyph<M>(
  h: ThemedH<M>,
  phase: IxActivityPhase,
  styles: ReturnType<typeof ixLiveActivityStyles>,
) {
  const colors = {
    running: h.reads.theme.accentText,
    success: h.reads.theme.successFg,
    error: h.reads.theme.errorFg,
  } as const;
  const icons = {
    running: IxLiveActivityState.ixActivitySpinnerIcon,
    success: IxLiveActivityState.ixActivityCheckIcon,
    error: IxLiveActivityState.ixActivityAlertIcon,
  } as const;
  return h.view
    .prop('accessibilityElementsHidden', true)
    .style(styles.glyphBox.view)
    .children(icon(h, { icon: icons[phase], size: 13, strokeWidth: 2, color: colors[phase] }));
}

export function ixLiveActivity<M>(h: ThemedH<M>, options: IxLiveActivityOptions<M>) {
  const width = options.width ?? 300;
  const dismissLabel = options.dismissLabel ?? 'Dismiss activity';
  const label = options.label ?? 'Activity';
  const dismissible = options.onDismiss !== undefined;
  const styles = ixLiveActivityStyles(h.reads.theme);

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

      return h.view
        .prop('accessibilityLabel', label)
        .style(styles.region.view)
        .children(
          activity !== null &&
            h.view
              .style({
                ...styles.card.view,
                ...(expanded ? { width, maxWidth: '100%' } : {}),
              })
              .children(
                expanded
                  ? h.view.style(styles.expandedBody.view).children(
                      h.view.style(styles.expandedHeader.view).children(
                        parts
                          .toggle(h.view, `Collapse ${activity.title}`, true)
                          .style(styles.headerToggle.view)
                          .children(
                            phaseGlyph(h, activity.phase, styles),
                            h.text
                              .prop('numberOfLines', 1)
                              .style(styles.title.text)
                              .children(activity.title),
                            h.view
                              .style({
                                ...styles.caret.view,
                                transform: [{ rotate: '180deg' }],
                              })
                              .children(
                                icon(h, {
                                  icon: IxLiveActivityState.ixActivityChevronIcon,
                                  size: 12,
                                  strokeWidth: 2,
                                  color: h.reads.theme.fgMuted,
                                }),
                              ),
                          ),
                        activity.action &&
                          parts
                            .action(h.view, activity.action.label)
                            .style(styles.actionButton.view)
                            .children(
                              h.text
                                .style(styles.actionButton.text)
                                .children(activity.action.label),
                            ),
                        dismissible &&
                          activity.phase !== 'running' &&
                          parts
                            .dismiss(h.view, dismissLabel)
                            .style(styles.dismissButton.view)
                            .children(
                              icon(h, {
                                icon: IxLiveActivityState.ixActivityCloseIcon,
                                size: 11,
                                strokeWidth: 2,
                                color: h.reads.theme.fgMuted,
                              }),
                            ),
                      ),
                      Boolean(activity.detail) &&
                        h.text
                          .prop('numberOfLines', 1)
                          .style({ ...styles.detail.view, ...styles.detail.text })
                          .children(activity.detail),
                      percent !== null &&
                        activity.phase !== 'error' &&
                        h.view.style(styles.progressRow.view).children(
                          h.view
                            .prop('accessibilityRole', 'progressbar')
                            .prop('accessibilityValue', { min: 0, max: 100, now: percent })
                            .style(styles.progressTrack.view)
                            .children(
                              h.view.style({
                                ...styles.progressFill.view,
                                width: `${percent}%`,
                              }),
                            ),
                          h.text.style(styles.progressValue.text).children(`${percent}%`),
                        ),
                    )
                  : parts
                      .toggle(h.view, `Expand ${activity.title}`, false)
                      .style(styles.compactButton.view)
                      .children(
                        phaseGlyph(h, activity.phase, styles),
                        h.text
                          .prop('numberOfLines', 1)
                          .style(
                            percent !== null && activity.phase === 'running'
                              ? styles.compactPercent.text
                              : styles.compactTitle.text,
                          )
                          .children(IxLiveActivityState.activityCompactLabel(activity)),
                        h.view.style(styles.caret.view).children(
                          icon(h, {
                            icon: IxLiveActivityState.ixActivityChevronIcon,
                            size: 12,
                            strokeWidth: 2,
                            color: h.reads.theme.fgMuted,
                          }),
                        ),
                      ),
              ),
          spoken !== '' &&
            h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style({ opacity: 0, height: 0 })
              .children(spoken),
        );
    },
  });
}
