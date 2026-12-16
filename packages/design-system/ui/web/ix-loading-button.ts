import type {
  IxLoadingButtonOptions,
  IxLoadingButtonStatus,
} from '@repo/design-system/ui/ix-loading-button-options';
import * as IxLoadingButtonState from '@repo/design-system/ui/ix-loading-button-state';
import { ixLoadingButton as ixLoadingButtonStyles } from '@repo/design-system/ui/styles/ix-loading-button';
import { ixActionsWeb } from '@repo/design-system/ui/web/internal/ix-actions.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxLoadingButtonControl = Html.component(IxLoadingButtonState.ixLoadingButtonSpec).make({
  init: () => ({ status: 'idle' as const, run: 0 }),
  update: {
    Pressed: ($) => {
      if ($.props.disabled || $.model.status === 'loading') {
        return $.model;
      }
      const run = $.model.run + 1;
      return $.evolve({ status: 'loading' as const, run }).run(
        IxLoadingButtonState.runLoadingButtonAction.make({ actionKey: $.props.actionKey, run }),
      );
    },
    Settled: ($, { run, ok }) => {
      if (run !== $.model.run) {
        return $.model;
      }
      const next = ok ? ('success' as const) : ('error' as const);
      const step = $.evolve({ status: next }).run(
        IxLoadingButtonState.resetLoadingButtonAfter.make({ ms: $.props.resetAfter, run }),
      );
      return ok
        ? step.emit(IxLoadingButtonState.ixLoadingButtonEvents.Succeeded())
        : step.emit(IxLoadingButtonState.ixLoadingButtonEvents.Failed());
    },
    ResetElapsed: ($, { run }) =>
      run === $.model.run && $.model.status !== 'loading'
        ? $.evolve({ status: 'idle' as const })
        : $.model,
  },
  parts: (p, model) => {
    const derived = IxLoadingButtonState.deriveIxLoadingButton(p.props, model);
    return {
      ...derived,
      button: p.part('button', (button) =>
        button.on('click', () =>
          derived.disabled ? undefined : IxLoadingButtonState.ixLoadingButtonMessage.Pressed(),
        ),
      ),
    };
  },
});

function statusIcon<M>(h: Html.H<M>, key: IxLoadingButtonStatus) {
  if (key === 'loading') {
    return h.svg
      .attrs({
        width: '12',
        height: '12',
        viewBox: '0 0 12 12',
        fill: 'none',
        'aria-hidden': 'true',
      })
      .class(stylex.props(ixActionsWeb.spinnerIcon).className)
      .children(
        h.circle.attrs({
          cx: '6',
          cy: '6',
          r: '4.5',
          stroke: 'currentColor',
          'stroke-width': '1.5',
          'stroke-opacity': '0.22',
        }),
        h.path.attrs({
          d: 'M10.5 6A4.5 4.5 0 0 0 6 1.5',
          stroke: 'currentColor',
          'stroke-width': '1.5',
          'stroke-linecap': 'round',
        }),
      );
  }
  if (key === 'success') {
    return h.svg
      .attrs({
        width: '12',
        height: '12',
        viewBox: '0 0 12 12',
        fill: 'none',
        'aria-hidden': 'true',
      })
      .children(
        h.path.attrs({
          d: 'M2.6 6.3 4.9 8.6 9.4 3.6',
          stroke: 'currentColor',
          'stroke-width': '1.7',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      );
  }
  if (key === 'error') {
    return h.svg
      .attrs({
        width: '12',
        height: '12',
        viewBox: '0 0 12 12',
        fill: 'none',
        'aria-hidden': 'true',
      })
      .children(
        h.path.attrs({
          d: 'M6 2.9v3.5',
          stroke: 'currentColor',
          'stroke-width': '1.7',
          'stroke-linecap': 'round',
        }),
        h.path.attrs({
          d: 'M6 9.05h.01',
          stroke: 'currentColor',
          'stroke-width': '1.9',
          'stroke-linecap': 'round',
        }),
      );
  }
  return null;
}

export function ixLoadingButton<M>(h: Html.H<M>, options: IxLoadingButtonOptions<M>) {
  IxLoadingButtonState.registerLoadingButtonAction(options.key, options.action);
  const loadingLabel = options.loadingLabel ?? options.label;
  const successLabel = options.successLabel ?? 'Done';
  const errorLabel = options.errorLabel ?? 'Try again';

  return IxLoadingButtonControl(h, {
    key: options.key,
    props: {
      actionKey: options.key,
      label: options.label,
      loadingLabel,
      successLabel,
      errorLabel,
      resetAfter: options.resetAfter ?? 1400,
      disabled: options.disabled ?? false,
    },
    onEmit: {
      Succeeded: () => options.onSuccess?.(),
      Failed: () => options.onError?.(),
    },
    view: (parts) => {
      const faces = [
        { key: 'idle' as const, text: options.label, style: ixLoadingButtonStyles.labelIdle },
        { key: 'loading' as const, text: loadingLabel, style: ixLoadingButtonStyles.labelLoading },
        { key: 'success' as const, text: successLabel, style: ixLoadingButtonStyles.labelSuccess },
        { key: 'error' as const, text: errorLabel, style: ixLoadingButtonStyles.labelError },
      ];

      return h.span
        .class(stylex.props(ixLoadingButtonStyles.root).className, options.className)
        .children(
          parts
            .button(
              h.button
                .attrs({
                  type: 'button',
                  disabled: parts.disabled ? '' : undefined,
                  'aria-label': parts.activeLabel,
                  'aria-busy': parts.loading ? 'true' : undefined,
                  'aria-disabled': parts.disabled ? 'true' : undefined,
                  'data-status': parts.status,
                })
                .class(
                  stylex.props(
                    ixLoadingButtonStyles.button,
                    ixActionsWeb.interactive,
                    parts.status === 'loading' && ixLoadingButtonStyles.buttonLoading,
                    parts.status === 'success' && ixLoadingButtonStyles.buttonSuccess,
                    parts.status === 'error' && ixLoadingButtonStyles.buttonError,
                    parts.disabled && ixLoadingButtonStyles.buttonDisabled,
                    parts.disabled && ixActionsWeb.disabled,
                  ).className,
                ),
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(ixActionsWeb.faceGrid).className)
                .children(
                  faces.map((face) => {
                    const active = face.key === parts.status;
                    return h.span
                      .key(face.key)
                      .class(
                        stylex.props(
                          ixLoadingButtonStyles.face,
                          face.style,
                          ixActionsWeb.faceSlot,
                          active ? ixActionsWeb.faceVisible : ixActionsWeb.faceHidden,
                        ).className,
                      )
                      .children(statusIcon(h, face.key), face.text);
                  }),
                ),
            ),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixActionsWeb.srOnly).className)
            .children(parts.announcement),
        );
    },
  });
}
