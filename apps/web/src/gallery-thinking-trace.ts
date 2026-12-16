import * as ThinkingStepsState from '@repo/design-system/ui/thinking-steps-state';
import { color, space } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import * as ThinkingSteps from '@repo/design-system/ui/web/thinking-steps';
import * as ThinkingTrace from '@repo/design-system/ui/web/thinking-trace';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: 'calc(var(--spacing) * 95)',
    maxWidth: '100%',
  },
  actions: { display: 'flex', flexDirection: 'row', gap: space[2], color: color.fg },
});

const StepsDemo = Html.component(ThinkingStepsState.thinkingStepsDemoSpec).make({
  ...ThinkingStepsState.thinkingStepsDemoState,
  view: (h, { current }) =>
    h.div.class(stylex.props(layout.column).className).children(
      ThinkingSteps.thinkingSteps(h).children(
        ThinkingSteps.thinkingStep(h, {
          key: 'spec',
          status: ThinkingStepsState.stepStatus(0, current),
          title: 'Reading project spec',
          description: 'Found 12 files in 3 folders',
        }),
        ThinkingSteps.thinkingStep(h, {
          key: 'generate',
          status: ThinkingStepsState.stepStatus(1, current),
          title: 'Generating component',
          description: [
            'Drafting the layout from the spec',
            ThinkingSteps.thinkingStepSources(h, {
              children: [
                h.span.children('spec.md'),
                h.span.children('tokens.css'),
                h.span.children('button.tsx'),
              ],
            }),
          ],
        }),
        ThinkingSteps.thinkingStep(h, {
          key: 'save',
          status: ThinkingStepsState.stepStatus(2, current),
          title: 'Saving result',
          description: 'Writing to the project',
          showConnector: false,
        }),
      ),
      h.div.class(stylex.props(layout.actions).className).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Advance',
          onPress: ThinkingStepsState.ThinkingStepsDemoMessage.Advanced(),
        }).key('advance'),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Reset',
          onPress: ThinkingStepsState.ThinkingStepsDemoMessage.Reset(),
        }).key('reset'),
      ),
    ),
});

export function galleryThinkingTrace<M>(h: Html.H<M>) {
  return {
    'thinking-steps': () => StepsDemo(h, { key: 'gallery-thinking-steps' }),
    'thinking-trace': () =>
      h.div.class(stylex.props(layout.column).className).children(
        ThinkingTrace.thinkingTrace(h, { key: 'steps', variant: 'Steps' }),
        ThinkingTrace.thinkingTrace(h, { key: 'reasoning', variant: 'Reasoning' }),
        ThinkingTrace.thinkingTrace(h, { key: 'search', variant: 'Search' }),
        ThinkingTrace.thinkingTrace(h, { key: 'coding', variant: 'Coding' }),
        ThinkingTrace.thinkingTraceItem(h, {
          title: 'Checked the cone inventory',
          children: '3 SKUs',
        }).key('item'),
      ),
  };
}
