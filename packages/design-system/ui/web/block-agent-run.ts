import * as BlockAgentRunData from '@repo/design-system/ui/block-agent-run-data';
import type { Step } from '@repo/design-system/ui/block-agent-run-data';
import { defaultRunBeatMs } from '@repo/design-system/ui/block-agent-run-options';
import type { AgentRunOptions } from '@repo/design-system/ui/block-agent-run-options';
import * as BlockAgentRunState from '@repo/design-system/ui/block-agent-run-state';
import type { RunModel } from '@repo/design-system/ui/block-agent-run-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentRun as styles } from '@repo/design-system/ui/styles/block-agent-run';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { FocusMover } from '@repo/design-system/ui/web/internal/block-agent-gallery-focus';
import { blockAgentRunWeb as web } from '@repo/design-system/ui/web/internal/block-agent-run.stylex';
import * as BlockRunPanels from '@repo/design-system/ui/web/internal/block-run-panels';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, ChevronUp, GitBranch, RotateCw } from 'lucide';

type H = Html.H<typeof BlockAgentRunState.RunMessage.Type>;

const caret = (open: boolean) => (open ? ChevronUp : ChevronDown);

const stepRow = (h: H, s: Step, i: number, model: RunModel, live: boolean) => {
  const { done, running } = BlockAgentRunData.stepView(i, model.t, live);
  const expanded = model.open.includes(i);
  const io = (label: string, body: string) =>
    h.div.children(
      h.p.class(AgentKit.css(styles.ioLabel)).children(label),
      h.pre.class(AgentKit.css(styles.ioText, web.wrap)).children(body),
    );
  return h.li.key(`step-${i}`).children(
    h.button
      .attr('type', 'button')
      .attr('aria-expanded', expanded ? 'true' : 'false')
      .attr('disabled', done ? undefined : '')
      .class(
        AgentKit.css(
          styles.stepButton,
          web.stepButton,
          expanded && styles.stepOpen,
          expanded && web.stepOpen,
          !done && web.stepLocked,
        ),
      )
      .on('click', BlockAgentRunState.RunMessage.Toggle({ index: i }))
      .children(
        icon(h, {
          icon: s.icon,
          size: 16,
          color: 'var(--fg-muted)',
          className: AgentKit.css(kitWeb.noShrink),
        }),
        h.span
          .class(AgentKit.css(styles.stepBody))
          .children(
            h.span.class(AgentKit.css(styles.did)).children(done ? s.did : s.doing),
            h.span.class(AgentKit.css(styles.detail, kitWeb.truncate)).children(s.detail),
          ),
        done
          ? h.span
              .class(AgentKit.css(styles.stepEnd))
              .children(
                h.span
                  .class(AgentKit.css(styles.duration, kitWeb.tabular))
                  .children(BlockAgentRunData.secs(s.dur)),
                icon(h, { icon: Check, size: 16, color: 'var(--success-fg)' }),
                icon(h, { icon: caret(expanded), size: 16, color: 'var(--fg-muted)' }),
              )
          : h.span.class(AgentKit.css(styles.stepState)).children(running ? 'Working' : 'Stopped'),
      ),
    expanded &&
      done &&
      h.div.class(AgentKit.css(styles.io)).children(io('Input', s.input), io('Output', s.output)),
  );
};

const recapRow = (h: H, model: RunModel) => {
  const open = model.open.includes(BlockAgentRunData.RECAP);
  return h.li.key('done').children(
    h.button
      .attr('type', 'button')
      .attr('aria-expanded', open ? 'true' : 'false')
      .class(AgentKit.css(styles.stepButton, web.stepButton))
      .on('click', BlockAgentRunState.RunMessage.Toggle({ index: BlockAgentRunData.RECAP }))
      .children(
        icon(h, {
          icon: Check,
          size: 16,
          color: 'var(--success-fg)',
          className: AgentKit.css(kitWeb.noShrink),
        }),
        h.span.class(AgentKit.css(styles.doneTitle)).children('Ran 8 steps in 8s'),
        icon(h, { icon: caret(open), size: 16, color: 'var(--fg-muted)' }),
      ),
    open &&
      h.ol
        .class(AgentKit.css(styles.recap))
        .children(
          BlockAgentRunData.STEPS.map((s, i) =>
            h.li
              .key(`recap-${i}`)
              .children(`${s.did} ${s.detail}, ${BlockAgentRunData.secs(s.dur)}`),
          ),
        ),
  );
};

const Control = Html.component(BlockAgentRunState.runSpec).make({
  ...BlockAgentRunState.runState,
  view: (h, model) => {
    const { phase } = model;
    const live = BlockAgentRunData.isLive(phase);
    const going = live || phase === 'waiting';
    const status = BlockAgentRunData.STATUS[phase];
    const rows =
      phase === 'done'
        ? [recapRow(h, model)]
        : BlockAgentRunData.visibleSteps(model.approved, live, model.t).map(({ s, i }) =>
            stepRow(h, s, i, model, live),
          );
    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && going ? BlockAgentRunState.RunMessage.Stop() : undefined;
    let tail = null;
    if (phase === 'waiting') {
      tail = BlockRunPanels.approval(h, model);
    } else if (phase === 'done') {
      tail = BlockRunPanels.summary(h, model);
    } else if (phase === 'stopped' || phase === 'rejected') {
      tail = BlockRunPanels.stopped(h, phase, model.approved);
    }
    return h.section
      .class(AgentKit.css(kit.surface, styles.surface), h.props.className)
      .attr('aria-label', 'Agent run')
      .on('keydown', escape, { preventDefault: false })
      .children(
        h.div
          .class(AgentKit.css(styles.header))
          .onMount(FocusMover({ seq: model.run - 1, target: 'action' }))
          .children(
            h.div.class(AgentKit.css(kit.headerText)).children(
              h.h2
                .class(AgentKit.css(styles.title, web.title))
                .children('Offer a waitlist when a clinic day is full'),
              h.p.class(AgentKit.css(styles.meta)).children(
                h.span
                  .class(AgentKit.css(styles.branch))
                  .children(icon(h, { icon: GitBranch, size: 14 }), 'fernhill/booking-web'),
                h.span.children('Larch 2'),
                h.span
                  .class(AgentKit.css(styles.state))
                  .attr('aria-live', 'polite')
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(AgentKit.css(kit.dot, kit.dot15))
                      .style({
                        backgroundColor: status.dot === '' ? 'var(--fg-muted)' : status.dot,
                      }),
                    status.label,
                  ),
                h.span.class(AgentKit.css(kitWeb.tabular)).children(`${Math.floor(model.t / 10)}s`),
              ),
            ),
            AgentKit.agentButton(h, {
              variant: 'ghost',
              height: 9,
              square: true,
              extra: [styles.action, styles.square],
            })
              .key('action')
              .attr('data-focus', 'action')
              .attr('aria-label', going ? 'Stop the run' : 'Restart the run')
              .attr('title', going ? 'Stop (Escape)' : 'Restart the run')
              .on(
                'click',
                going
                  ? BlockAgentRunState.RunMessage.Stop()
                  : BlockAgentRunState.RunMessage.Restart(),
              )
              .children(going ? AgentKit.stopGlyph(h, 12) : icon(h, { icon: RotateCw, size: 16 })),
          ),
        h.ol.class(AgentKit.css(styles.steps)).children(rows),
        tail,
        h.p
          .attr('role', 'status')
          .class(AgentKit.srOnly)
          .children(BlockAgentRunData.runAnnouncement(phase)),
      );
  },
});

/**
 * Follow one agent through a task step by step, open any step, and approve its
 * change before it writes. There is no agent behind it: the steps, their
 * timings and the diff are canned, and the clock advances a tenth of a second
 * at a time on Effect sleeps. Waiting for approval, Stop and Escape end it.
 */
export function agentRun<M>(h: Html.H<M>, options: AgentRunOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultRunBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
