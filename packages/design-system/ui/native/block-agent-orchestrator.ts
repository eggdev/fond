import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentOrchestratorData from '@repo/design-system/ui/block-agent-orchestrator-data';
import type {
  StepState,
  Work,
  WorkerDef,
} from '@repo/design-system/ui/block-agent-orchestrator-data';
import { defaultOrchestratorBeatMs } from '@repo/design-system/ui/block-agent-orchestrator-options';
import type { AgentOrchestratorOptions } from '@repo/design-system/ui/block-agent-orchestrator-options';
import * as BlockAgentOrchestratorState from '@repo/design-system/ui/block-agent-orchestrator-state';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentOrchestrator } from '@repo/design-system/ui/native/styles/block-agent-orchestrator';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown, LoaderCircle, Play, RotateCw, Sparkles } from 'lucide';

const statusMark = <M>(h: ThemedH<M>, state: Work['state'], color: string) => {
  if (state === 'done') {
    return icon(h, { icon: Check, size: 16, color });
  }
  return state === 'working' ? icon(h, { icon: RotateCw, size: 16, color }) : null;
};

const stepMark = <M>(
  h: ThemedH<M>,
  state: StepState,
  color: string,
  muted: string,
  ring: Parameters<ThemedH<M>['view']['style']>[0],
) => {
  if (state === 'done') {
    return icon(h, { icon: Check, size: 14, color });
  }
  return state === 'now'
    ? icon(h, { icon: LoaderCircle, size: 14, color: muted })
    : h.view.style(ring);
};

const Control = Native.component({
  ...BlockAgentOrchestratorState.orchestratorSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAgentOrchestratorState.orchestratorState,
  view: (h, model) => {
    const { theme } = h.reads;
    const kit = agentKit(theme);
    const s = blockAgentOrchestrator(theme);
    const { phase, works, t } = model;
    const running = BlockAgentOrchestratorData.isLive(phase);
    const planRows =
      phase === 'planning'
        ? Math.min(BlockAgentOrchestratorData.WORKERS.length, Math.round(t * 1.25))
        : BlockAgentOrchestratorData.WORKERS.length;
    const text = (style: Parameters<typeof h.text.style>[0], content: string) =>
      h.text.style(style).children(content);

    const status = () => {
      const label = BlockAgentOrchestratorData.leadStatus(phase, works, t);
      const color = phase === 'done' ? theme.fg : theme.fgMuted;
      const spinner = phase === 'merging' ? LoaderCircle : RotateCw;
      const live = running ? icon(h, { icon: spinner, size: 16, color: theme.fgMuted }) : null;
      const mark =
        phase === 'done' ? icon(h, { icon: Check, size: 16, color: theme.successFg }) : live;
      return h.view
        .style(s.status.view)
        .children(mark, text({ ...s.statusText.text, color }, label));
    };

    const workerRow = (def: WorkerDef, i: number) => {
      const st = works[i];
      if (st === undefined) {
        return null;
      }
      const tone = AgentKit.toneColors[def.tone];
      const open = model.open.includes(i);
      const view = BlockAgentOrchestratorData.workerView(def, st);
      const waiting = st.state === 'waiting';
      return h.view
        .key(`worker-${i}`)
        .style({ ...s.card.view, ...(i > 0 && s.workerGap.view) })
        .children(
          Pressable(h, {
            onPress: BlockAgentOrchestratorState.OrchestratorMessage.Toggle({ index: i }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `${def.name}, ${view.status}`)
            .prop('accessibilityState', { expanded: open })
            .style(s.toggle.view)
            .children(
              h.view
                .style({
                  ...s.badge.view,
                  backgroundColor: waiting ? tone.dim : tone.solid,
                })
                .children(
                  icon(h, {
                    icon: def.icon,
                    size: 16,
                    color: waiting ? theme.fgMuted : '#000000b3',
                  }),
                ),
              h.view.style(s.copy.view).children(
                text(s.name.text, def.name),
                text(s.sub.text, view.sub),
                h.view.style({ flexDirection: 'row', gap: 4, marginTop: 2 }).children(
                  text(s.sub.text, 'Larch 2 mini'),
                  text(s.sub.text, '·'),
                  rollingNumber(h, {
                    key: `w${i}-tok`,
                    text: `${AgentKit.fmt(st.tokens)} tokens`,
                  }).style(s.sub.text),
                  rollingNumber(h, {
                    key: `w${i}-cost`,
                    text: AgentKit.usd(st.tokens * BlockAgentOrchestratorData.WORKER_RATE),
                  }).style(s.sub.text),
                ),
              ),
              statusMark(h, st.state, tone.solid),
              icon(h, {
                icon: ChevronDown,
                size: 16,
                color: theme.fgMuted,
              }),
            ),
          open &&
            h.view
              .prop('accessibilityLabel', `Steps for ${def.name}`)
              .style(s.steps.view)
              .children(
                def.steps.map((label, n) => {
                  const state = view.stepState(n);
                  return h.view
                    .key(`step-${i}-${n}`)
                    .style(s.step.view)
                    .children(
                      stepMark(h, state, tone.solid, theme.fgMuted, s.stepRing.view),
                      text(
                        { ...s.step.text, ...(state === 'next' && s.stepNext.text) },
                        `${label}, ${BlockAgentOrchestratorData.stepWord[state]}`,
                      ),
                    );
                }),
              ),
        );
    };

    return h.view
      .prop('accessibilityLabel', 'Lead and workers')
      .style(kit.surface.view)
      .children(
        h.view.style(s.header.view).children(
          h.view
            .style(kit.headerText.view)
            .children(
              text(kit.title.text, BlockAgentOrchestratorData.GOAL),
              text(
                kit.sub.text,
                `${AgentKit.plural(BlockAgentOrchestratorData.WORKERS.length, 'sub-task')}, up to ${model.limit} ${model.limit === 1 ? 'worker' : 'workers'} at once`,
              ),
            ),
          h.view.style(s.controls.view).children(
            h.view.style(s.limit.view).children(
              text(s.limitLabel.text, 'Workers'),
              InternalAgentKit.pillTabs(h, {
                key: 'orchestrator-workers',
                label: 'Workers at once',
                value: String(model.limit),
                tabs: [1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) })),
                onChange: (v) =>
                  BlockAgentOrchestratorState.OrchestratorMessage.Limit({ value: Number(v) }),
                square: true,
                disabled: running,
              }),
            ),
            running
              ? button(h, {
                  variant: 'outline',
                  onPress: BlockAgentOrchestratorState.OrchestratorMessage.Stop(),
                  label: 'Stop',
                })
                  .key('action')
                  .prop('accessibilityHint', 'Stops the run')
                  .children(InternalAgentKit.stopGlyph(h, theme.fg))
              : button(h, {
                  variant: 'primary',
                  onPress: BlockAgentOrchestratorState.OrchestratorMessage.Start(),
                  label: phase === 'idle' ? 'Run' : 'Run again',
                })
                  .key('action')
                  .children(icon(h, { icon: Play, size: 14, color: theme.onAccent })),
          ),
        ),
        h.view.style(s.body.view).children(
          h.view
            .style(s.leadRow.view)
            .children(
              h.view
                .style(s.lead.view)
                .children(
                  h.view
                    .style(s.leadTile.view)
                    .children(icon(h, { icon: Sparkles, size: 16, color: theme.bg })),
                  text(s.leadName.text, 'Lead agent'),
                  h.view.style(s.chip.view).children(text(s.chip.text, 'Larch 2')),
                  status(),
                ),
              h.view
                .style(s.meters.view)
                .children(
                  text(s.meter.text, `${t}s`),
                  text(s.meter.text, `${AgentKit.fmt(model.leadTokens)} tokens`),
                  text(
                    s.meter.text,
                    AgentKit.usd(model.leadTokens * BlockAgentOrchestratorData.LEAD_RATE),
                  ),
                ),
            ),
          phase === 'idle'
            ? text(
                s.intro.text,
                'Run the goal and the lead writes a plan, then hands each item to a worker.',
              )
            : h.view
                .prop('accessibilityLabel', 'Plan')
                .style(s.plan.view)
                .children(
                  BlockAgentOrchestratorData.WORKERS.slice(0, planRows).map((w, i) =>
                    h.view
                      .key(`plan-${i}`)
                      .style(s.planRow.view)
                      .children(
                        text(s.planNumber.text, String(i + 1)),
                        h.view.style({
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: AgentKit.toneColors[w.tone].solid,
                        }),
                        text({ ...s.planRow.text, flexShrink: 1 }, w.name),
                        works[i]?.state === 'done' &&
                          icon(h, {
                            icon: Check,
                            size: 14,
                            color: AgentKit.toneColors[w.tone].solid,
                          }),
                      ),
                  ),
                ),
          h.view
            .prop('accessibilityLabel', 'Workers')
            .style(s.workers.view)
            .children(BlockAgentOrchestratorData.WORKERS.map(workerRow)),
          (phase === 'merging' || phase === 'done') &&
            h.view
              .prop('accessibilityLabel', 'Merged summary')
              .style(s.summary.view)
              .children(
                h.view
                  .style(s.summaryTitle.view)
                  .children(
                    icon(h, { icon: Sparkles, size: 16, color: theme.accent }),
                    text(s.summaryTitle.text, 'Merged summary'),
                  ),
                text(
                  s.summaryText.text,
                  BlockAgentOrchestratorData.SUMMARY_WORDS.slice(0, model.words).join('') ||
                    'Every worker is done. The lead is merging the results.',
                ),
              ),
        ),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ height: 0, opacity: 0 })
          .children(model.note),
      );
  },
});

/**
 * A lead agent writes a plan, hands each item to a worker, follows up to four
 * workers at once and merges what they return. Every plan, step, token count
 * and the merged summary are canned and advance on Effect sleeps, not timers.
 */
export function agentOrchestrator<M>(h: ThemedH<M>, options: AgentOrchestratorOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultOrchestratorBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
