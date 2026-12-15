import { taskList as taskListStyles } from '@repo/design-system/ui/styles/task-list';
import type { TaskListOptions } from '@repo/design-system/ui/task-list-options';
import * as TaskListState from '@repo/design-system/ui/task-list-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { taskListWeb } from '@repo/design-system/ui/web/internal/task-list.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronRight, CircleArrowRight, CircleCheck, CircleDashed, ListTodo } from 'lucide';

const itemIcon = { pending: CircleDashed, active: CircleArrowRight, done: CircleCheck } as const;

function headIcon<M>(
  h: Html.H<M>,
  collapsed: boolean,
  head: ReturnType<typeof TaskListState.headKind>,
  percent: number,
) {
  if (collapsed) {
    return icon(h, { icon: ChevronRight, size: 16 });
  }
  if (head === 'done') {
    return icon(h, { icon: CircleCheck, size: 16 });
  }
  if (head === 'running') {
    return h.span
      .attr('aria-hidden', 'true')
      .class(stylex.props(taskListWeb.pie).className)
      .children(
        icon(h, { icon: CircleDashed, size: 16 }),
        h.span
          .class(stylex.props(taskListWeb.pieFill).className)
          .style({ backgroundImage: `conic-gradient(currentColor ${percent}%, transparent 0)` }),
      );
  }
  return icon(h, { icon: ListTodo, size: 16 });
}

const Control = Html.component({
  name: 'TaskList',
  props: TaskListState.taskListProps,
  model: TaskListState.TaskListModel,
  message: TaskListState.TaskListMessage,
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
    const { tasks, className } = h.props;
    const count = tasks.length;
    const head = TaskListState.headKind(model.current, count);
    const percent = TaskListState.progressPercent(model.current, count);
    return h.div.class(stylex.props(taskListStyles.root).className, className).children(
      h.button
        .attr('type', 'button')
        .attr('aria-expanded', model.collapsed ? 'false' : 'true')
        .class(stylex.props(taskListStyles.head, taskListWeb.head).className)
        .on('click', TaskListState.TaskListMessage.Toggled())
        .children(
          h.span
            .class(
              stylex.props(taskListStyles.headIcon, head === 'done' && taskListStyles.iconDone)
                .className,
            )
            .children(headIcon(h, model.collapsed, head, percent)),
          h.span.class(stylex.props(taskListStyles.title).className).children('To-dos'),
          h.span
            .class(stylex.props(taskListStyles.count, taskListWeb.count).className)
            .children(TaskListState.progressLabel(model.current, count)),
        ),
      !model.collapsed &&
        h.ul.class(stylex.props(taskListStyles.list, taskListWeb.list).className).children(
          tasks.map((label, i) => {
            const status = TaskListState.taskStatus(i, model.current, count);
            return h.li
              .key(String(i))
              .attr('data-state', status)
              .attr('aria-current', status === 'active' ? 'step' : undefined)
              .class(stylex.props(taskListStyles.item, taskListWeb.item).className)
              .style({ animationDelay: `${i * 50}ms` })
              .children(
                h.span
                  .class(
                    stylex.props(
                      taskListStyles.icon,
                      status === 'active' && taskListStyles.iconActive,
                      status === 'done' && taskListStyles.iconDone,
                    ).className,
                  )
                  .children(
                    icon(h, {
                      icon: itemIcon[status],
                      size: 16,
                      label: TaskListState.statusLabel[status],
                    }),
                  ),
                h.span
                  .class(
                    stylex.props(
                      taskListStyles.label,
                      status === 'active' && taskListStyles.labelActive,
                      status === 'active' && taskListWeb.shimmer,
                      status === 'done' && taskListStyles.labelDone,
                    ).className,
                  )
                  .children(label),
              );
          }),
        ),
    );
  },
});

/** A to-do list that works through its tasks behind a progress count; the header folds it away. */
export const taskList = <M>(h: Html.H<M>, options: TaskListOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: TaskListState.taskListPropValues(options),
  });

export { taskList as todoList };
