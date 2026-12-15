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
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentOrchestrator as styles } from '@repo/design-system/ui/styles/block-agent-orchestrator';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { blockAgentOrchestratorWeb as web } from '@repo/design-system/ui/web/internal/block-agent-orchestrator.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, LoaderCircle, Play, RotateCw, Sparkles } from 'lucide';

const spinClass = InternalAgentKit.css(kitWeb.spin);

const statusMark = <M>(h: Html.H<M>, state: Work['state'], color: string) => {
  if (state === 'done') {
    return icon(h, { icon: Check, size: 16, color });
  }
  return state === 'working'
    ? icon(h, { icon: RotateCw, size: 16, color, className: spinClass })
    : null;
};

const stepMark = <M>(h: Html.H<M>, state: StepState, color: string) => {
  if (state === 'done') {
    return icon(h, { icon: Check, size: 14, color });
  }
  return state === 'now'
    ? icon(h, { icon: LoaderCircle, size: 14, color: 'var(--fg-muted)', className: spinClass })
    : h.span.attr('aria-hidden', 'true').class(InternalAgentKit.css(styles.stepRing));
};

const Control = Html.component(BlockAgentOrchestratorState.orchestratorSpec).make({
  ...BlockAgentOrchestratorState.orchestratorState,
  view: (h, model) => {
    const { phase, works, t } = model;
    const running = BlockAgentOrchestratorData.isLive(phase);
    const planRows =
      phase === 'planning'
        ? Math.min(BlockAgentOrchestratorData.WORKERS.length, Math.round(model.t * 1.25))
        : BlockAgentOrchestratorData.WORKERS.length;
    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && running
        ? BlockAgentOrchestratorState.OrchestratorMessage.Stop()
        : undefined;

    const status = () => {
      const label = BlockAgentOrchestratorData.leadStatus(phase, works, t);
      if (phase === 'idle' || phase === 'stopped') {
        return h.span.class(InternalAgentKit.css(styles.statusText)).children(label);
      }
      if (phase === 'done') {
        return h.span
          .class(InternalAgentKit.css(styles.status, styles.statusText, styles.statusDone))
          .children(icon(h, { icon: Check, size: 16, color: 'var(--success-fg)' }), label);
      }
      return h.span.class(InternalAgentKit.css(styles.status, styles.statusText)).children(
        icon(h, {
          icon: phase === 'merging' ? LoaderCircle : RotateCw,
          size: 16,
          color: 'currentColor',
          className: spinClass,
        }),
        label,
      );
    };

    const planList = h.ol
      .key('plan')
      .attr('aria-label', 'Plan')
      .class(InternalAgentKit.css(styles.plan))
      .children(
        BlockAgentOrchestratorData.WORKERS.slice(0, planRows).map((w, i) => {
          const st = works[i];
          return h.li
            .key(`plan-${i}`)
            .class(InternalAgentKit.css(styles.planRow))
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(InternalAgentKit.css(styles.planNumber, kitWeb.tabular))
                .children(String(i + 1)),
              h.span
                .attr('aria-hidden', 'true')
                .class(InternalAgentKit.css(kit.dot, kit.dot2))
                .style({ backgroundColor: AgentKit.toneColors[w.tone].solid }),
              h.span.class(InternalAgentKit.css(styles.planName, kitWeb.truncate)).children(w.name),
              st?.state === 'done' &&
                icon(h, {
                  icon: Check,
                  size: 14,
                  color: AgentKit.toneColors[w.tone].solid,
                  className: InternalAgentKit.css(styles.planDone),
                }).key(`plan-done-${i}`),
            );
        }),
      );

    const workerRow = (def: WorkerDef, i: number) => {
      const st = works[i];
      if (st === undefined) {
        return null;
      }
      const tone = AgentKit.toneColors[def.tone];
      const open = model.open.includes(i);
      const view = BlockAgentOrchestratorData.workerView(def, st);
      const last = i === BlockAgentOrchestratorData.WORKERS.length - 1;
      const waiting = st.state === 'waiting';
      return h.li
        .key(`worker-${i}`)
        .class(InternalAgentKit.css(styles.worker, i > 0 && styles.workerGap))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(
              InternalAgentKit.css(
                styles.rail,
                i === 0 ? styles.railFirst : styles.railNext,
                last ? styles.railLast : styles.railMid,
              ),
            ),
          h.span
            .attr('aria-hidden', 'true')
            .class(InternalAgentKit.css(styles.branch, web.branch))
            .style(waiting ? {} : { backgroundColor: tone.solid }),
          st.state === 'working' &&
            h.span
              .key(`dot-${i}`)
              .attr('aria-hidden', 'true')
              .class(InternalAgentKit.css(styles.pulse, kit.dot, kitWeb.pulse))
              .style({ backgroundColor: tone.solid }),
          h.div.class(InternalAgentKit.css(styles.card, web.card)).children(
            h.button
              .attr('type', 'button')
              .attr('aria-expanded', open ? 'true' : 'false')
              .attr('aria-controls', `worker-detail-${i}`)
              .class(InternalAgentKit.css(styles.toggle, web.toggle))
              .on('click', BlockAgentOrchestratorState.OrchestratorMessage.Toggle({ index: i }))
              .on('keydown', escape, { preventDefault: false })
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(
                    InternalAgentKit.css(
                      styles.badge,
                      web.badge,
                      waiting && styles.badgeIdle,
                      waiting && web.badgeIdle,
                    ),
                  )
                  .style({
                    backgroundColor: waiting ? tone.dim : tone.solid,
                    ...(waiting ? {} : { color: '#000000b3' }),
                  })
                  .children(icon(h, { icon: def.icon, size: 16 })),
                h.span
                  .class(InternalAgentKit.css(styles.copy))
                  .children(
                    h.span
                      .class(InternalAgentKit.css(styles.name, web.block, kitWeb.truncate))
                      .children(
                        def.name,
                        h.span.class(InternalAgentKit.srOnly).children(`, ${view.status}`),
                      ),
                    h.span
                      .class(InternalAgentKit.css(styles.sub, web.block, kitWeb.truncate))
                      .children(view.sub),
                  ),
                h.span.class(InternalAgentKit.css(styles.figures)).children(
                  h.span.class(InternalAgentKit.css(web.block)).children('Larch 2 mini'),
                  h.span.class(InternalAgentKit.css(web.block, styles.figureGap)).children(
                    rollingNumber(h, { key: `w${i}-tok`, text: AgentKit.fmt(st.tokens) }),
                    ' tokens, ',
                    rollingNumber(h, {
                      key: `w${i}-cost`,
                      text: AgentKit.usd(st.tokens * BlockAgentOrchestratorData.WORKER_RATE),
                    }),
                  ),
                ),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(InternalAgentKit.css(styles.mark))
                  .children(statusMark(h, st.state, tone.solid)),
                icon(h, {
                  icon: ChevronDown,
                  size: 16,
                  color: 'var(--fg-muted)',
                  className: InternalAgentKit.css(web.chevron, open && web.chevronOpen),
                }),
              ),
            open &&
              h.ol
                .attr('id', `worker-detail-${i}`)
                .attr('aria-label', `Steps for ${def.name}`)
                .class(InternalAgentKit.css(styles.steps))
                .children(
                  def.steps.map((label, s) => {
                    const state = view.stepState(s);
                    return h.li
                      .key(`step-${i}-${s}`)
                      .class(InternalAgentKit.css(styles.step, state === 'next' && styles.stepNext))
                      .children(
                        stepMark(h, state, tone.solid),
                        label,
                        h.span
                          .class(InternalAgentKit.srOnly)
                          .children(`, ${BlockAgentOrchestratorData.stepWord[state]}`),
                      );
                  }),
                ),
          ),
        );
    };

    const summary =
      phase === 'merging' || phase === 'done'
        ? h.section
            .key('summary')
            .attr('aria-label', 'Merged summary')
            .class(InternalAgentKit.css(styles.summary))
            .children(
              h.h3
                .class(InternalAgentKit.css(styles.summaryTitle))
                .children(
                  icon(h, { icon: Sparkles, size: 16, color: 'var(--accent)' }),
                  'Merged summary',
                ),
              h.p
                .class(InternalAgentKit.css(styles.summaryText))
                .children(
                  BlockAgentOrchestratorData.SUMMARY_WORDS.slice(0, model.words).join(''),
                  phase === 'merging' &&
                    model.words === 0 &&
                    h.span
                      .class(InternalAgentKit.css(styles.summaryWait))
                      .children('Every worker is done. The lead is merging the results.'),
                ),
            )
        : null;

    return h.section
      .class(InternalAgentKit.css(kit.surface), h.props.className)
      .attr('aria-label', 'Lead and workers')
      .on('keydown', escape, { preventDefault: false })
      .children(
        h.div.class(InternalAgentKit.css(styles.header)).children(
          h.div
            .class(InternalAgentKit.css(kit.headerText))
            .children(
              h.h2
                .class(InternalAgentKit.css(kit.title, kitWeb.title))
                .children(BlockAgentOrchestratorData.GOAL),
              h.p
                .class(InternalAgentKit.css(kit.sub))
                .children(
                  `${AgentKit.plural(BlockAgentOrchestratorData.WORKERS.length, 'sub-task')}, up to ${model.limit} ${model.limit === 1 ? 'worker' : 'workers'} at once`,
                ),
            ),
          h.div.class(InternalAgentKit.css(styles.controls)).children(
            h.div.class(InternalAgentKit.css(styles.limit)).children(
              h.span.class(InternalAgentKit.css(styles.limitLabel)).children('Workers'),
              InternalAgentKit.pillTabs(h, {
                key: 'orchestrator-workers',
                label: 'Workers at once',
                value: String(model.limit),
                tabs: [1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) })),
                onChange: (v) =>
                  BlockAgentOrchestratorState.OrchestratorMessage.Limit({ value: Number(v) }),
                bar: styles.tabGap,
                pill: [kit.pillSquare],
                disabled: running,
              }),
            ),
            running
              ? InternalAgentKit.agentButton(h, {
                  variant: 'outline',
                  height: 9,
                  pad: 4,
                  extra: [],
                })
                  .key('action')
                  .attr('title', 'Stop (Escape)')
                  .on('click', BlockAgentOrchestratorState.OrchestratorMessage.Stop())
                  .on('keydown', escape, { preventDefault: false })
                  .children(InternalAgentKit.stopGlyph(h, 10), 'Stop')
              : InternalAgentKit.agentButton(h, { variant: 'primary', height: 9, pad: 4 })
                  .key('action')
                  .on('click', BlockAgentOrchestratorState.OrchestratorMessage.Start())
                  .children(
                    icon(h, { icon: Play, size: 14 }),
                    phase === 'idle' ? 'Run' : 'Run again',
                  ),
          ),
        ),
        h.div.class(InternalAgentKit.css(styles.body)).children(
          h.div.class(InternalAgentKit.css(styles.leadRow)).children(
            h.div.class(InternalAgentKit.css(styles.lead)).children(
              h.span
                .attr('aria-hidden', 'true')
                .class(InternalAgentKit.css(styles.leadTile))
                .children(icon(h, { icon: Sparkles, size: 16 })),
              h.span.class(InternalAgentKit.css(styles.leadName)).children('Lead agent'),
              h.span.class(InternalAgentKit.css(styles.chip)).children('Larch 2'),
              status(),
            ),
            h.div.class(InternalAgentKit.css(styles.meters)).children(
              h.span.class(InternalAgentKit.css(styles.meter)).children(`${model.t}s`),
              h.span
                .class(InternalAgentKit.css(styles.meter, styles.meterTokens))
                .children(
                  rollingNumber(h, { key: 'lead-tok', text: AgentKit.fmt(model.leadTokens) }),
                  ' tokens',
                ),
              h.span.class(InternalAgentKit.css(styles.meter)).children(
                rollingNumber(h, {
                  key: 'lead-cost',
                  text: AgentKit.usd(model.leadTokens * BlockAgentOrchestratorData.LEAD_RATE),
                }),
              ),
            ),
          ),
          phase === 'idle'
            ? h.p
                .key('intro')
                .class(InternalAgentKit.css(styles.intro))
                .children(
                  'Run the goal and the lead writes a plan, then hands each item to a worker.',
                )
            : planList,
          h.ol
            .attr('aria-label', 'Workers')
            .class(InternalAgentKit.css(styles.workers))
            .children(BlockAgentOrchestratorData.WORKERS.map(workerRow)),
          summary,
        ),
        h.p.attr('role', 'status').class(InternalAgentKit.srOnly).children(model.note),
      );
  },
});

/**
 * A lead agent writes a plan, hands each item to a worker, follows up to four
 * workers at once and merges what they return. Every plan, step, token count
 * and the merged summary are canned and advance on Effect sleeps, not timers.
 */
export function agentOrchestrator<M>(h: Html.H<M>, options: AgentOrchestratorOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultOrchestratorBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
