import { taskRows as taskRowsStyles } from '@repo/design-system/ui/styles/task-rows';
import type {
  TaskRowOptions,
  TaskRowsOptions,
  TaskRowStatus,
  TaskSubRowOptions,
} from '@repo/design-system/ui/task-rows-options';
import * as TaskRowsState from '@repo/design-system/ui/task-rows-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { taskRowsWeb } from '@repo/design-system/ui/web/internal/task-rows.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, RotateCw, X } from 'lucide';

/** The leading mark of a row: a numbered ring, a spinning ring, a check or a cross. */
function mark<M>(h: Html.H<M>, status: TaskRowStatus, index: number | undefined) {
  if (status === 'completed' || status === 'failed') {
    const ok = status === 'completed';
    return h.span
      .attr('role', 'img')
      .attr('aria-label', TaskRowsState.statusText[status])
      .class(
        stylex.props(
          taskRowsStyles.badge,
          ok ? taskRowsStyles.badgeOk : taskRowsStyles.badgeFail,
          taskRowsWeb.pop,
        ).className,
      )
      .children(icon(h, { icon: ok ? Check : X, size: 14, strokeWidth: 3 }));
  }
  return h.span
    .attr('role', 'img')
    .attr('aria-label', TaskRowsState.statusText[status])
    .class(
      stylex.props(taskRowsStyles.ring, status === 'running' && taskRowsWeb.ringWrap).className,
    )
    .children(
      status === 'running' &&
        h.span.attr('aria-hidden', 'true').class(stylex.props(taskRowsWeb.ringSpinner).className),
      index !== undefined &&
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(taskRowsStyles.index, taskRowsWeb.index).className)
          .children(String(index)),
    );
}

function pill<M>(h: Html.H<M>, status: TaskRowStatus, spin: boolean) {
  if (status !== 'completed' && status !== 'failed') {
    return null;
  }
  const ok = status === 'completed';
  return h.span
    .class(
      stylex.props(taskRowsStyles.pill, ok ? taskRowsStyles.pillOk : taskRowsStyles.pillFail)
        .className,
    )
    .children(
      h.span
        .class(
          stylex.props(
            taskRowsStyles.pillText,
            ok ? taskRowsStyles.pillTextOk : taskRowsStyles.pillTextFail,
          ).className,
        )
        .children(TaskRowsState.statusText[status]),
      !ok &&
        spin &&
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(taskRowsWeb.spinIcon).className)
          .children(icon(h, { icon: RotateCw, size: 12, color: 'currentColor' })),
    );
}

const Control = Html.component({
  name: 'TaskRows',
  props: TaskRowsState.taskRowsProps,
  model: TaskRowsState.TaskRowsModel,
  message: TaskRowsState.TaskRowsMessage,
}).make({
  init: () => ({ tick: 0, manualOpen: {}, hideCompleted: false }),
  update: {
    Ticked: ($, { from }) => (from === $.model.tick ? $.evolve({ tick: from + 1 }) : $.model),
    Retried: ($) => ($.model.tick === 3 ? $.evolve({ tick: 4 }) : $.model),
    FilterToggled: ($) => $.evolve({ hideCompleted: !$.model.hideCompleted }),
    Toggled: ($, { key, open }) => $.evolve({ manualOpen: { ...$.model.manualOpen, [key]: open } }),
  },
  subscriptions: ({ model, props }) => TaskRowsState.taskRowsSubscriptions(model, props),
  view: (h, model) => {
    const list = h.props.variant === 'List';
    const rows = TaskRowsState.visibleRows(model);
    return h.div.class(stylex.props(taskRowsStyles.root).className, h.props.className).children(
      h.div.class(stylex.props(taskRowsStyles.toolbar).className).children(
        button(h, {
          label: model.hideCompleted ? 'Show completed tasks' : 'Hide completed tasks',
          variant: 'secondary',
          size: 'sm',
          onPress: TaskRowsState.TaskRowsMessage.FilterToggled(),
        }).attr('aria-pressed', model.hideCompleted ? 'true' : 'false'),
      ),
      h.div
        .class(stylex.props(taskRowsStyles.rows, list && taskRowsStyles.card).className)
        .children(
          rows.map((row, i) => {
            const open = TaskRowsState.isRowOpen(model, row.key);
            return h.div
              .key(row.key)
              .attr('data-state', open ? 'open' : 'closed')
              .class(
                stylex.props(
                  taskRowsStyles.row,
                  taskRowsWeb.row,
                  list ? i < rows.length - 1 && taskRowsStyles.divided : taskRowsStyles.capsule,
                  !list && open && taskRowsStyles.capsuleOpen,
                ).className,
              )
              .style({ animationDelay: `${i * 80}ms` })
              .children(
                h.button
                  .attr('type', 'button')
                  .attr('aria-expanded', open ? 'true' : 'false')
                  .class(stylex.props(taskRowsStyles.header, taskRowsWeb.header).className)
                  .on('click', TaskRowsState.TaskRowsMessage.Toggled({ key: row.key, open: !open }))
                  .children(
                    h.span
                      .class(stylex.props(taskRowsStyles.slot).className)
                      .children(mark(h, row.status, row.index)),
                    h.span
                      .class(stylex.props(taskRowsStyles.title, taskRowsWeb.truncate).className)
                      .children(row.label),
                    h.span.class(stylex.props(taskRowsStyles.meta).className).children(row.amount),
                    pill(h, row.status, true),
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(
                        stylex.props(
                          taskRowsStyles.chevron,
                          taskRowsWeb.chevron,
                          open && taskRowsWeb.chevronOpen,
                        ).className,
                      )
                      .children(icon(h, { icon: ChevronDown, size: 15 })),
                  ),
                open &&
                  h.div.class(stylex.props(taskRowsStyles.details).className).children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(stylex.props(taskRowsStyles.rail).className)
                      .children(h.span.class(stylex.props(taskRowsStyles.railLine).className)),
                    h.div.class(stylex.props(taskRowsStyles.detailList).className).children(
                      row.status === 'failed' &&
                        h.div.class(stylex.props(taskRowsStyles.retryWrap).className).children(
                          button(h, {
                            label: 'Retry task',
                            variant: 'secondary',
                            size: 'sm',
                            onPress: TaskRowsState.TaskRowsMessage.Retried(),
                          }),
                        ),
                      row.details.map((detail, detailIndex) =>
                        h.div
                          .key(detail.label)
                          .class(
                            stylex.props(taskRowsStyles.detail, taskRowsWeb.detailItem).className,
                          )
                          .style({ animationDelay: `${120 + detailIndex * 100}ms` })
                          .children(
                            h.span
                              .class(stylex.props(taskRowsStyles.detailLabel).className)
                              .children(detail.label),
                            h.span
                              .class(stylex.props(taskRowsStyles.meta, taskRowsWeb.mono).className)
                              .children(detail.meta),
                          ),
                      ),
                    ),
                  ),
              );
          }),
        ),
    );
  },
});

/** Live agent task status: rows enter staggered, one fails once and then resolves, and each expands to its steps. */
export const taskRows = <M>(h: Html.H<M>, options: TaskRowsOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: TaskRowsState.taskRowsPropValues(options),
  });

/** One standalone task row with an optional list of sub rows. */
export function taskRow<M, R = never>(h: Html.H<M>, options: TaskRowOptions<View.Content<M, R>>) {
  const status = options.status ?? 'pending';
  return h.div
    .class(stylex.props(taskRowsStyles.standalone).className, options.className)
    .children(
      h.div
        .class(stylex.props(taskRowsStyles.standaloneHead).className)
        .children(
          mark(h, status, options.index),
          h.span
            .class(stylex.props(taskRowsStyles.title, taskRowsWeb.truncate).className)
            .children(options.title),
          options.meta !== undefined &&
            h.span.class(stylex.props(taskRowsStyles.meta).className).children(options.meta),
          pill(h, status, false),
        ),
      options.children !== undefined &&
        h.div.class(stylex.props(taskRowsStyles.subRows).className).children(options.children),
    );
}

/** A small line under a task row: a title and a mono note. */
export function taskSubRow<M>(h: Html.H<M>, options: TaskSubRowOptions) {
  return h.div
    .class(stylex.props(taskRowsStyles.detail).className, options.className)
    .children(
      h.span
        .class(stylex.props(taskRowsStyles.detailLabel, taskRowsWeb.truncate).className)
        .children(options.title),
      options.meta !== undefined &&
        h.span
          .class(stylex.props(taskRowsStyles.meta, taskRowsWeb.mono).className)
          .children(options.meta),
    );
}
