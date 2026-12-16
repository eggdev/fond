import * as BlockCallInsightsData from '@repo/design-system/ui/block-call-insights-data';
import * as UiBlockCallInsightsOptions from '@repo/design-system/ui/block-call-insights-options';
import type { BlockCallInsightsOptions } from '@repo/design-system/ui/block-call-insights-options';
import * as BlockCallInsightsState from '@repo/design-system/ui/block-call-insights-state';
import type { CallModel } from '@repo/design-system/ui/block-call-insights-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockCallInsights as styles } from '@repo/design-system/ui/styles/block-call-insights';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import * as BlockCallInsightsParts from '@repo/design-system/ui/web/internal/block-call-insights-parts';
import { blockCallInsightsWeb as web } from '@repo/design-system/ui/web/internal/block-call-insights.stylex';
import { Html } from 'effect/ui/html';
import { RotateCcw, Sparkles } from 'lucide';

type H = Html.H<typeof BlockCallInsightsState.CallMessage.Type>;

const summary = (h: H, model: CallModel) => {
  const { writing } = model;
  const text = BlockCallInsightsData.SUMMARY_TOKENS.slice(0, model.written).join('');
  const regenerate = writing
    ? AgentKit.agentButton(h, { variant: 'ghost', height: 6, square: true })
        .key('regen')
        .attr('aria-label', 'Stop writing the summary')
        .on('click', BlockCallInsightsState.CallMessage.Stopped())
        .children(AgentKit.stopGlyph(h, 10))
    : AgentKit.agentButton(h, { variant: 'ghost', height: 6, square: true })
        .key('regen')
        .attr('aria-label', 'Write the summary again')
        .on('click', BlockCallInsightsState.CallMessage.Regenerate())
        .children(icon(h, { icon: RotateCcw, size: 14 }));
  return h.div.class(AgentKit.css(styles.column, web.column)).children(
    h.div.class(AgentKit.css(styles.label)).children(
      icon(h, {
        icon: Sparkles,
        size: 14,
        color: 'var(--accent)',
        className: AgentKit.css(kitWeb.noShrink, writing && model.written === 0 && kitWeb.pulse),
      }),
      'Summary',
      regenerate,
    ),
    h.p
      .attr('aria-live', 'polite')
      .class(AgentKit.css(styles.summary))
      .children(text, writing ? AgentKit.caret(h) : ''),
  );
};

const steps = (h: H, model: CallModel) =>
  h.div.class(AgentKit.css(styles.column, web.column)).children(
    h.p.class(AgentKit.css(styles.label)).children('Next steps'),
    h.ul.class(AgentKit.css(styles.steps, web.list)).children(
      BlockCallInsightsData.STEPS.map((s, i) => {
        const checked = model.done[i] === true;
        return h.li
          .key(`step-${i}`)
          .class(AgentKit.css(styles.step))
          .children(
            WebCheckbox.checkbox(h, {
              key: `step-${i}`,
              id: `call-step-${i}`,
              checked,
              className: AgentKit.css(styles.stepBox),
              onCheckedChange: () => BlockCallInsightsState.CallMessage.Toggle({ index: i }),
            }),
            h.label
              .attr('for', `call-step-${i}`)
              .class(AgentKit.css(styles.stepText, web.stepLabel))
              .children(
                h.span
                  .class(
                    AgentKit.css(
                      styles.stepName,
                      web.stepName,
                      web.block,
                      checked && styles.stepDone,
                    ),
                  )
                  .children(s.text),
                h.span.class(AgentKit.css(styles.owner, web.block)).children(s.owner),
              ),
          );
      }),
    ),
  );

const Control = Html.component(BlockCallInsightsState.callSpec).make({
  ...BlockCallInsightsState.callState,
  view: (h, model) => {
    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && BlockCallInsightsState.callView(model).going
        ? BlockCallInsightsState.CallMessage.Stopped()
        : undefined;
    return h.section
      .attr('aria-label', 'Call insights')
      .class(AgentKit.css(kit.surface), h.props.className)
      .on('keydown', escape, { preventDefault: false })
      .children(
        BlockCallInsightsParts.header(h, model),
        h.div
          .class(AgentKit.css(styles.body))
          .children(
            BlockCallInsightsParts.talk(h),
            BlockCallInsightsParts.moments(h),
            BlockCallInsightsParts.timeline(h, model),
            BlockCallInsightsParts.quoteCard(h, model),
            h.div.class(AgentKit.css(styles.columns)).children(summary(h, model), steps(h, model)),
          ),
      );
  },
});

/**
 * Step through the flagged moments of a sales call, play each quote, and tick
 * off next steps to lower the deal risk. Playback is simulated: Effect sleeps
 * advance the position a tenth of a second at a time, and Pause or Escape ends
 * them. The summary is canned text that is written a word at a time when it is
 * regenerated, and Stop ends that too.
 */
export function blockCallInsights<M>(h: Html.H<M>, options: BlockCallInsightsOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? UiBlockCallInsightsOptions.defaultCallBeatMs,
      ...(options.writeMs === undefined ? {} : { writeMs: options.writeMs }),
      reducedMotion,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
