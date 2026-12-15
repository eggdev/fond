import * as TaskList from '@repo/design-system/ui/native/task-list';
import * as TaskRows from '@repo/design-system/ui/native/task-rows';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryTasks<M>(h: ThemedH<M>) {
  return {
    'task-list': () =>
      h.view
        .style({ width: 360, maxWidth: '100%' })
        .children(TaskList.taskList(h, { key: 'tasks' })),
    'task-rows': () =>
      h.view.style({ width: 440, maxWidth: '100%', flexDirection: 'column', gap: 32 }).children(
        TaskRows.taskRows(h, { key: 'capsules' }),
        TaskRows.taskRows(h, { key: 'list', variant: 'List' }),
        h.view.style({ flexDirection: 'column', gap: 8 }).children(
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
            children: [
              TaskRows.taskSubRow(h, { title: 'Wrote the digest', meta: 'done' }).key('digest'),
              TaskRows.taskSubRow(h, { title: 'Queued the send', meta: 'now' }).key('send'),
            ],
          }).key('summary'),
          TaskRows.taskRow(h, { title: 'Archive threads', status: 'failed' }).key('archive'),
          TaskRows.taskRow(h, { title: 'Tag follow-ups', index: 4 }).key('tag'),
        ),
      ),
  };
}
