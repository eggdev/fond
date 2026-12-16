import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxLoadingButtonOptions } from '@repo/design-system/ui/ix-loading-button-options';
import * as IxLoadingButtonState from '@repo/design-system/ui/ix-loading-button-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { ixLoadingButton as ixLoadingButtonStyles } from '@repo/design-system/ui/native/styles/ix-loading-button';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { AlertCircle, Check } from 'lucide';

const IxLoadingButtonControl = Native.component({
  ...IxLoadingButtonState.ixLoadingButtonSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ status: 'idle' as const, run: 0 }),
  update: {
    Pressed: ($) => {
      if ($.props.disabled || $.model.status === 'loading') {
        return $.model;
      }
      const run = $.model.run + 1;
      const step = $.evolve({ status: 'loading' as const, run }).run(
        IxLoadingButtonState.runLoadingButtonAction.make({ actionKey: $.props.actionKey, run }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    Settled: ($, { run, ok }) => {
      if (run !== $.model.run) {
        return $.model;
      }
      const next = ok ? ('success' as const) : ('error' as const);
      const base = $.evolve({ status: next }).run(
        IxLoadingButtonState.resetLoadingButtonAfter.make({ ms: $.props.resetAfter, run }),
      );
      const step = $.reads.theme.reducedMotion
        ? base
        : base.viewTransition([LayoutAnimation.spring]);
      return ok
        ? step.emit(IxLoadingButtonState.ixLoadingButtonEvents.Succeeded())
        : step.emit(IxLoadingButtonState.ixLoadingButtonEvents.Failed());
    },
    ResetElapsed: ($, { run }) => {
      if (run !== $.model.run || $.model.status === 'loading') {
        return $.model;
      }
      const step = $.evolve({ status: 'idle' as const });
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const derived = IxLoadingButtonState.deriveIxLoadingButton(p.props, model);
    return {
      ...derived,
      button: p.part('view', (view) =>
        derived.disabled
          ? view
          : Pressable(
              { view },
              {
                onPress: IxLoadingButtonState.ixLoadingButtonMessage.Pressed(),
                props: { pressedStyle: { opacity: 0.92 } },
              },
            ),
      ),
    };
  },
});

export function ixLoadingButton<M>(h: ThemedH<M>, options: IxLoadingButtonOptions<M>) {
  IxLoadingButtonState.registerLoadingButtonAction(options.key, options.action);
  const styles = ixLoadingButtonStyles(h.reads.theme);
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
      let labelStyle = styles.labelIdle.text;
      let statusIndicator: ReturnType<typeof spinner<M>> | ReturnType<typeof icon<M>> | null = null;
      if (parts.status === 'loading') {
        labelStyle = styles.labelLoading.text;
        statusIndicator = spinner(h, { size: 'sm' });
      } else if (parts.status === 'success') {
        labelStyle = styles.labelSuccess.text;
        statusIndicator = icon(h, {
          icon: Check,
          size: 14,
          strokeWidth: 2,
          color: h.reads.theme.successFg,
        });
      } else if (parts.status === 'error') {
        labelStyle = styles.labelError.text;
        statusIndicator = icon(h, {
          icon: AlertCircle,
          size: 14,
          strokeWidth: 2,
          color: h.reads.theme.errorFg,
        });
      }

      return h.view.style(styles.root.view).children(
        parts
          .button(h.view)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', parts.activeLabel)
          .prop('accessibilityState', { disabled: parts.disabled, busy: parts.loading })
          .style({
            ...styles.button.view,
            ...(parts.status === 'loading' && styles.buttonLoading.view),
            ...(parts.status === 'success' && styles.buttonSuccess.view),
            ...(parts.status === 'error' && styles.buttonError.view),
            ...(parts.disabled && styles.buttonDisabled.view),
          })
          .children(statusIndicator, h.text.style(labelStyle).children(parts.activeLabel)),
      );
    },
  });
}
