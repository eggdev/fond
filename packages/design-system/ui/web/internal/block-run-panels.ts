import * as BlockAgentRunData from '@repo/design-system/ui/block-agent-run-data';
import type { Phase } from '@repo/design-system/ui/block-agent-run-data';
import * as BlockAgentRunState from '@repo/design-system/ui/block-agent-run-state';
import type { RunModel } from '@repo/design-system/ui/block-agent-run-state';
import { blockAgentRun as styles } from '@repo/design-system/ui/styles/block-agent-run';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { blockAgentRunWeb as web } from '@repo/design-system/ui/web/internal/block-agent-run.stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Check, GitPullRequest, RotateCw } from 'lucide';

type Msg = typeof BlockAgentRunState.RunMessage.Type;
type H = Html.H<Msg>;

const lineSign = { add: '+', del: '-', ctx: '' } as const;
const lineWord = { add: 'Added: ', del: 'Removed: ', ctx: '' } as const;
const lineFill = {
  add: BlockAgentRunData.DIFF.addFill,
  del: BlockAgentRunData.DIFF.delFill,
  ctx: undefined,
} as const;

const diffTable = (h: H, model: RunModel) => {
  const file = BlockAgentRunData.FILES[model.file] ?? BlockAgentRunData.FILES[0];
  if (file === undefined) {
    return null;
  }
  return [
    h.p.class(AgentKit.css(styles.path)).children(file.path),
    h.div
      .attr('role', 'table')
      .attr('aria-label', `Changes to ${file.path}`)
      .class(AgentKit.css(styles.diff))
      .children(
        file.lines.map((l, i) =>
          h.div
            .key(`line-${model.file}-${i}`)
            .attr('role', 'row')
            .class(AgentKit.css(styles.line))
            .style(lineFill[l.kind] === undefined ? {} : { backgroundColor: lineFill[l.kind] })
            .children(
              h.span.class(AgentKit.css(styles.lineNumber, web.unselectable)).children(String(l.n)),
              h.span
                .attr('aria-hidden', 'true')
                .class(AgentKit.css(styles.lineSign, web.unselectable))
                .children(lineSign[l.kind]),
              h.span.class(AgentKit.srOnly).children(lineWord[l.kind]),
              h.span
                .class(AgentKit.css(styles.lineText, web.noWrap))
                .children(l.text === '' ? ' ' : l.text),
            ),
        ),
      ),
  ];
};

const fileTabs = (h: H, model: RunModel) =>
  h.div
    .attr('role', 'radiogroup')
    .attr('aria-label', 'Changed files')
    .class(AgentKit.css(styles.files))
    .children(
      BlockAgentRunData.FILES.map((f, i) => {
        const on = i === model.file;
        return h.label
          .key(`file-${i}`)
          .class(AgentKit.css(styles.file, web.file, on && styles.fileOn, on && web.fileOn))
          .children(
            h.input
              .attr('type', 'radio')
              .attr('name', 'agent-run-file')
              .attr('value', f.name)
              .class(AgentKit.srOnly)
              .checked(on)
              .on('change', () => BlockAgentRunState.RunMessage.Pick({ index: i })),
            f.name,
            h.span.style({ color: BlockAgentRunData.DIFF.addInk }).children(`+${f.adds}`),
            h.span.style({ color: BlockAgentRunData.DIFF.delInk }).children(`-${f.dels}`),
          );
      }),
    );

/** The change the agent wants to write, with its diff, and the two answers. */
export const approval = (h: H, model: RunModel) =>
  h.section
    .key('approval')
    .attr('aria-label', 'Change to approve')
    .class(AgentKit.css(styles.panel, web.panel, styles.approval))
    .children(
      h.p
        .class(AgentKit.css(styles.ask))
        .children(
          h.span.class(AgentKit.css(styles.askLead)).children('Larch wants to write 2 files.'),
          h.span
            .class(AgentKit.css(styles.askRest))
            .children(' Review the change before it is saved.'),
        ),
      fileTabs(h, model),
      diffTable(h, model),
      h.div.class(AgentKit.css(styles.decide)).children(
        AgentKit.agentButton(h, {
          variant: 'ghost',
          height: 9,
          pad: 3,
          ink: true,
          extra: [styles.square],
        })
          .key('reject')
          .on('click', BlockAgentRunState.RunMessage.Reject())
          .children('Reject'),
        AgentKit.agentButton(h, { variant: 'primary', height: 9, pad: 3, extra: [styles.square] })
          .key('approve')
          .on('click', BlockAgentRunState.RunMessage.Approve())
          .children('Approve and write'),
      ),
    );

const fact = (h: H, label: string, ...value: ReadonlyArray<View.Content<Msg> | string>) =>
  h.div
    .class(AgentKit.css(styles.fact))
    .children(
      h.dt.class(AgentKit.css(styles.factLabel)).children(label),
      h.dd.class(AgentKit.css(styles.factValue, kitWeb.tabular)).children(...value),
    );

/** The result of a finished run, and the pull request it can open. */
export const summary = (h: H, model: RunModel) => {
  const { pr } = model;
  const action =
    pr === -1
      ? AgentKit.agentButton(h, { variant: 'primary', height: 9, pad: 3, extra: [styles.square] })
          .key('open-pr')
          .on('click', BlockAgentRunState.RunMessage.OpenPr())
          .children(icon(h, { icon: GitPullRequest, size: 16 }), 'Open pull request')
      : null;
  const opening =
    pr >= 0 && pr < 8
      ? AgentKit.agentButton(h, {
          variant: 'primary',
          height: 9,
          pad: 3,
          disabled: true,
          extra: [styles.square],
        })
          .key('open-pr')
          .attr('disabled', '')
          .children(
            icon(h, { icon: RotateCw, size: 16, className: AgentKit.css(kitWeb.spin) }),
            'Opening',
          )
      : null;
  const open =
    pr >= 8
      ? h.span
          .key('open-pr')
          .class(AgentKit.css(styles.prOpen))
          .children(
            icon(h, { icon: GitPullRequest, size: 16, color: BlockAgentRunData.DIFF.pr }),
            'Pull request 612 is open',
          )
      : null;
  return h.section
    .key('summary')
    .attr('aria-label', 'Result')
    .class(AgentKit.css(styles.panel, web.panel, styles.summary))
    .children(
      h.dl
        .class(AgentKit.css(styles.facts))
        .children(
          fact(h, 'Files changed', '2'),
          fact(
            h,
            'Lines',
            h.span.style({ color: BlockAgentRunData.DIFF.addInk }).children('+31'),
            ' ',
            h.span.style({ color: BlockAgentRunData.DIFF.delInk }).children('-4'),
          ),
          fact(
            h,
            'Checks',
            icon(h, { icon: Check, size: 16, color: BlockAgentRunData.DIFF.addInk }),
            '18 of 18',
          ),
        ),
      h.div
        .class(AgentKit.css(styles.foot))
        .children(
          h.p.class(AgentKit.css(styles.footText)).children('Ready on branch waitlist-full-days.'),
          action ?? opening ?? open,
        ),
    );
};

/** A run that ended without finishing: what was left unwritten, and a way to start again. */
export const stopped = (h: H, phase: Phase, approved: boolean) =>
  h.div
    .key('stopped')
    .class(AgentKit.css(styles.panel, web.panel, styles.stopped))
    .children(
      h.p
        .class(AgentKit.css(styles.footText))
        .children(BlockAgentRunData.stoppedLine(phase, approved)),
      AgentKit.agentButton(h, {
        variant: 'outline',
        height: 9,
        pad: 3,
        ink: true,
        extra: [styles.square],
      })
        .key('again')
        .on('click', BlockAgentRunState.RunMessage.Restart())
        .children('Start again'),
    );
