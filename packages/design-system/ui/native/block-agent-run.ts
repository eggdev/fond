import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAgentRunData from '@repo/design-system/ui/block-agent-run-data';
import type { Step } from '@repo/design-system/ui/block-agent-run-data';
import { defaultRunBeatMs } from '@repo/design-system/ui/block-agent-run-options';
import type { AgentRunOptions } from '@repo/design-system/ui/block-agent-run-options';
import * as BlockAgentRunState from '@repo/design-system/ui/block-agent-run-state';
import type { RunModel } from '@repo/design-system/ui/block-agent-run-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockRunPanels from '@repo/design-system/ui/native/internal/block-run-panels';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentRun } from '@repo/design-system/ui/native/styles/block-agent-run';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown, ChevronUp, GitBranch, RotateCw } from 'lucide';

type H = ThemedH<typeof BlockAgentRunState.RunMessage.Type>;

const stepRow = (h: H, s: Step, i: number, model: RunModel, live: boolean) => {
  const { theme } = h.reads;
  const st = blockAgentRun(theme);
  const { done, running } = BlockAgentRunData.stepView(i, model.t, live);
  const expanded = model.open.includes(i);
  const io = (label: string, body: string) =>
    h.view.children(
      h.text.style({ ...st.ioLabel.text, ...st.ioLabel.view }).children(label),
      h.text.style({ ...st.ioText.view, ...st.ioText.text }).children(body),
    );
  const name = done ? s.did : s.doing;
  return h.view.key(`step-${i}`).children(
    Pressable(h, {
      onPress: done ? BlockAgentRunState.RunMessage.Toggle({ index: i }) : undefined,
      props: { disabled: !done, pressedStyle: { opacity: 0.8 } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop(
        'accessibilityLabel',
        done
          ? `${name} ${s.detail}, ${BlockAgentRunData.secs(s.dur)}`
          : `${name} ${s.detail}, ${running ? 'Working' : 'Stopped'}`,
      )
      .prop('accessibilityState', { expanded, disabled: !done })
      .style({ ...st.stepButton.view, ...(expanded && st.stepOpen.view) })
      .children(
        icon(h, { icon: s.icon, size: 16, color: theme.fgMuted }),
        h.view
          .style(st.stepBody.view)
          .children(
            h.text.style(st.did.text).children(name),
            h.text.style({ ...st.detail.text, ...st.detail.view }).children(s.detail),
          ),
        done
          ? h.view.style(st.stepEnd.view).children(
              h.text.style(st.duration.text).children(BlockAgentRunData.secs(s.dur)),
              icon(h, { icon: Check, size: 16, color: theme.successFg }),
              icon(h, {
                icon: expanded ? ChevronUp : ChevronDown,
                size: 16,
                color: theme.fgMuted,
              }),
            )
          : h.text.style(st.stepState.text).children(running ? 'Working' : 'Stopped'),
      ),
    expanded &&
      done &&
      h.view.style(st.io.view).children(io('Input', s.input), io('Output', s.output)),
  );
};

const recapRow = (h: H, model: RunModel) => {
  const { theme } = h.reads;
  const st = blockAgentRun(theme);
  const open = model.open.includes(BlockAgentRunData.RECAP);
  return h.view.key('done').children(
    Pressable(h, {
      onPress: BlockAgentRunState.RunMessage.Toggle({ index: BlockAgentRunData.RECAP }),
      props: { pressedStyle: { opacity: 0.8 } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', 'Ran 8 steps in 8s')
      .prop('accessibilityState', { expanded: open })
      .style(st.stepButton.view)
      .children(
        icon(h, { icon: Check, size: 16, color: theme.successFg }),
        h.text.style(st.doneTitle.text).children('Ran 8 steps in 8s'),
        icon(h, { icon: open ? ChevronUp : ChevronDown, size: 16, color: theme.fgMuted }),
      ),
    open &&
      h.view.style(st.recap.view).children(
        BlockAgentRunData.STEPS.map((s, i) =>
          h.text
            .key(`recap-${i}`)
            .style(st.recap.text)
            .children(`${s.did} ${s.detail}, ${BlockAgentRunData.secs(s.dur)}`),
        ),
      ),
  );
};

const Control = Native.component({
  ...BlockAgentRunState.runSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAgentRunState.runState,
  view: (h, model) => {
    const { theme } = h.reads;
    const kit = agentKit(theme);
    const st = blockAgentRun(theme);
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
    let tail = null;
    if (phase === 'waiting') {
      tail = BlockRunPanels.approval(h, model);
    } else if (phase === 'done') {
      tail = BlockRunPanels.summary(h, model);
    } else if (phase === 'stopped' || phase === 'rejected') {
      tail = BlockRunPanels.stopped(h, phase, model.approved);
    }
    return h.view
      .prop('accessibilityLabel', 'Agent run')
      .style({ ...kit.surface.view, ...st.surface.view })
      .children(
        h.view.style(st.header.view).children(
          h.view.style(kit.headerText.view).children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(st.title.text)
              .children('Offer a waitlist when a clinic day is full'),
            h.view.style(st.meta.view).children(
              h.view
                .style(st.branch.view)
                .children(
                  icon(h, { icon: GitBranch, size: 14, color: theme.fgMuted }),
                  h.text
                    .style({ ...st.meta.text, ...st.branch.text })
                    .children('fernhill/booking-web'),
                ),
              h.text.style(st.meta.text).children('Larch 2'),
              h.view
                .prop('accessibilityLiveRegion', 'polite')
                .style(st.state.view)
                .children(
                  h.view.style({
                    ...kit.dot.view,
                    ...kit.dot15.view,
                    backgroundColor: status.dot === '' ? theme.fgMuted : status.dot,
                  }),
                  h.text.style({ ...st.meta.text, ...st.state.text }).children(status.label),
                ),
              h.text.style(st.meta.text).children(`${Math.floor(model.t / 10)}s`),
            ),
          ),
          AgentKit.iconButton(h, {
            label: going ? 'Stop the run' : 'Restart the run',
            variant: 'ghost',
            px: 10,
            onPress: going
              ? BlockAgentRunState.RunMessage.Stop()
              : BlockAgentRunState.RunMessage.Restart(),
          })
            .key('action')
            .children(
              going
                ? AgentKit.stopGlyph(h, theme.fgMuted, 12)
                : icon(h, { icon: RotateCw, size: 16, color: theme.fgMuted }),
            ),
        ),
        h.view.style(st.steps.view).children(rows),
        tail,
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ height: 0, opacity: 0 })
          .children(BlockAgentRunData.runAnnouncement(phase)),
      );
  },
});

/**
 * Follow one agent through a task step by step, open any step, and approve its
 * change before it writes. There is no agent behind it: the steps, their
 * timings and the diff are canned, and the clock advances a tenth of a second
 * at a time on Effect sleeps. Waiting for approval and Stop end it.
 */
export function agentRun<M>(h: ThemedH<M>, options: AgentRunOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultRunBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
