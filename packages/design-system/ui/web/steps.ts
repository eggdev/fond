import * as UiStepsOptions from '@repo/design-system/ui/steps-options';
import type { Step, StepsOptions } from '@repo/design-system/ui/steps-options';
import { steps as stepsStyles } from '@repo/design-system/ui/styles/steps';
import { icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const checkIcon = [['path', { d: 'M20 6 9 17l-5-5' }]] as const;

export function steps<M>(h: Html.H<M>, options: StepsOptions) {
  const horizontal = (options.orientation ?? 'horizontal') === 'horizontal';
  const labels = { ...UiStepsOptions.stepsLabels, ...options.labels };
  return h.div
    .class(
      stylex.props(stepsStyles.root, horizontal ? null : stepsStyles.verticalRoot).className,
      options.className,
    )
    .attrs({
      role: 'list',
      'aria-label': labels.list,
      'data-orientation': horizontal ? 'horizontal' : 'vertical',
    })
    .children(
      options.steps.map((step: Step, index) => {
        const state = UiStepsOptions.stepState(index, options.currentStep);
        const completed = state === 'completed';
        const current = state === 'current';
        const last = index === options.steps.length - 1;
        const markerState = stepsStyles[state];
        return h.div
          .key(String(index))
          .class(
            stylex.props(stepsStyles.item, horizontal ? null : stepsStyles.verticalItem).className,
          )
          .attrs({
            role: 'listitem',
            'aria-current': current ? 'step' : undefined,
            'data-state': state,
          })
          .children(
            h.div
              .class(
                stylex.props(
                  stepsStyles.markerRow,
                  horizontal ? null : stepsStyles.verticalMarkerRow,
                  horizontal && !last ? stepsStyles.markerRowWithConnector : null,
                ).className,
              )
              .children(
                h.div
                  .class(stylex.props(stepsStyles.marker, markerState).className)
                  .attrs({ 'aria-hidden': 'true' })
                  .children(completed ? icon(h, { icon: checkIcon, size: 16 }) : String(index + 1)),
                horizontal &&
                  !last &&
                  h.div
                    .class(
                      stylex.props(
                        stepsStyles.connector,
                        completed ? stepsStyles.completedConnector : null,
                      ).className,
                    )
                    .attrs({ 'aria-hidden': 'true' }),
              ),
            h.div
              .class(
                stylex.props(stepsStyles.content, horizontal ? null : stepsStyles.verticalContent)
                  .className,
              )
              .children(
                h.p
                  .class(
                    stylex.props(stepsStyles.title, current ? stepsStyles.currentTitle : null)
                      .className,
                  )
                  .children(
                    step.title,
                    h.span
                      .class(stylex.props(a11y.hidden).className)
                      .children(`, ${UiStepsOptions.stepStateLabel(labels, state)}`),
                  ),
                step.description !== undefined &&
                  h.p
                    .class(stylex.props(stepsStyles.description).className)
                    .children(step.description),
              ),
            !horizontal &&
              !last &&
              h.div
                .class(
                  stylex.props(
                    stepsStyles.verticalConnector,
                    completed ? stepsStyles.completedConnector : null,
                  ).className,
                )
                .attrs({ 'aria-hidden': 'true' }),
          );
      }),
    );
}
