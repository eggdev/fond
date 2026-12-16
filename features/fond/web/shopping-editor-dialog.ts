import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, ShoppingEditorDraft } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import type { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

type FondH = Html.H<FondMessageType>;

export function shoppingEditorDialog(h: FondH, editor: ShoppingEditorDraft | null) {
  return WebDialog.dialog(h, {
    key: 'web-shopping-editor-dialog',
    open: editor !== null,
    title: editor ? `Edit ${editor.name}` : 'Edit shopping item',
    description: 'Update item name, amount, grocery aisle, or notes.',
    onClose: Messages.FondMessage.ClosedShoppingEditor(),
    content:
      editor === null
        ? h.div.class('sr-only').children('')
        : h.form
            .class('flex flex-col gap-3')
            .on('submit', Messages.FondMessage.SavedShoppingEditor(), { preventDefault: true })
            .children(
              field(h, {
                htmlFor: 'fond-edit-shop-name',
                label: 'Item name',
                children: input(h)
                  .id('fond-edit-shop-name')
                  .attr('type', 'text')
                  .value(editor.name)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedShoppingEditorField({ field: 'name', value }),
                  ),
              }),
              field(h, {
                htmlFor: 'fond-edit-shop-qty',
                label: 'Quantity (optional)',
                children: input(h)
                  .id('fond-edit-shop-qty')
                  .attrs({ type: 'text', placeholder: 'e.g. 2 lb, 1 pack' })
                  .value(editor.quantity)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedShoppingEditorField({ field: 'quantity', value }),
                  ),
              }),
              h.div.class('flex flex-col gap-1.5').children(
                h.span.class('text-caption font-medium text-fg-muted').children('Aisle'),
                h.div.class('flex flex-wrap gap-1.5').children(
                  PantryState.AISLE_ORDER.map((aisle) =>
                    button(h, {
                      label: PantryState.AISLE_LABELS[aisle],
                      variant: editor.aisle === aisle ? 'secondary' : 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.UpdatedShoppingEditorAisle({ aisle }),
                    }).attr('aria-pressed', editor.aisle === aisle ? 'true' : 'false'),
                  ),
                ),
              ),
              field(h, {
                htmlFor: 'fond-edit-shop-note',
                label: 'Note (optional)',
                children: input(h)
                  .id('fond-edit-shop-note')
                  .attrs({ type: 'text', placeholder: 'Brand, cut, or recipe note' })
                  .value(editor.note)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedShoppingEditorField({ field: 'note', value }),
                  ),
              }),
              editor.error !== null &&
                WebAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  icon: CircleAlert,
                  title: 'Check shopping item',
                  description: editor.error,
                }),
              h.div.class('flex items-center justify-end gap-2 pt-2').children(
                button(h, {
                  label: 'Cancel',
                  variant: 'ghost',
                  size: 'sm',
                  onPress: Messages.FondMessage.ClosedShoppingEditor(),
                }),
                button(h, {
                  label: 'Save item',
                  variant: 'primary',
                  size: 'sm',
                  type: 'submit',
                }),
              ),
            ),
    footer: h.span.class('sr-only').children('Shopping item editor'),
  });
}
