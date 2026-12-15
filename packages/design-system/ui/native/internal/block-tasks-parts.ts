import { Pressable } from '@effect/ui-native/kit';
import * as BlockAgentRunData from '@repo/design-system/ui/block-agent-run-data';
import * as BlockAgentTasksData from '@repo/design-system/ui/block-agent-tasks-data';
import type { Task } from '@repo/design-system/ui/block-agent-tasks-data';
import * as BlockAgentTasksState from '@repo/design-system/ui/block-agent-tasks-state';
import type { TasksModel } from '@repo/design-system/ui/block-agent-tasks-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { blockAgentTasks } from '@repo/design-system/ui/native/styles/block-agent-tasks';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  GitBranch,
  GitMerge,
  GitPullRequest,
  Play,
} from 'lucide';

type H = ThemedH<typeof BlockAgentTasksState.TasksMessage.Type>;
type Pick = (value: string) => typeof BlockAgentTasksState.TasksMessage.Type;

const chip = (
  h: H,
  o: {
    readonly key: string;
    readonly label: string;
    readonly current: string;
    readonly values: ReadonlyArray<string>;
    readonly onPick: Pick;
  },
) =>
  dropdownMenu(h, {
    key: o.key,
    trigger: { label: o.current, variant: 'outline' },
    nodes: [
      MenuNodes.menuLabel({}, o.label),
      MenuNodes.menuRadioGroup(
        { value: o.current, onValueChange: (v: string) => o.onPick(v) },
        ...o.values.map((v) => MenuNodes.menuRadioItem({ value: v, label: v }, v)),
      ),
    ],
  });

type Lists = {
  readonly repos: ReadonlyArray<string>;
  readonly branches: ReadonlyArray<string>;
  readonly models: ReadonlyArray<string>;
};

export const composer = (h: H, model: TasksModel, lists: Lists) => {
  const s = blockAgentTasks(h.reads.theme);
  const tf = textField(h.reads.theme);
  const empty = model.draft.trim() === '';
  return h.view.style(s.composer.view).children(
    h.input
      .prop('placeholderTextColor', tf.field.placeholderTextColor)
      .prop('multiline', true)
      .prop('accessibilityLabel', 'Describe a task for the agent')
      .prop('placeholder', 'Describe a task, such as: add a cancel link to the booking email')
      .style({
        ...tf.field.view,
        ...tf.field.text,
        ...tf.multiline.view,
        ...s.draft.view,
        ...s.draft.text,
        textAlignVertical: 'top',
      })
      .value(model.draft)
      .on('input', ({ value }: { readonly value: string }) =>
        BlockAgentTasksState.TasksMessage.Typed({ value }),
      ),
    h.view.style(s.composerRow.view).children(
      h.view.style(s.chips.view).children(
        chip(h, {
          key: 'tasks-repo',
          label: 'Repository',
          current: model.repo,
          values: lists.repos,
          onPick: (value) => BlockAgentTasksState.TasksMessage.Repo({ value }),
        }),
        chip(h, {
          key: 'tasks-branch',
          label: 'Branch',
          current: model.branch,
          values: lists.branches,
          onPick: (value) => BlockAgentTasksState.TasksMessage.Branch({ value }),
        }),
        chip(h, {
          key: 'tasks-model',
          label: 'Model',
          current: model.model,
          values: lists.models,
          onPick: (value) => BlockAgentTasksState.TasksMessage.Model({ value }),
        }),
      ),
      h.view.style(s.startGroup.view).children(
        AgentKit.textButton(h, {
          label: 'Start',
          variant: 'primary',
          icon: Play,
          iconColor: h.reads.theme.onAccent,
          disabled: empty,
          onPress: BlockAgentTasksState.TasksMessage.Start(),
        }).key('start'),
      ),
    ),
  );
};

const textOf = (h: H, style: object, ...children: ReadonlyArray<string>) =>
  h.text.style(style).children(...children);

const statusLine = (h: H, t: Task) => {
  const s = blockAgentTasks(h.reads.theme);
  const { theme } = h.reads;
  const quiet = { ...s.status.view, ...s.status.text };
  if (t.op === 'opening' || t.op === 'merging') {
    return h.view
      .style(s.status.view)
      .children(
        spinner(h, { size: 'sm' }),
        textOf(
          h,
          s.status.text,
          t.op === 'opening' ? 'Opening a pull request' : `Merging pull request ${t.pr}`,
        ),
      );
  }
  if (t.state === 'running') {
    return h.text
      .style({ ...quiet, ...s.statusInk.text })
      .children(BlockAgentTasksData.STAGES[BlockAgentTasksData.stageOf(t.age)]?.label ?? '');
  }
  if (t.state === 'canceled') {
    return textOf(h, quiet, 'Cancelled before it finished');
  }
  if (t.state === 'merged') {
    return h.view
      .style(s.status.view)
      .children(
        icon(h, { icon: GitMerge, size: 14, color: BlockAgentRunData.DIFF.pr }),
        textOf(h, s.status.text, `Merged as pull request ${t.pr}`),
      );
  }
  const opened = t.state === 'pr';
  return h.view.style(s.ready.view).children(
    h.view.style(s.readyMark.view).children(
      icon(h, {
        icon: opened ? GitPullRequest : CircleCheck,
        size: 14,
        color: theme.successFg,
      }),
      h.text
        .style({ ...s.ready.text, color: theme.successFg })
        .children(opened ? `Pull request ${t.pr} open` : 'Ready for review'),
    ),
    h.view
      .style(s.counts.view)
      .children(
        h.text.style({ ...s.counts.text, color: theme.successFg }).children(`+${t.adds}`),
        h.text
          .style({ ...s.counts.text, color: BlockAgentRunData.DIFF.delInk })
          .children(`-${t.dels}`),
      ),
    textOf(h, { ...s.ready.text, ...s.quiet.text }, `${t.files} files`),
    textOf(h, { ...s.ready.text, ...s.quiet.text }, `${t.checks} of ${t.checks} checks passed`),
  );
};

const action = (h: H, t: Task) => {
  const { theme } = h.reads;
  if (t.state === 'running') {
    return AgentKit.textButton(h, {
      label: `Cancel: ${t.title}`,
      text: 'Cancel',
      variant: 'outline',
      onPress: BlockAgentTasksState.TasksMessage.Cancel({ id: t.id }),
    }).key(`cancel-${t.id}`);
  }
  if (t.state === 'ready') {
    return AgentKit.textButton(h, {
      label: `Create pull request: ${t.title}`,
      text: 'Create pull request',
      variant: 'primary',
      icon: GitPullRequest,
      iconColor: theme.onAccent,
      disabled: t.op !== '',
      onPress: BlockAgentTasksState.TasksMessage.OpenPr({ id: t.id }),
    }).key(`pr-${t.id}`);
  }
  if (t.state === 'pr') {
    return AgentKit.textButton(h, {
      label: `Merge pull request ${t.pr}`,
      text: 'Merge',
      variant: 'outline',
      icon: GitMerge,
      disabled: t.op !== '',
      onPress: BlockAgentTasksState.TasksMessage.Merge({ id: t.id }),
    }).key(`merge-${t.id}`);
  }
  return null;
};

const steps = (h: H, t: Task) => {
  const s = blockAgentTasks(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .prop('accessibilityLabel', `Steps for ${t.title}`)
    .style(s.steps.view)
    .children(
      BlockAgentTasksData.STAGES.slice(1).map((st, i) => {
        const { done, current, todo } = BlockAgentTasksData.stepStatus(t, i);
        let mark;
        if (done && t.state !== 'canceled') {
          mark = icon(h, { icon: Check, size: 14, color: theme.successFg });
        } else if (current) {
          mark = spinner(h, { size: 'sm' });
        } else {
          mark = h.text.style({ ...s.stepDot.text, ...s.stepDot.view }).children('·');
        }
        let spoken = 'not started';
        if (done) {
          spoken = 'done';
        } else if (current) {
          spoken = 'in progress';
        }
        return h.view
          .key(`step-${t.id}-${i}`)
          .prop('accessible', true)
          .prop('accessibilityLabel', `${st.step}, ${spoken}`)
          .style(s.step.view)
          .children(
            mark,
            h.text.style({ ...s.step.text, ...(todo && s.stepTodo.text) }).children(st.step),
          );
      }),
    );
};

export const taskRow = (h: H, t: Task, expanded: boolean) => {
  const s = blockAgentTasks(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .key(`task-${t.id}`)
    .style(s.card.view)
    .children(
      h.view.style(s.cardRow.view).children(
        Pressable(h, {
          onPress: BlockAgentTasksState.TasksMessage.Toggle({ id: t.id }),
          props: { hitSlop: 8, pressedStyle: { opacity: 0.8 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Steps for ${t.title}`)
          .prop('accessibilityState', { expanded })
          .style(s.toggle.view)
          .children(
            icon(h, {
              icon: expanded ? ChevronDown : ChevronRight,
              size: 16,
              color: theme.fgMuted,
            }),
          ),
        h.view
          .style(s.copy.view)
          .children(
            h.text.style(s.title.text).children(t.title),
            h.view
              .style(s.meta.view)
              .children(
                textOf(h, { ...s.meta.text, ...s.mono.text }, t.repo),
                h.view
                  .style(s.branch.view)
                  .children(
                    icon(h, { icon: GitBranch, size: 12, color: theme.fgMuted }),
                    textOf(h, s.meta.text, t.branch),
                  ),
                textOf(h, s.meta.text, t.model),
                textOf(h, s.meta.text, `${t.age}s`),
              ),
            statusLine(h, t),
          ),
        h.view.style(s.action.view).children(action(h, t)),
      ),
      expanded && steps(h, t),
    );
};
