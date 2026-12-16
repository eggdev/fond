import * as UiBlockIssueTrackerOptions from '@repo/design-system/ui/block-issue-tracker-options';
import type {
  BlockIssueTrackerOptions,
  Issue,
} from '@repo/design-system/ui/block-issue-tracker-options';
import * as BlockLabels from '@repo/design-system/ui/block-labels';
import { fillLabel } from '@repo/design-system/ui/labels';
import { avatar } from '@repo/design-system/ui/web/avatar';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockIssueTrackerWeb as web } from '@repo/design-system/ui/web/internal/block-issue-tracker.stylex';
import { blockOpenTarget } from '@repo/design-system/ui/web/internal/block-open';
import * as BlockStates from '@repo/design-system/ui/web/internal/block-states';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as WebTable from '@repo/design-system/ui/web/table';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const SKELETON_ROWS = 4;

/**
 * A cycle's issues: priority, key, title, status and assignee, one row each.
 * The caller owns the list; `onOpen` makes each title open its issue.
 */
export function blockIssueTracker<M>(h: Html.H<M>, options: BlockIssueTrackerOptions<M>) {
  const l = BlockLabels.withLabels(
    UiBlockIssueTrackerOptions.blockIssueTrackerLabels,
    options.labels,
  );
  const status = options.status ?? 'ready';
  const root = h.div.class(css(web.root), options.className);
  const keyed = options.key === undefined ? root : root.key(options.key);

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
  if (status === 'ready' && options.issues.length === 0) {
    return keyed.children(
      BlockStates.blockEmptyState(h, {
        message: options.emptyMessage,
        action: options.emptyAction,
      }),
    );
  }

  const title = (issue: Issue) => {
    const text = h.span
      .class(css(web.title, issue.done === true && web.titleDone))
      .children(issue.title);
    if (options.onOpen === undefined && options.href === undefined) {
      return text;
    }
    return blockOpenTarget(
      h,
      {
        href: options.href?.(issue.id),
        onOpen: options.onOpen?.(issue.id),
        className: css(web.open),
      },
      text,
    );
  };

  const row = (issue: Issue) =>
    WebTable.tableRow(h, { className: css(web.row) })
      .key(issue.id)
      .children(
        WebTable.tableCell(h, { className: css(web.keyCell) }).children(
          h.div.class(css(web.keyWrap)).children(
            h.span.class(css(web.priority, web[issue.priority])).children(
              icon(h, {
                icon: UiBlockIssueTrackerOptions.ISSUE_PRIORITY_ICON[issue.priority],
                size: 14,
              }),
            ),
            h.span.class(css(blockChromeWeb.srOnly)).children(l[issue.priority]),
            h.span.class(css(web.keyText)).children(issue.id),
          ),
        ),
        WebTable.tableCell(h, { className: css(web.titleCell) }).children(title(issue)),
        WebTable.tableCell(h, { className: css(web.statusCell) }).children(issue.status),
        WebTable.tableCell(h, { className: css(web.avatarCell) }).children(
          issue.assignee === undefined
            ? h.span.class(css(blockChromeWeb.srOnly)).children(l.unassigned)
            : avatar(h, {
                key: `${options.key ?? 'issue'}-avatar-${issue.id}`,
                view: (a) =>
                  a
                    .root({ className: css(web.avatarRoot) })
                    .attr('role', 'img')
                    .attr('aria-label', fillLabel(l.assignee, { name: issue.assignee?.name ?? '' }))
                    .children(
                      a
                        .fallback({ className: css(web.avatarFallback) })
                        ?.attr('aria-hidden', 'true')
                        .children(issue.assignee?.initials ?? ''),
                    ),
              }),
        ),
      );

  const loadingRow = (i: number) =>
    WebTable.tableRow(h, { className: css(web.row) })
      .key(`skeleton-${i}`)
      .children(
        WebTable.tableCell(h, { className: css(web.keyCell) }).children(
          skeleton(h, { className: css(web.skeletonKey) }),
        ),
        WebTable.tableCell(h, { className: css(web.titleCell) }).children(
          skeleton(h, { className: css(web.skeletonTitle) }),
        ),
        WebTable.tableCell(h, { className: css(web.statusCell) }).children(
          skeleton(h, { className: css(web.skeletonKey) }),
        ),
        WebTable.tableCell(h, { className: css(web.avatarCell) }).children(
          skeleton(h, { round: true, className: css(web.avatarRoot) }),
        ),
      );

  return keyed.children(
    WebTable.table(h, {
      className: css(web.table),
      label: status === 'loading' ? l.loading : options.label,
    })
      .attr('aria-busy', status === 'loading' ? 'true' : undefined)
      .children(
        WebTable.tableBody(h).children(
          status === 'loading'
            ? globalThis.Array.from({ length: SKELETON_ROWS }, (_, i) => loadingRow(i))
            : options.issues.map(row),
        ),
      ),
  );
}
