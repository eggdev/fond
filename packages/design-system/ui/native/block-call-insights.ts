import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockCallInsightsData from '@repo/design-system/ui/block-call-insights-data';
import * as UiBlockCallInsightsOptions from '@repo/design-system/ui/block-call-insights-options';
import type { BlockCallInsightsOptions } from '@repo/design-system/ui/block-call-insights-options';
import * as BlockCallInsightsState from '@repo/design-system/ui/block-call-insights-state';
import type { CallModel } from '@repo/design-system/ui/block-call-insights-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockCallInsightsParts from '@repo/design-system/ui/native/internal/block-call-insights-parts';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { RotateCcw, Sparkles } from 'lucide';

type H = ThemedH<typeof BlockCallInsightsState.CallMessage.Type>;

const summary = (h: H, model: CallModel) => {
  const { theme } = h.reads;
  const st = BlockCallInsightsParts.callStyles(theme);
  const { writing } = model;
  const text = BlockCallInsightsData.SUMMARY_TOKENS.slice(0, model.written).join('');
  const regenerate = writing
    ? AgentKit.iconButton(h, {
        label: 'Stop writing the summary',
        variant: 'ghost',
        px: 6,
        onPress: BlockCallInsightsState.CallMessage.Stopped(),
      })
        .key('regen')
        .children(AgentKit.stopGlyph(h, theme.fgMuted, 10))
    : AgentKit.iconButton(h, {
        label: 'Write the summary again',
        variant: 'ghost',
        px: 6,
        onPress: BlockCallInsightsState.CallMessage.Regenerate(),
      })
        .key('regen')
        .children(icon(h, { icon: RotateCcw, size: 14, color: theme.fgMuted }));
  return h.view.style(st.column.view).children(
    h.view
      .style(st.label.view)
      .children(
        icon(h, { icon: Sparkles, size: 14, color: theme.accent }),
        h.text.style(st.label.text).children('Summary'),
        regenerate,
      ),
    h.text
      .prop('accessibilityLiveRegion', 'polite')
      .style(st.summary.text)
      .children(text, writing ? AgentKit.caret(h) : ''),
  );
};

const steps = (h: H, model: CallModel) => {
  const { theme } = h.reads;
  const st = BlockCallInsightsParts.callStyles(theme);
  const box = checks(theme);
  return h.view.style(st.column.view).children(
    h.view.style(st.label.view).children(h.text.style(st.label.text).children('Next steps')),
    h.view.style(st.steps.view).children(
      BlockCallInsightsData.STEPS.map((s, i) => {
        const checked = model.done[i] === true;
        return Pressable(h, {
          onPress: BlockCallInsightsState.CallMessage.Toggle({ index: i }),
          props: { hitSlop: 6 },
        })
          .key(`step-${i}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'checkbox')
          .prop('accessibilityLabel', `${s.text}, ${s.owner}`)
          .prop('accessibilityState', { checked })
          .style(st.step.view)
          .children(
            h.view
              .style({
                ...box.base.view,
                ...box.box.view,
                ...(checked && box.on.view),
                ...st.stepBox.view,
              })
              .children(
                checked &&
                  icon(h, {
                    size: 16,
                    strokeWidth: 24 / 7,
                    icon: [['path', { d: 'M3.43 10.29l6.86 6.86 10.29-10.29' }]],
                    color: theme.onAccent,
                  }),
              ),
            h.view
              .style(st.stepText.view)
              .children(
                h.text
                  .style({ ...st.stepName.text, ...(checked && st.stepDone.text) })
                  .children(s.text),
                h.text.style(st.owner.text).children(s.owner),
              ),
          );
      }),
    ),
  );
};

const Control = Native.component({
  ...BlockCallInsightsState.callSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockCallInsightsState.callState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const st = BlockCallInsightsParts.callStyles(h.reads.theme);
    return h.view
      .prop('accessibilityLabel', 'Call insights')
      .style(kit.surface.view)
      .children(
        BlockCallInsightsParts.header(h, model),
        h.view
          .style(st.body.view)
          .children(
            BlockCallInsightsParts.talk(h),
            BlockCallInsightsParts.moments(h),
            BlockCallInsightsParts.timeline(h, model),
            BlockCallInsightsParts.quoteCard(h, model),
            h.view.style(st.columns.view).children(summary(h, model), steps(h, model)),
          ),
      );
  },
});

/**
 * Step through the flagged moments of a sales call, play each quote, and tick
 * off next steps to lower the deal risk. Playback is simulated: Effect sleeps
 * advance the position a tenth of a second at a time, and Pause ends them. The
 * summary is canned text that is written a word at a time when it is
 * regenerated, and Stop ends that too.
 */
export function blockCallInsights<M>(h: ThemedH<M>, options: BlockCallInsightsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? UiBlockCallInsightsOptions.defaultCallBeatMs,
      ...(options.writeMs === undefined ? {} : { writeMs: options.writeMs }),
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
