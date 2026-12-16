import type { FondMessageType } from '@features/fond/model/fond-messages';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as AlertDialog from '@repo/design-system/ui/native/alert-dialog';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { IconOptions } from '@repo/design-system/ui/options';

export type NativeFondH = ThemedH<FondMessageType>;

const TABULAR_NUMS_STYLE = { fontVariant: ['tabular-nums'] } as const;

/** Muted figure caption rendered with tabular numerals so counts and macro totals never jitter. */
export function mutedTabular<M>(h: ThemedH<M>, content: string) {
  return Typography.muted(h).style(TABULAR_NUMS_STYLE).children(content);
}

export type ConfirmActionOptions<M> = {
  readonly key: string;
  readonly label?: string | undefined;
  readonly accessibleName?: string | undefined;
  readonly icon?: IconOptions['icon'] | undefined;
  readonly variant: 'ghost' | 'secondary';
  readonly size: 'sm' | 'icon-sm';
  readonly disabled?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly loadingLabel?: string | undefined;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly onConfirm: M;
};

/**
 * Renders an action trigger guarded by a design-system `alertDialog` confirmation
 * before dispatching a destructive or session-ending message.
 */
export function confirmActionButton<M>(h: ThemedH<M>, options: ConfirmActionOptions<M>) {
  if (options.disabled === true || options.loading === true) {
    return button(h, {
      label: options.label,
      accessibleName: options.accessibleName,
      icon: options.icon,
      variant: options.variant,
      size: options.size,
      disabled: options.disabled,
      loading: options.loading,
      loadingLabel: options.loadingLabel,
    });
  }

  const s = NativeTokens.nativeMetrics.spacing;
  const { theme } = h.reads;
  const triggerLabel = options.accessibleName ?? options.label ?? options.confirmLabel;
  const isIconOnly = options.size === 'icon-sm';

  return AlertDialog.alertDialog(h, {
    key: options.key,
    view: (d) =>
      h.view.children(
        d
          .trigger()
          .prop('accessibilityLabel', triggerLabel)
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: s * 1.5,
            minHeight: NativeTokens.nativeMetrics.controlHeight - s * 2,
            minWidth: isIconOnly ? NativeTokens.nativeMetrics.controlHeight - s * 2 : undefined,
            paddingHorizontal: isIconOnly ? s * 2 : s * 3,
            borderRadius: NativeTokens.nativeMetrics.radiusControl,
            ...(options.variant === 'secondary' && {
              backgroundColor: theme.surfaceRaised,
              borderWidth: NativeTokens.nativeMetrics.hairline,
              borderColor: theme.line,
            }),
          })
          .children(
            options.icon !== undefined &&
              uiIcon(h, { icon: options.icon, size: 16, color: theme.fg }),
            !isIconOnly && options.label !== undefined && text(h).children(options.label),
          ),
        d.content()?.children(
          AlertDialog.alertDialogHeader(h).children(
            d.title().children(options.title),
            d.description().children(options.description),
          ),
          AlertDialog.alertDialogFooter(h).children(
            d.cancel().prop('accessibilityLabel', 'Cancel').children(text(h).children('Cancel')),
            button(h, {
              label: options.confirmLabel,
              variant: 'destructive',
              size: 'sm',
              onPress: options.onConfirm,
            }),
          ),
        ),
      ),
  });
}
