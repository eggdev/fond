import * as AlertDialog from '@repo/design-system/ui/web/alert-dialog';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import type { Html } from 'effect/ui/html';
import { Trash2 } from 'lucide';

function renderConfirmDialog<M>(
  h: Html.H<M>,
  options: {
    readonly key: string;
    readonly title: string;
    readonly description: string;
    readonly confirmLabel: string;
    readonly confirmAccessibleName: string;
    readonly onConfirm: M;
    readonly trigger: ReturnType<Html.H<M>['button']['attr']>;
  },
) {
  return AlertDialog.alertDialog(h, {
    key: options.key,
    view: (dialog) =>
      h.div.class('contents').children(
        dialog.trigger(options.trigger),
        dialog.content()?.children(
          AlertDialog.alertDialogHeader(h).children(
            dialog.title().children(options.title),
            dialog.description().children(options.description),
          ),
          AlertDialog.alertDialogFooter(h).children(
            dialog.cancel().children('Cancel'),
            dialog.close(
              button(h, {
                label: options.confirmLabel,
                accessibleName: options.confirmAccessibleName,
                variant: 'destructive',
                size: 'sm',
                onPress: options.onConfirm,
              }),
            ),
          ),
        ),
      ),
  });
}

export function confirmRemoveIcon<M>(
  h: Html.H<M>,
  options: {
    readonly key: string;
    readonly itemName: string;
    readonly disabled?: boolean;
    readonly onConfirm: M;
  },
) {
  return renderConfirmDialog(h, {
    key: options.key,
    title: `Remove ${options.itemName}?`,
    description: 'This removes the item from your household list.',
    confirmLabel: 'Remove',
    confirmAccessibleName: `Remove ${options.itemName} permanently`,
    onConfirm: options.onConfirm,
    trigger: iconButton(h, {
      variant: 'ghost',
      size: 'sm',
      ariaLabel: `Remove ${options.itemName}`,
      disabled: options.disabled,
    }).children(icon(h, { icon: Trash2, size: 16 })),
  });
}

export function confirmActionButton<M>(
  h: Html.H<M>,
  options: {
    readonly key: string;
    readonly label: string;
    readonly confirmLabel: string;
    readonly accessibleName: string;
    readonly confirmAccessibleName: string;
    readonly disabled?: boolean;
    readonly onConfirm: M;
  },
) {
  return renderConfirmDialog(h, {
    key: options.key,
    title: `${options.accessibleName}?`,
    description: 'This action cannot be undone.',
    confirmLabel: options.confirmLabel,
    confirmAccessibleName: options.confirmAccessibleName,
    onConfirm: options.onConfirm,
    trigger: button(h, {
      label: options.label,
      accessibleName: options.accessibleName,
      variant: 'ghost',
      size: 'sm',
      disabled: options.disabled,
    }),
  });
}
