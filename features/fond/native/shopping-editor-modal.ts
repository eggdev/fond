import * as Messages from '@features/fond/model/fond-messages';
import type { ShoppingEditorDraft } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { field } from '@repo/design-system/ui/native/field';
import * as NativeSheet from '@repo/design-system/ui/native/sheet';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import { CircleAlert } from 'lucide';

export function nativeShoppingEditorModal(h: NativeFondH, editor: ShoppingEditorDraft | null) {
  const space = NativeTokens.nativeMetrics.spacing;

  return NativeSheet.sheet(h, {
    key: 'native-shopping-editor-sheet',
    open: editor !== null,
    onOpenChange: (open) => (open ? undefined : Messages.FondMessage.ClosedShoppingEditor()),
    view: (parts) =>
      h.view.children(
        parts.content({ side: 'bottom' })?.children(
          editor !== null &&
            h.scroll
              .prop('keyboardDismissMode', 'interactive')
              .prop('keyboardShouldPersistTaps', 'handled')
              .children(
                h.view.style({ gap: space * 3, padding: space * 4 }).children(
                  NativeSheet.sheetHeader(h).children(
                    parts.title().children(`Edit ${editor.name}`),
                    parts.description().children('Update item name, quantity, aisle, or notes.'),
                  ),
                  field(h, {
                    htmlFor: 'native-edit-shop-name',
                    label: 'Item name',
                    children: textField(h, {
                      label: 'Item name',
                      value: editor.name,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedShoppingEditorField({ field: 'name', value }),
                    }),
                  }),
                  field(h, {
                    htmlFor: 'native-edit-shop-qty',
                    label: 'Quantity (optional)',
                    children: textField(h, {
                      label: 'e.g. 2 lb, 1 pack',
                      value: editor.quantity,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedShoppingEditorField({
                          field: 'quantity',
                          value,
                        }),
                    }),
                  }),
                  Typography.muted(h).children('Aisle'),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 })
                    .children(
                      PantryState.AISLE_ORDER.map((aisle) =>
                        button(h, {
                          label: PantryState.AISLE_LABELS[aisle],
                          variant: editor.aisle === aisle ? 'secondary' : 'outline',
                          size: 'sm',
                          onPress: Messages.FondMessage.UpdatedShoppingEditorAisle({ aisle }),
                        }),
                      ),
                    ),
                  field(h, {
                    htmlFor: 'native-edit-shop-note',
                    label: 'Note (optional)',
                    children: textField(h, {
                      label: 'Brand or recipe note',
                      value: editor.note,
                      returnKeyType: 'done',
                      onSubmit: () => Messages.FondMessage.SavedShoppingEditor(),
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedShoppingEditorField({ field: 'note', value }),
                    }),
                  }),
                  editor.error !== null &&
                    NativeAlert.alert(h, {
                      variant: 'destructive',
                      size: 'sm',
                      icon: CircleAlert,
                      title: 'Check shopping item',
                      description: editor.error,
                    }),
                  NativeSheet.sheetFooter(h).children(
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
                      onPress: Messages.FondMessage.SavedShoppingEditor(),
                    }),
                  ),
                ),
              ),
        ),
      ),
  });
}
