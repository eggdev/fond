import { icon } from '@repo/design-system/ui/native/icon';
import { steps as stepsStyles } from '@repo/design-system/ui/native/styles/steps';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as UiStepsOptions from '@repo/design-system/ui/steps-options';
import type { Step, StepsOptions } from '@repo/design-system/ui/steps-options';
import { Check } from 'lucide';

export function steps<M>(h: ThemedH<M>, options: StepsOptions) {
  const labels = { ...UiStepsOptions.stepsLabels, ...options.labels };
  const horizontal = (options.orientation ?? 'horizontal') === 'horizontal';
  const s = stepsStyles(h.reads.theme);
  return h.view
    .style({ ...s.root.view, ...(horizontal ? {} : s.verticalRoot.view) })
    .prop('accessibilityRole', 'list')
    .prop('accessibilityLabel', labels.list)
    .children(
      options.steps.map((step: Step, index) => {
        const state = UiStepsOptions.stepState(index, options.currentStep);
        const completed = state === 'completed';
        const current = state === 'current';
        const last = index === options.steps.length - 1;
        const markerState = s[state].view;
        const status = UiStepsOptions.stepStateLabel(labels, state);
        return h.view
          .prop('role', 'listitem')
          .prop('accessibilityState', { selected: current })
          .prop(
            'accessibilityLabel',
            `${step.title}${step.description ? `, ${step.description}` : ''}, ${status}`,
          )
          .style({ ...s.item.view, ...(horizontal ? {} : s.verticalItem.view) })
          .children(
            h.view
              .style({
                ...s.markerRow.view,
                ...(horizontal ? {} : s.verticalMarkerRow.view),
                ...(horizontal && !last ? s.markerRowWithConnector.view : {}),
              })
              .children(
                h.view
                  .style({ ...s.marker.view, ...markerState })
                  .prop('accessibilityElementsHidden', true)
                  .children(
                    completed
                      ? icon(h, { icon: Check, size: 16, color: h.reads.theme.onAccent })
                      : h.text
                          .style({
                            color: current ? h.reads.theme.accent : h.reads.theme.fgMuted,
                            fontSize: 14,
                            fontWeight: '500',
                          })
                          .children(String(index + 1)),
                  ),
                horizontal &&
                  !last &&
                  h.view.style({
                    ...s.connector.view,
                    ...(completed ? s.completedConnector.view : {}),
                  }),
              ),
            h.view
              .style({ ...s.content.view, ...(horizontal ? {} : s.verticalContent.view) })
              .children(
                h.text
                  .style({ ...s.title.text, ...(current ? s.currentTitle.text : {}) })
                  .children(step.title),
                step.description !== undefined &&
                  h.text.style(s.description.text).children(step.description),
              ),
            !horizontal &&
              !last &&
              h.view.style({
                ...s.verticalConnector.view,
                ...(completed ? s.completedConnector.view : {}),
              }),
          );
      }),
    );
}
