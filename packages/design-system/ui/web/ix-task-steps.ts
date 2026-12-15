import type {
  IxTaskStepsOptions,
  IxTaskStepStatus,
} from '@repo/design-system/ui/ix-task-steps-options';
import * as IxTaskStepsState from '@repo/design-system/ui/ix-task-steps-state';
import { ixTaskSteps as ixTaskStepsStyles } from '@repo/design-system/ui/styles/ix-task-steps';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixProgressWeb } from '@repo/design-system/ui/web/internal/ix-progress.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, CircleDashed, X } from 'lucide';

function statusCell<M>(h: Html.H<M>, status: IxTaskStepStatus) {
  if (status === 'done') {
    return h.span
      .key('done')
      .attr('aria-hidden', 'true')
      .class(stylex.props(ixTaskStepsStyles.cell, ixTaskStepsStyles.cellDone).className)
      .children(icon(h, { icon: Check, size: 11, strokeWidth: 2.5 }));
  }
  if (status === 'error') {
    return h.span
      .key('error')
      .attr('aria-hidden', 'true')
      .class(stylex.props(ixTaskStepsStyles.cell, ixTaskStepsStyles.cellError).className)
      .children(icon(h, { icon: X, size: 11, strokeWidth: 2.5 }));
  }
  if (status === 'active') {
    return h.span
      .key('active')
      .attr('aria-hidden', 'true')
      .class(
        stylex.props(ixTaskStepsStyles.cell, ixTaskStepsStyles.cellActive, ixProgressWeb.spinner)
          .className,
      )
      .children(icon(h, { icon: CircleDashed, size: 12, strokeWidth: 2.25 }));
  }
  return h.span
    .key('pending')
    .attr('aria-hidden', 'true')
    .class(stylex.props(ixTaskStepsStyles.cell).className)
    .children(h.span.class(stylex.props(ixTaskStepsStyles.dot).className));
}

const IxTaskStepsControl = Html.component(IxTaskStepsState.ixTaskStepsSpec).make({
  init: () => ({ spoken: '' }),
  update: {
    Spoke: ($, { sentence }) =>
      $.model.spoken === sentence ? $.model : $.evolve({ spoken: sentence }),
    Toggled: ($, { id, index }) =>
      $.emit(IxTaskStepsState.ixTaskStepsEvents.StepToggled({ id, index })),
  },
  subscriptions: ({ model, props }) => {
    const { sentence } = IxTaskStepsState.deriveIxTaskSteps(props);
    return IxTaskStepsState.ixTaskStepsSubscriptions(model, sentence);
  },
  view: (h, model) => {
    const { steps, current, failed, interactive, label, className } = h.props;
    const { rows, complete, terminalText } = IxTaskStepsState.deriveIxTaskSteps({
      steps,
      current,
      failed,
    });

    return h.div.class(stylex.props(ixTaskStepsStyles.root).className, className).children(
      h.ol
        .attr('aria-label', label)
        .class(stylex.props(ixTaskStepsStyles.list, ixProgressWeb.listReset).className)
        .children(
          rows.map((row, index) => {
            const labelNode = h.span
              .class(
                stylex.props(
                  ixTaskStepsStyles.label,
                  ixProgressWeb.truncate,
                  row.status === 'active' && ixTaskStepsStyles.labelActive,
                  row.status === 'active' && ixProgressWeb.shimmer,
                  row.status === 'done' && ixTaskStepsStyles.labelDone,
                  row.status === 'error' && ixTaskStepsStyles.labelError,
                  row.status === 'pending' && ixTaskStepsStyles.labelPending,
                ).className,
              )
              .children(row.label);

            const metaNode =
              row.meta === undefined
                ? null
                : h.span
                    .key('meta')
                    .attr('aria-hidden', row.status === 'done' ? 'false' : 'true')
                    .class(
                      stylex.props(
                        ixTaskStepsStyles.meta,
                        ixProgressWeb.tabular,
                        ixProgressWeb.metaTransition,
                        row.status !== 'done' && ixTaskStepsStyles.metaHidden,
                      ).className,
                    )
                    .children(row.meta);

            if (interactive) {
              return h.li
                .key(row.id)
                .attrs({
                  'aria-current': row.status === 'active' ? 'step' : undefined,
                  'data-status': row.status,
                })
                .children(
                  h.button
                    .attrs({
                      type: 'button',
                      'aria-pressed': row.status === 'done' ? 'true' : 'false',
                    })
                    .class(stylex.props(ixProgressWeb.stepButton).className)
                    .on('click', IxTaskStepsState.ixTaskStepsMessage.Toggled({ id: row.id, index }))
                    .children(
                      statusCell(h, row.status),
                      labelNode,
                      metaNode !== null &&
                        h.span.class(stylex.props(ixProgressWeb.srOnly).className).children(' '),
                      metaNode,
                    ),
                );
            }

            return h.li
              .key(row.id)
              .attrs({
                'aria-current': row.status === 'active' ? 'step' : undefined,
                'data-status': row.status,
              })
              .class(stylex.props(ixTaskStepsStyles.row).className)
              .children(statusCell(h, row.status), labelNode, metaNode);
          }),
        ),
      h.span
        .attr('role', 'status')
        .class(stylex.props(ixProgressWeb.srOnly).className)
        .children(model.spoken),
      h.span
        .attr('aria-live', complete || failed ? 'polite' : 'off')
        .class(stylex.props(ixProgressWeb.srOnly).className)
        .children(terminalText),
    );
  },
});

export function ixTaskSteps<M>(h: Html.H<M>, options: IxTaskStepsOptions<M>) {
  return IxTaskStepsControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: IxTaskStepsState.ixTaskStepsProps(options),
    onEmit: {
      StepToggled: ({ id, index }) => options.onToggleStep?.(id, index),
    },
  });
}
