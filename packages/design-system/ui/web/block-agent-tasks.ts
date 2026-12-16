import * as BlockAgentTasksData from '@repo/design-system/ui/block-agent-tasks-data';
import { defaultTasksBeatMs } from '@repo/design-system/ui/block-agent-tasks-options';
import type { AgentTasksOptions } from '@repo/design-system/ui/block-agent-tasks-options';
import * as BlockAgentTasksState from '@repo/design-system/ui/block-agent-tasks-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentTasks as styles } from '@repo/design-system/ui/styles/block-agent-tasks';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import * as BlockTasksParts from '@repo/design-system/ui/web/internal/block-tasks-parts';
import { Html } from 'effect/ui/html';

const Control = Html.component(BlockAgentTasksState.tasksSpec).make({
  ...BlockAgentTasksState.tasksState,
  view: (h, model) => {
    const counts = BlockAgentTasksData.countsOf(model.tasks);
    const shown = model.tasks.filter((t) => BlockAgentTasksData.inFilter(t, model.filter));
    const empty = shown.length === 0;
    return h.section
      .class(AgentKit.css(kit.surface, styles.surface), h.props.className)
      .attr('aria-label', 'Background tasks')
      .children(
        h.div
          .class(AgentKit.css(styles.header))
          .children(
            h.h2.class(AgentKit.css(kit.title, kitWeb.title)).children('Background tasks'),
            h.p
              .class(AgentKit.css(kit.sub))
              .children('Agents work on Fernhill code while you do something else.'),
          ),
        h.div.class(AgentKit.css(styles.body)).children(
          BlockTasksParts.composer(h, model, {
            repos: BlockAgentTasksData.REPOS,
            branches: BlockAgentTasksData.BRANCHES,
            models: BlockAgentTasksData.MODELS,
          }),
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
            bar: styles.tabs,
          }),
          empty
            ? h.p.class(AgentKit.css(styles.empty)).children('No tasks here yet.')
            : h.ul
                .class(AgentKit.css(styles.list))
                .children(
                  shown.map((t) => BlockTasksParts.taskRow(h, t, model.open.includes(t.id))),
                ),
        ),
        h.p
          .attr('role', 'status')
          .class(AgentKit.srOnly)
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
export function agentTasks<M>(h: Html.H<M>, options: AgentTasksOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultTasksBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
