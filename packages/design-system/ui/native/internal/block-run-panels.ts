import { Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import * as BlockAgentRunData from '@repo/design-system/ui/block-agent-run-data';
import type { Phase } from '@repo/design-system/ui/block-agent-run-data';
import * as BlockAgentRunState from '@repo/design-system/ui/block-agent-run-state';
import type { RunModel } from '@repo/design-system/ui/block-agent-run-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { blockAgentRun } from '@repo/design-system/ui/native/styles/block-agent-run';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, GitPullRequest } from 'lucide';

type H = ThemedH<typeof BlockAgentRunState.RunMessage.Type>;

const lineSign = { add: '+', del: '-', ctx: '' } as const;
const lineWord = { add: 'Added: ', del: 'Removed: ', ctx: '' } as const;
const lineFill = {
  add: BlockAgentRunData.DIFF.addFill,
  del: BlockAgentRunData.DIFF.delFill,
  ctx: undefined,
} as const;

const diffTable = (h: H, model: RunModel) => {
  const s = blockAgentRun(h.reads.theme);
  const file = BlockAgentRunData.FILES[model.file] ?? BlockAgentRunData.FILES[0];
  if (file === undefined) {
    return null;
  }
  return [
    h.text.style({ ...s.path.view, ...s.path.text }).children(file.path),
    h.view
      .prop('accessibilityLabel', `Changes to ${file.path}`)
      .style(s.diff.view)
      .children(
        file.lines.map((l, i) =>
          h.view
            .key(`line-${model.file}-${i}`)
            .prop('accessible', true)
            .prop('accessibilityLabel', `${lineWord[l.kind]}${l.text}`)
            .style({
              ...s.line.view,
              ...(lineFill[l.kind] === undefined ? {} : { backgroundColor: lineFill[l.kind] }),
            })
            .children(
              h.text
                .style({ ...s.diff.text, ...s.lineNumber.text, ...s.lineNumber.view })
                .children(String(l.n)),
              h.text
                .style({ ...s.diff.text, ...s.lineSign.text, ...s.lineSign.view })
                .children(lineSign[l.kind]),
              h.text
                .style({ ...s.diff.text, ...s.lineText.text, ...s.lineText.view })
                .children(l.text === '' ? ' ' : l.text),
            ),
        ),
      ),
  ];
};

const fileTabs = (h: H, model: RunModel) => {
  const s = blockAgentRun(h.reads.theme);
  return h.view
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', 'Changed files')
    .style({ ...s.files.view, flexWrap: 'wrap' })
    .children(
      BlockAgentRunData.FILES.map((f, i) => {
        const on = i === model.file;
        return Pressable(h, {
          onPress: BlockAgentRunState.RunMessage.Pick({ index: i }),
          props: { pressedStyle: { opacity: 0.8 } },
        })
          .key(`file-${i}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', `${f.name}, ${f.adds} added, ${f.dels} removed`)
          .prop('accessibilityState', { checked: on })
          .style({ ...s.file.view, ...(on && s.fileOn.view) })
          .children(
            h.text.style({ ...s.file.text, ...(on && s.fileOn.text) }).children(f.name),
            h.text.style({ ...s.file.text, color: h.reads.theme.successFg }).children(`+${f.adds}`),
            h.text
              .style({ ...s.file.text, color: BlockAgentRunData.DIFF.delInk })
              .children(`-${f.dels}`),
          );
      }),
    );
};

/** The change the agent wants to write, with its diff, and the two answers. */
export const approval = (h: H, model: RunModel) => {
  const s = blockAgentRun(h.reads.theme);
  return h.view
    .key('approval')
    .prop('accessibilityLabel', 'Change to approve')
    .style({ ...s.panel.view, ...s.approval.view })
    .children(
      h.text
        .style({ ...s.ask.text, ...s.ask.view })
        .children(
          h.text.style(s.askLead.text).children('Larch wants to write 2 files.'),
          h.text.style(s.askRest.text).children(' Review the change before it is saved.'),
        ),
      fileTabs(h, model),
      diffTable(h, model),
      h.view.style(s.decide.view).children(
        AgentKit.textButton(h, {
          label: 'Reject',
          variant: 'ghost',
          onPress: BlockAgentRunState.RunMessage.Reject(),
        }).key('reject'),
        AgentKit.textButton(h, {
          label: 'Approve and write',
          variant: 'primary',
          onPress: BlockAgentRunState.RunMessage.Approve(),
        }).key('approve'),
      ),
    );
};

const fact = (
  h: H,
  label: string,
  ...value: ReadonlyArray<Native.NoTextInput<typeof BlockAgentRunState.RunMessage.Type, never>>
) => {
  const s = blockAgentRun(h.reads.theme);
  return h.view
    .style(s.fact.view)
    .children(
      h.text.style(s.factLabel.text).children(label),
      h.view.style(s.factValue.view).children(...value),
    );
};

/** The result of a finished run, and the pull request it can open. */
export const summary = (h: H, model: RunModel) => {
  const { theme } = h.reads;
  const s = blockAgentRun(theme);
  const { pr } = model;
  const value = (color: string, text: string) =>
    h.text.style({ ...s.factValue.text, color }).children(text);
  const pull = () => {
    if (pr === -1) {
      return AgentKit.textButton(h, {
        label: 'Open pull request',
        variant: 'primary',
        icon: GitPullRequest,
        iconColor: theme.onAccent,
        onPress: BlockAgentRunState.RunMessage.OpenPr(),
      }).key('open-pr');
    }
    return pr < 8
      ? AgentKit.textButton(h, {
          label: 'Opening',
          variant: 'primary',
          loading: true,
          onPress: undefined,
        }).key('open-pr')
      : h.view
          .key('open-pr')
          .style(s.prOpen.view)
          .children(
            icon(h, { icon: GitPullRequest, size: 16, color: BlockAgentRunData.DIFF.pr }),
            h.text.style(s.prOpen.text).children('Pull request 612 is open'),
          );
  };
  return h.view
    .key('summary')
    .prop('accessibilityLabel', 'Result')
    .style({ ...s.panel.view, ...s.summary.view })
    .children(
      h.view
        .style(s.facts.view)
        .children(
          fact(h, 'Files changed', value(theme.fg, '2')),
          fact(
            h,
            'Lines',
            value(theme.successFg, '+31'),
            value(BlockAgentRunData.DIFF.delInk, '-4'),
          ),
          fact(
            h,
            'Checks',
            icon(h, { icon: Check, size: 16, color: theme.successFg }),
            value(theme.fg, '18 of 18'),
          ),
        ),
      h.view
        .style(s.foot.view)
        .children(
          h.text
            .style({ ...s.footText.text, ...s.footText.view })
            .children('Ready on branch waitlist-full-days.'),
          pull(),
        ),
    );
};

/** A run that ended without finishing: what was left unwritten, and a way to start again. */
export const stopped = (h: H, phase: Phase, approved: boolean) => {
  const s = blockAgentRun(h.reads.theme);
  return h.view
    .key('stopped')
    .style({ ...s.panel.view, ...s.stopped.view })
    .children(
      h.text
        .style({ ...s.footText.text, ...s.footText.view })
        .children(BlockAgentRunData.stoppedLine(phase, approved)),
      AgentKit.textButton(h, {
        label: 'Start again',
        variant: 'outline',
        onPress: BlockAgentRunState.RunMessage.Restart(),
      }).key('again'),
    );
};
