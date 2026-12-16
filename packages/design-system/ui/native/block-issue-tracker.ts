import * as UiBlockIssueTrackerOptions from '@repo/design-system/ui/block-issue-tracker-options';
import type {
  BlockIssueTrackerOptions,
  Issue,
} from '@repo/design-system/ui/block-issue-tracker-options';
import * as BlockLabels from '@repo/design-system/ui/block-labels';
import type { Priority } from '@repo/design-system/ui/block-priority-badges-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { avatar } from '@repo/design-system/ui/native/avatar';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { blockOpenRow } from '@repo/design-system/ui/native/internal/block-open';
import * as BlockStates from '@repo/design-system/ui/native/internal/block-states';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const SKELETON_ROWS = 4;

/**
 * A cycle's issues: priority, key, title, status and assignee, one row each.
 * The caller owns the list; `onOpen` makes each row open its issue.
 */
export function blockIssueTracker<M>(h: ThemedH<M>, options: BlockIssueTrackerOptions<M>) {
  const { theme } = h.reads;
  const sp = NativeTokens.nativeMetrics.spacing;
  const l = BlockLabels.withLabels(
    UiBlockIssueTrackerOptions.blockIssueTrackerLabels,
    options.labels,
  );
  const status = options.status ?? 'ready';
  const root = h.view.style({ width: '100%', flexDirection: 'column' });
  const keyed = options.key === undefined ? root : root.key(options.key);
  const dotColor: Readonly<globalThis.Record<Priority, string>> = {
    urgent: theme.errorFg,
    high: theme.warningFg,
    medium: theme.infoFg,
    low: theme.fgMuted,
  };
  const caption = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: NativeTokens.nativeMetrics.textCaption,
    lineHeight: NativeTokens.nativeMetrics.captionLineHeight,
  };
  const rowStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: NativeTokens.nativeMetrics.controlHeight,
    paddingVertical: sp,
    paddingHorizontal: sp * 2,
    gap: sp * 2,
  };

  if (status === 'error') {
    return keyed.children(
      emptyState(h, {
        title: UiBlockIssueTrackerOptions.issueErrorTitle(options, l),
        tone: 'error',
        action:
          options.onRetry === undefined
            ? undefined
            : button(h, { variant: 'outline', label: l.retry, onPress: options.onRetry }),
      }),
    );
  }
  if (status === 'loading') {
    return keyed
      .prop('accessible', true)
      .prop('accessibilityLabel', l.loading)
      .prop('accessibilityState', { busy: true })
      .children(
        globalThis.Array.from({ length: SKELETON_ROWS }, (_, i) =>
          h.view
            .key(`skeleton-${i}`)
            .style(rowStyle)
            .children(
              skeleton(h, { width: 12, height: 3 }),
              h.view.style({ flex: 1 }).children(skeleton(h, { height: 3 })),
              skeleton(h, { width: 6, height: 6, round: true }),
            ),
        ),
      );
  }
  if (options.issues.length === 0) {
    return keyed.children(
      BlockStates.blockEmptyState(h, {
        message: options.emptyMessage,
        action: options.emptyAction,
      }),
    );
  }

  const row = (issue: Issue) => {
    const done = issue.done === true;
    const assignee =
      issue.assignee === undefined
        ? l.unassigned
        : fillLabel(l.assignee, { name: issue.assignee.name });
    const children = [
      h.view
        .style({
          minWidth: 72,
          flexShrink: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 2,
        })
        .children(
          icon(h, {
            icon: UiBlockIssueTrackerOptions.ISSUE_PRIORITY_ICON[issue.priority],
            size: 14,
            color: dotColor[issue.priority],
          }),
          h.text
            .prop('numberOfLines', 1)
            .style({
              ...caption,
              fontFamily: NativeTokens.nativeMetrics.monoFamily,
              color: theme.fgMuted,
            })
            .children(issue.id),
        ),
      h.text
        .style({
          ...caption,
          flex: 1,
          minWidth: 0,
          color: done ? theme.fgMuted : theme.fg,
          ...(done ? { textDecorationLine: 'line-through' as const } : {}),
        })
        .children(issue.title),
      h.text
        .style({ ...caption, maxWidth: sp * 24, flexShrink: 1, color: theme.fgMuted })
        .children(issue.status),
      issue.assignee === undefined
        ? h.view.style({ width: sp * 6 })
        : avatar(h, {
            key: `${options.key ?? 'issue'}-avatar-${issue.id}`,
            view: (a) =>
              a
                .root()
                .style({
                  width: sp * 6,
                  height: sp * 6,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  backgroundColor: theme.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                })
                .children(
                  a
                    .fallback()
                    ?.style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 10,
                      fontWeight: '600',
                      color: theme.onAccent,
                    })
                    .children(issue.assignee?.initials ?? ''),
                ),
          }),
    ];
    // One row reads as one sentence: key, title, priority, status and who has it.
    const spoken = [issue.id, issue.title, l[issue.priority], issue.status, assignee].join(', ');
    return blockOpenRow(h, {
      key: issue.id,
      label: spoken,
      href: options.href?.(issue.id),
      onOpen: options.onOpen?.(issue.id),
    })
      .style(rowStyle)
      .children(...children);
  };

  return keyed
    .prop('accessibilityRole', 'list')
    .prop('accessibilityLabel', options.label)
    .children(options.issues.map(row));
}
