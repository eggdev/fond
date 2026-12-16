import { space } from '@repo/design-system/ui/tokens.stylex';
import * as TaskList from '@repo/design-system/ui/web/task-list';
import * as TaskRows from '@repo/design-system/ui/web/task-rows';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  narrow: { width: '100%', maxWidth: 'calc(var(--spacing) * 90)' },
  wide: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[8],
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 110)',
  },
  stack: { display: 'flex', flexDirection: 'column', gap: space[2] },
});

export function galleryTasks<M>(h: Html.H<M>) {
  return {
    'task-list': () =>
      h.div
        .class(stylex.props(layout.narrow).className)
        .children(TaskList.taskList(h, { key: 'tasks' })),
    'task-rows': () =>
      h.div.class(stylex.props(layout.wide).className).children(
        TaskRows.taskRows(h, { key: 'capsules' }),
        TaskRows.taskRows(h, { key: 'list', variant: 'List' }),
        h.div.class(stylex.props(layout.stack).className).children(
          TaskRows.taskRow(h, {
            title: 'Scan inbox',
            index: 1,
            meta: '4 threads',
            status: 'running',
          }).key('scan'),
          TaskRows.taskRow(h, {
            title: 'Send summary',
            meta: '1 message',
            status: 'completed',
            children: h.div
              .class(stylex.props(layout.stack).className)
              .children(
                TaskRows.taskSubRow(h, { title: 'Wrote the digest', meta: 'done' }).key('digest'),
                TaskRows.taskSubRow(h, { title: 'Queued the send', meta: 'now' }).key('send'),
              ),
          }).key('summary'),
          TaskRows.taskRow(h, { title: 'Archive threads', status: 'failed' }).key('archive'),
          TaskRows.taskRow(h, { title: 'Tag follow-ups', index: 4 }).key('tag'),
        ),
      ),
  };
}
