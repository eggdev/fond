import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as ThinkingSteps from '@repo/design-system/ui/native/thinking-steps';
import * as ThinkingTrace from '@repo/design-system/ui/native/thinking-trace';
import * as ThinkingStepsState from '@repo/design-system/ui/thinking-steps-state';

const StepsDemo = Native.component({
  ...ThinkingStepsState.thinkingStepsDemoSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...ThinkingStepsState.thinkingStepsDemoState,
  view: (h, { current }) =>
    h.view.style({ flexDirection: 'column', gap: 24 }).children(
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
          description: h.view.children(
            h.text.children('Drafting the layout from the spec'),
            ThinkingSteps.thinkingStepSources(h, {
              children: ['spec.md', 'tokens.css', 'button.tsx'],
            }),
          ),
        }),
        ThinkingSteps.thinkingStep(h, {
          key: 'save',
          status: ThinkingStepsState.stepStatus(2, current),
          title: 'Saving result',
          description: 'Writing to the project',
          showConnector: false,
        }),
      ),
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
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

export function galleryThinkingTrace<M>(h: ThemedH<M>) {
  return {
    'thinking-steps': () => StepsDemo(h, { key: 'gallery-thinking-steps' }),
    'thinking-trace': () =>
      h.view.style({ flexDirection: 'column', gap: 24 }).children(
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
