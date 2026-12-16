import * as Native from '@effect/ui-native/Native';
import * as ConfirmDialog from '@features/fond/model/confirm-dialog';
import type { ConfirmIconKind } from '@features/fond/model/confirm-dialog';
import type { FondMessageType } from '@features/fond/model/fond-messages';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as AlertDialog from '@repo/design-system/ui/native/alert-dialog';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { IconOptions } from '@repo/design-system/ui/options';
import { LogOut, Trash2 } from 'lucide';

export type NativeFondH = ThemedH<FondMessageType>;

const TABULAR_NUMS_STYLE = { fontVariant: ['tabular-nums'] } as const;

/** Muted figure caption rendered with tabular numerals so counts and macro totals never jitter. */
export function mutedTabular<M>(h: ThemedH<M>, content: string) {
  return Typography.muted(h).style(TABULAR_NUMS_STYLE).children(content);
}

function resolveIconKind(icon: IconOptions['icon'] | undefined): ConfirmIconKind {
  if (icon === LogOut) {
    return 'log-out';
  }
  return icon === Trash2 ? 'trash' : 'none';
}

function renderIconByKind(kind: ConfirmIconKind): IconOptions['icon'] | undefined {
  if (kind === 'log-out') {
    return LogOut;
  }
  return kind === 'trash' ? Trash2 : undefined;
}

const ConfirmDialogHost = Native.component({
  ...ConfirmDialog.definition,
  reads: Theme.nativeThemeReads,
}).make({
  ...ConfirmDialog.logic,
  view: (h, model) => {
    const s = NativeTokens.nativeMetrics.spacing;
    const { theme } = h.reads;
    const { props } = h;
    const triggerLabel = props.accessibleName ?? props.label ?? props.confirmLabel;
    const isIconOnly = props.size === 'icon-sm';
    const triggerIcon = renderIconByKind(props.iconKind);

    return AlertDialog.alertDialog(h, {
      open: model.open,
      onOpenChange: (open) => ConfirmDialog.ConfirmMessage.SetOpen({ open }),
      view: (d) =>
        h.view.children(
          d
            .trigger()
            .prop('accessibilityLabel', triggerLabel)
            .prop('hitSlop', { top: 4, bottom: 4, left: 4, right: 4 })
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: s * 1.5,
              minHeight: NativeTokens.nativeMetrics.controlHeight,
              minWidth: isIconOnly ? NativeTokens.nativeMetrics.controlHeight : undefined,
              paddingHorizontal: isIconOnly ? s * 2 : s * 3,
              borderRadius: NativeTokens.nativeMetrics.radiusControl,
              ...(props.variant === 'secondary' && {
                backgroundColor: theme.surfaceRaised,
                borderWidth: NativeTokens.nativeMetrics.hairline,
                borderColor: theme.line,
              }),
            })
            .children(
              triggerIcon !== undefined &&
                uiIcon(h, { icon: triggerIcon, size: 16, color: theme.fg }),
              !isIconOnly && props.label !== undefined && text(h).children(props.label),
            ),
          d.content()?.children(
            AlertDialog.alertDialogHeader(h).children(
              d.title().children(props.title),
              d.description().children(props.description),
            ),
            AlertDialog.alertDialogFooter(h).children(
              d.cancel().prop('accessibilityLabel', 'Cancel').children(text(h).children('Cancel')),
              button(h, {
                label: props.confirmLabel,
                variant: 'destructive',
                size: 'sm',
                onPress: ConfirmDialog.ConfirmMessage.Confirmed(),
              }),
            ),
          ),
        ),
    });
  },
});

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

  return ConfirmDialogHost(h, {
    key: options.key,
    props: {
      label: options.label,
      accessibleName: options.accessibleName,
      iconKind: resolveIconKind(options.icon),
      variant: options.variant,
      size: options.size,
      title: options.title,
      description: options.description,
      confirmLabel: options.confirmLabel,
    },
    onEmit: {
      Confirmed: () => options.onConfirm,
    },
  });
}
