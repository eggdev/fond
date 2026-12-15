import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { taskRows as taskRowsStyles } from '@repo/design-system/ui/native/styles/task-rows';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  TaskRowOptions,
  TaskRowsOptions,
  TaskRowStatus,
  TaskSubRowOptions,
} from '@repo/design-system/ui/task-rows-options';
import * as TaskRowsState from '@repo/design-system/ui/task-rows-state';
import { Check, ChevronDown, ChevronUp, RotateCw, X } from 'lucide';

type Styles = ReturnType<typeof taskRowsStyles>;

/** The leading mark of a row: a numbered ring, a check or a cross. */
function mark<M>(h: ThemedH<M>, s: Styles, status: TaskRowStatus, index: number | undefined) {
  const { theme } = h.reads;
  if (status === 'completed' || status === 'failed') {
    const ok = status === 'completed';
    return h.view
      .style({ ...s.badge.view, ...(ok ? s.badgeOk.view : s.badgeFail.view) })
      .prop('accessible', true)
      .prop('accessibilityLabel', TaskRowsState.statusText[status])
      .children(
        icon(h, {
          icon: ok ? Check : X,
          size: 14,
          strokeWidth: 3,
          color: ok ? theme.onAccent : theme.bg,
        }),
      );
  }
  return h.view
    .style({ ...s.ring.view, ...(status === 'running' && s.ringActive.view) })
    .prop('accessible', true)
    .prop('accessibilityLabel', TaskRowsState.statusText[status])
    .children(index !== undefined && h.text.style(s.index.text).children(String(index)));
}

function pill<M>(h: ThemedH<M>, s: Styles, status: TaskRowStatus, spin: boolean) {
  if (status !== 'completed' && status !== 'failed') {
    return null;
  }
  const ok = status === 'completed';
  const { theme } = h.reads;
  return h.view
    .style({ ...s.pill.view, ...(ok ? s.pillOk.view : s.pillFail.view) })
    .children(
      h.text
        .style({ ...s.pillText.text, ...(ok ? s.pillTextOk.text : s.pillTextFail.text) })
        .children(TaskRowsState.statusText[status]),
      !ok && spin && icon(h, { icon: RotateCw, size: 12, color: theme.errorFg }),
    );
}

const Control = Native.component({
  name: 'TaskRows',
  props: TaskRowsState.taskRowsProps,
  model: TaskRowsState.TaskRowsModel,
  message: TaskRowsState.TaskRowsMessage,
  reads: Theme.nativeThemeReads,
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
    const s = taskRowsStyles(h.reads.theme);
    const list = h.props.variant === 'List';
    const rows = TaskRowsState.visibleRows(model);
    const root = h.view.style(s.root.view);
    return (
      h.props.className === undefined ? root : root.prop('className', h.props.className)
    ).children(
      h.view.style(s.toolbar.view).children(
        button(h, {
          label: model.hideCompleted ? 'Show completed tasks' : 'Hide completed tasks',
          variant: 'secondary',
          size: 'sm',
          onPress: TaskRowsState.TaskRowsMessage.FilterToggled(),
        }),
      ),
      h.view.style({ ...s.rows.view, ...(list && s.card.view) }).children(
        rows.map((row, i) => {
          const open = TaskRowsState.isRowOpen(model, row.key);
          return h.view
            .key(row.key)
            .style({
              ...s.row.view,
              ...(list ? i < rows.length - 1 && s.divided.view : s.capsule.view),
              ...(!list && open && s.capsuleOpen.view),
            })
            .children(
              Pressable(h, {
                onPress: TaskRowsState.TaskRowsMessage.Toggled({ key: row.key, open: !open }),
              })
                .style(s.header.view)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop(
                  'accessibilityLabel',
                  [row.label, row.amount, TaskRowsState.statusText[row.status]].join(', '),
                )
                .prop('accessibilityState', { expanded: open })
                .children(
                  h.view.style(s.slot.view).children(mark(h, s, row.status, row.index)),
                  h.text
                    .style({ ...s.title.view, ...s.title.text })
                    .prop('numberOfLines', 1)
                    .children(row.label),
                  h.text.style(s.meta.text).children(row.amount),
                  pill(h, s, row.status, true),
                  h.view.style(s.chevron.view).children(
                    icon(h, {
                      icon: open ? ChevronUp : ChevronDown,
                      size: 15,
                      color: h.reads.theme.fgMuted,
                    }),
                  ),
                ),
              open &&
                h.view.style(s.details.view).children(
                  h.view.style(s.rail.view).children(h.view.style(s.railLine.view)),
                  h.view.style(s.detailList.view).children(
                    row.status === 'failed' &&
                      h.view.style(s.retryWrap.view).children(
                        button(h, {
                          label: 'Retry task',
                          variant: 'secondary',
                          size: 'sm',
                          onPress: TaskRowsState.TaskRowsMessage.Retried(),
                        }),
                      ),
                    row.details.map((detail) =>
                      h.view
                        .key(detail.label)
                        .style(s.detail.view)
                        .children(
                          h.text
                            .style({ ...s.detailLabel.view, ...s.detailLabel.text })
                            .children(detail.label),
                          h.text.style(s.meta.text).children(detail.meta),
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

/** Live agent task status: one row fails once and then resolves, and each expands to its steps. */
export const taskRows = <M>(h: ThemedH<M>, options: TaskRowsOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: TaskRowsState.taskRowsPropValues(options),
  });

/** One standalone task row with an optional list of sub rows. */
export function taskRow<M, R = never>(
  h: ThemedH<M>,
  options: TaskRowOptions<Native.NoTextInput<M, R>>,
) {
  const s = taskRowsStyles(h.reads.theme);
  const status = options.status ?? 'pending';
  const root = h.view.style(s.standalone.view);
  return (
    options.className === undefined ? root : root.prop('className', options.className)
  ).children(
    h.view.style(s.standaloneHead.view).children(
      mark(h, s, status, options.index),
      h.text
        .style({ ...s.title.view, ...s.title.text })
        .prop('numberOfLines', 1)
        .children(options.title),
      options.meta !== undefined && h.text.style(s.meta.text).children(options.meta),
      pill(h, s, status, false),
    ),
    options.children !== undefined && h.view.style(s.subRows.view).children(options.children),
  );
}

/** A small line under a task row: a title and a note. */
export function taskSubRow<M>(h: ThemedH<M>, options: TaskSubRowOptions) {
  const s = taskRowsStyles(h.reads.theme);
  const root = h.view.style(s.detail.view);
  return (
    options.className === undefined ? root : root.prop('className', options.className)
  ).children(
    h.text
      .style({ ...s.detailLabel.view, ...s.detailLabel.text })
      .prop('numberOfLines', 1)
      .children(options.title),
    options.meta !== undefined && h.text.style(s.meta.text).children(options.meta),
  );
}
