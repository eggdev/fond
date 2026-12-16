import * as BlockAgentRunData from '@repo/design-system/ui/block-agent-run-data';
import * as BlockAgentTasksData from '@repo/design-system/ui/block-agent-tasks-data';
import type { Task } from '@repo/design-system/ui/block-agent-tasks-data';
import * as BlockAgentTasksState from '@repo/design-system/ui/block-agent-tasks-state';
import type { TasksModel } from '@repo/design-system/ui/block-agent-tasks-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { blockAgentTasks as styles } from '@repo/design-system/ui/styles/block-agent-tasks';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { blockAgentTasksWeb as web } from '@repo/design-system/ui/web/internal/block-agent-tasks.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CodeXml,
  GitBranch,
  GitMerge,
  GitPullRequest,
  Play,
  Sparkles,
} from 'lucide';

type H = Html.H<typeof BlockAgentTasksState.TasksMessage.Type>;
type Pick = (value: string) => typeof BlockAgentTasksState.TasksMessage.Type;

const chip = (
  h: H,
  o: {
    readonly key: string;
    readonly label: string;
    readonly icon: typeof CodeXml;
    readonly current: string;
    readonly values: ReadonlyArray<string>;
    readonly onPick: Pick;
    readonly width: stylex.StyleXStyles;
  },
) =>
  dropdownMenu(h, {
    key: o.key,
    className: AgentKit.css(o.width),
    trigger: h.button
      .attr('type', 'button')
      .attr('aria-label', `${o.label}: ${o.current}`)
      .class(AgentKit.css(web.chip))
      .children(
        icon(h, { icon: o.icon, size: 14, color: 'var(--fg-muted)' }),
        o.current,
        icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
      ),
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
  const submit = ({
    key,
    meta,
    ctrl,
  }: {
    readonly key: string;
    readonly meta: boolean;
    readonly ctrl: boolean;
  }) => {
    if (key === 'Enter' && (meta || ctrl)) {
      return BlockAgentTasksState.TasksMessage.Start();
    }
    return key === 'Escape' && model.draft !== ''
      ? BlockAgentTasksState.TasksMessage.Typed({ value: '' })
      : undefined;
  };
  return h.div.class(AgentKit.css(styles.composer)).children(
    h.textarea
      .class(
        stylex.props(textField.field, textField['multiline'], styles.draft, web.draft).className ??
          '',
      )
      .attr('aria-label', 'Describe a task for the agent')
      .attr('placeholder', 'Describe a task, such as: add a cancel link to the booking email')
      .value(model.draft)
      .on('input', ({ value }: { readonly value: string }) =>
        BlockAgentTasksState.TasksMessage.Typed({ value }),
      )
      .on('keydown', submit, { preventDefault: true }),
    h.div.class(AgentKit.css(styles.composerRow)).children(
      h.div.class(AgentKit.css(styles.chips)).children(
        chip(h, {
          key: 'tasks-repo',
          label: 'Repository',
          icon: CodeXml,
          current: model.repo,
          values: lists.repos,
          onPick: (value) => BlockAgentTasksState.TasksMessage.Repo({ value }),
          width: web.menuRepo,
        }),
        chip(h, {
          key: 'tasks-branch',
          label: 'Branch',
          icon: GitBranch,
          current: model.branch,
          values: lists.branches,
          onPick: (value) => BlockAgentTasksState.TasksMessage.Branch({ value }),
          width: web.menuBranch,
        }),
        chip(h, {
          key: 'tasks-model',
          label: 'Model',
          icon: Sparkles,
          current: model.model,
          values: lists.models,
          onPick: (value) => BlockAgentTasksState.TasksMessage.Model({ value }),
          width: web.menuModel,
        }),
      ),
      h.div.class(AgentKit.css(styles.startGroup)).children(
        h.kbd
          .class(AgentKit.css(web.kbd))
          .children(h.span.attr('aria-hidden', 'true').children('⌘'), 'Enter'),
        AgentKit.agentButton(h, {
          variant: 'primary',
          height: 9,
          pad: 3.5,
          disabled: model.draft.trim() === '',
          extra: [styles.square],
        })
          .key('start')
          .attr('disabled', model.draft.trim() === '' ? '' : undefined)
          .attr('aria-keyshortcuts', 'Control+Enter Meta+Enter')
          .on('click', BlockAgentTasksState.TasksMessage.Start())
          .children(icon(h, { icon: Play, size: 14 }), 'Start'),
      ),
    ),
  );
};

const line = (
  h: H,
  ...children: ReadonlyArray<View.Content<typeof BlockAgentTasksState.TasksMessage.Type> | string>
) => h.p.class(AgentKit.css(styles.status, styles.statusTight)).children(...children);

const statusLine = (h: H, t: Task) => {
  if (t.op === 'opening') {
    return h.p
      .class(AgentKit.css(styles.status))
      .children(AgentKit.spinner(h, 14, 'muted'), 'Opening a pull request');
  }
  if (t.op === 'merging') {
    return h.p
      .class(AgentKit.css(styles.status))
      .children(AgentKit.spinner(h, 14, 'muted'), `Merging pull request ${t.pr}`);
  }
  if (t.state === 'running') {
    return h.p
      .class(AgentKit.css(styles.status, styles.statusInk))
      .attr('aria-live', 'off')
      .children(BlockAgentTasksData.STAGES[BlockAgentTasksData.stageOf(t.age)]?.label ?? '');
  }
  if (t.state === 'canceled') {
    return h.p.class(AgentKit.css(styles.status)).children('Cancelled before it finished');
  }
  if (t.state === 'merged') {
    return line(
      h,
      icon(h, { icon: GitMerge, size: 14, color: BlockAgentRunData.DIFF.pr }),
      `Merged as pull request ${t.pr}`,
    );
  }
  const opened = t.state === 'pr';
  return h.p
    .class(AgentKit.css(styles.ready))
    .children(
      h.span
        .class(AgentKit.css(styles.readyMark))
        .children(
          icon(h, { icon: opened ? GitPullRequest : CircleCheck, size: 14 }),
          opened ? `Pull request ${t.pr} open` : 'Ready for review',
        ),
      h.span
        .class(AgentKit.css(styles.counts, kitWeb.tabular))
        .children(
          h.span.style({ color: 'var(--success-fg)' }).children(`+${t.adds}`),
          h.span.style({ color: BlockAgentRunData.DIFF.delInk }).children(`-${t.dels}`),
        ),
      h.span.class(AgentKit.css(styles.quiet)).children(`${t.files} files`),
      h.span.class(AgentKit.css(styles.quiet)).children(`${t.checks} of ${t.checks} checks passed`),
    );
};

const action = (h: H, t: Task) => {
  if (t.state === 'running') {
    return AgentKit.agentButton(h, {
      variant: 'outline',
      height: 9,
      pad: 3,
      ink: true,
      extra: [styles.square],
    })
      .key(`cancel-${t.id}`)
      .attr('aria-label', `Cancel: ${t.title}`)
      .on('click', BlockAgentTasksState.TasksMessage.Cancel({ id: t.id }))
      .children('Cancel');
  }
  if (t.state === 'ready') {
    return AgentKit.agentButton(h, {
      variant: 'primary',
      height: 9,
      pad: 3,
      disabled: t.op !== '',
      extra: [styles.square],
    })
      .key(`pr-${t.id}`)
      .attr('disabled', t.op === '' ? undefined : '')
      .attr('aria-label', `Create pull request: ${t.title}`)
      .on('click', BlockAgentTasksState.TasksMessage.OpenPr({ id: t.id }))
      .children(icon(h, { icon: GitPullRequest, size: 16 }), 'Create pull request');
  }
  if (t.state === 'pr') {
    return AgentKit.agentButton(h, {
      variant: 'outline',
      height: 9,
      pad: 3,
      ink: true,
      disabled: t.op !== '',
      extra: [styles.square],
    })
      .key(`merge-${t.id}`)
      .attr('disabled', t.op === '' ? undefined : '')
      .attr('aria-label', `Merge pull request ${t.pr}`)
      .on('click', BlockAgentTasksState.TasksMessage.Merge({ id: t.id }))
      .children(icon(h, { icon: GitMerge, size: 16 }), 'Merge');
  }
  return null;
};

const steps = (h: H, t: Task) =>
  h.ul
    .attr('aria-label', `Steps for ${t.title}`)
    .class(AgentKit.css(styles.steps))
    .children(
      BlockAgentTasksData.STAGES.slice(1).map((s, i) => {
        const { done, current, todo } = BlockAgentTasksData.stepStatus(t, i);
        let mark;
        if (done && t.state !== 'canceled') {
          mark = icon(h, { icon: Check, size: 14, color: 'var(--success-fg)' });
        } else if (current) {
          mark = AgentKit.spinner(h, 14);
        } else {
          mark = h.span
            .attr('aria-hidden', 'true')
            .class(AgentKit.css(styles.stepDot))
            .children('·');
        }
        let spoken = ', not started';
        if (done) {
          spoken = ', done';
        } else if (current) {
          spoken = ', in progress';
        }
        return h.li
          .key(`step-${t.id}-${i}`)
          .class(AgentKit.css(styles.step, todo && styles.stepTodo, todo && web.stepTodo))
          .children(mark, s.step, h.span.class(AgentKit.srOnly).children(spoken));
      }),
    );

export const taskRow = (h: H, t: Task, expanded: boolean) =>
  h.li
    .key(`task-${t.id}`)
    .class(AgentKit.css(styles.card))
    .children(
      h.div.class(AgentKit.css(styles.cardRow)).children(
        h.button
          .attr('type', 'button')
          .attr('aria-expanded', expanded ? 'true' : 'false')
          .attr('aria-label', `Steps for ${t.title}`)
          .class(AgentKit.css(styles.toggle, web.toggle))
          .on('click', BlockAgentTasksState.TasksMessage.Toggle({ id: t.id }))
          .children(icon(h, { icon: expanded ? ChevronDown : ChevronRight, size: 16 })),
        h.div
          .class(AgentKit.css(styles.copy))
          .children(
            h.p.class(AgentKit.css(styles.title)).children(t.title),
            h.p
              .class(AgentKit.css(styles.meta))
              .children(
                h.span.class(AgentKit.css(styles.mono)).children(t.repo),
                h.span
                  .class(AgentKit.css(styles.branch))
                  .children(icon(h, { icon: GitBranch, size: 12 }), t.branch),
                h.span.children(t.model),
                h.span.class(AgentKit.css(kitWeb.tabular)).children(`${t.age}s`),
              ),
            statusLine(h, t),
          ),
        h.div.class(AgentKit.css(styles.action)).children(action(h, t)),
      ),
      expanded && steps(h, t),
    );
