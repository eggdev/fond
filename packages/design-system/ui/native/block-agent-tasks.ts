import * as Native from '@effect/ui-native/Native';
import * as BlockAgentTasksData from '@repo/design-system/ui/block-agent-tasks-data';
import { defaultTasksBeatMs } from '@repo/design-system/ui/block-agent-tasks-options';
import type { AgentTasksOptions } from '@repo/design-system/ui/block-agent-tasks-options';
import * as BlockAgentTasksState from '@repo/design-system/ui/block-agent-tasks-state';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockTasksParts from '@repo/design-system/ui/native/internal/block-tasks-parts';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentTasks } from '@repo/design-system/ui/native/styles/block-agent-tasks';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({
  ...BlockAgentTasksState.tasksSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAgentTasksState.tasksState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAgentTasks(h.reads.theme);
    const counts = BlockAgentTasksData.countsOf(model.tasks);
    const shown = model.tasks.filter((t) => BlockAgentTasksData.inFilter(t, model.filter));
    return h.view
      .prop('accessibilityLabel', 'Background tasks')
      .style({ ...kit.surface.view, ...s.surface.view })
      .children(
        h.view
          .style(s.header.view)
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(kit.title.text)
              .children('Background tasks'),
            h.text
              .style(kit.sub.text)
              .children('Agents work on Fernhill code while you do something else.'),
          ),
        h.view.style(s.body.view).children(
          BlockTasksParts.composer(h, model, {
            repos: BlockAgentTasksData.REPOS,
            branches: BlockAgentTasksData.BRANCHES,
            models: BlockAgentTasksData.MODELS,
          }),
          h.view.style(s.tabsWrap.view).children(
            AgentKit.pillTabs(h, {
              key: 'tasks-filter',
              label: 'Show tasks',
              value: model.filter,
              tabs: BlockAgentTasksData.FILTERS.map((f) => ({
                value: f.value,
                label: f.label,
                count: counts[f.value],
              })),
              onChange: (value) => BlockAgentTasksState.TasksMessage.Filter({ value }),
            }),
          ),
          shown.length === 0
            ? h.text.style({ ...s.empty.view, ...s.empty.text }).children('No tasks here yet.')
            : h.view
                .style(s.list.view)
                .children(
                  shown.map((t) => BlockTasksParts.taskRow(h, t, model.open.includes(t.id))),
                ),
        ),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ height: 0, opacity: 0 })
          .children(BlockAgentTasksData.tasksAnnouncement(model.tasks, model.note)),
      );
  },
});

/**
 * Describe a task, start an agent on it and watch each task move from queued
 * to ready for review, open a pull request, then merge it. The agents are
 * canned: a beat of Effect sleeps ages every running task, and it stops when
 * the last task finishes or is cancelled.
 */
export function agentTasks<M>(h: ThemedH<M>, options: AgentTasksOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultTasksBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
