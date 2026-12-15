import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { taskList as taskListStyles } from '@repo/design-system/ui/native/styles/task-list';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TaskListOptions } from '@repo/design-system/ui/task-list-options';
import * as TaskListState from '@repo/design-system/ui/task-list-state';
import { ChevronRight, CircleArrowRight, CircleCheck, CircleDashed, ListTodo } from 'lucide';

const headIcon = { idle: ListTodo, running: CircleDashed, done: CircleCheck } as const;
const itemIcon = { pending: CircleDashed, active: CircleArrowRight, done: CircleCheck } as const;

const Control = Native.component({
  name: 'TaskList',
  props: TaskListState.taskListProps,
  model: TaskListState.TaskListModel,
  message: TaskListState.TaskListMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ collapsed: false, current: -1 }),
  update: {
    Toggled: ($) => $.evolve({ collapsed: !$.model.collapsed }),
    Advanced: ($, { current }) => $.evolve({ current }),
  },
  subscriptions: ({ model, props }) =>
    TaskListState.taskListSubscriptions(model, {
      count: props.tasks.length,
      startDelayMs: props.startDelayMs,
      stepMs: props.stepMs,
    }),
  view: (h, model) => {
    const s = taskListStyles(h.reads.theme);
    const { theme } = h.reads;
    const { tasks, className } = h.props;
    const count = tasks.length;
    const head = TaskListState.headKind(model.current, count);
    const root = h.view.style(s.root.view);
    return (className === undefined ? root : root.prop('className', className)).children(
      Pressable(h, { onPress: TaskListState.TaskListMessage.Toggled() })
        .style(s.head.view)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Toggle to-dos')
        .prop('accessibilityState', { expanded: !model.collapsed })
        .children(
          h.view.style(s.headIcon.view).children(
            icon(h, {
              icon: model.collapsed ? ChevronRight : headIcon[head],
              size: 16,
              color: head === 'done' ? theme.successFg : theme.fgMuted,
            }),
          ),
          h.text.style({ ...s.title.view, ...s.title.text }).children('To-dos'),
          h.text.style(s.count.text).children(TaskListState.progressLabel(model.current, count)),
        ),
      !model.collapsed &&
        h.view.style(s.list.view).children(
          tasks.map((label, i) => {
            const status = TaskListState.taskStatus(i, model.current, count);
            const labelStyle = {
              ...s.label.view,
              ...s.label.text,
              ...(status === 'active' && s.labelActive.text),
              ...(status === 'done' && s.labelDone.text),
            };
            return h.view
              .key(String(i))
              .style(s.item.view)
              .children(
                h.view.style(s.icon.view).children(
                  icon(h, {
                    icon: itemIcon[status],
                    size: 16,
                    label: TaskListState.statusLabel[status],
                    color: { pending: theme.fgMuted, active: theme.fg, done: theme.successFg }[
                      status
                    ],
                  }),
                ),
                h.text.style(labelStyle).children(label),
              );
          }),
        ),
    );
  },
});

/** A to-do list that works through its tasks behind a progress count; the header folds it away. */
export const taskList = <M>(h: ThemedH<M>, options: TaskListOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: TaskListState.taskListPropValues(options),
  });

export { taskList as todoList };
