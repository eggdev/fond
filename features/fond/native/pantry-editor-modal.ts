import * as Messages from '@features/fond/model/fond-messages';
import type { PantryEditorDraft } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { field } from '@repo/design-system/ui/native/field';
import * as NativeSheet from '@repo/design-system/ui/native/sheet';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { PantryLevel } from '@repo/fond/contract/fond';
import { CircleAlert } from 'lucide';

const LEVELS: ReadonlyArray<PantryLevel> = ['full', 'half', 'low', 'out'];

export function nativePantryEditorModal(h: NativeFondH, editor: PantryEditorDraft | null) {
  const space = NativeTokens.nativeMetrics.spacing;

  return NativeSheet.sheet(h, {
    key: 'native-pantry-editor-sheet',
    open: editor !== null,
    onOpenChange: (open) => (open ? undefined : Messages.FondMessage.ClosedPantryEditor()),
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
                    parts.title().children(`Edit ${editor.displayName}`),
                    parts
                      .description()
                      .children(
                        'Update quantity, unit, storage zone, stock level, or use-by date.',
                      ),
                  ),
                  field(h, {
                    htmlFor: 'native-edit-pantry-name',
                    label: 'Item name',
                    children: textField(h, {
                      label: 'Item name',
                      value: editor.displayName,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedPantryEditorField({
                          field: 'displayName',
                          value,
                        }),
                    }),
                  }),
                  field(h, {
                    htmlFor: 'native-edit-pantry-amount',
                    label: 'Quantity',
                    children: textField(h, {
                      label: 'Quantity',
                      keyboardType: 'decimal-pad',
                      value: editor.amount,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedPantryEditorField({ field: 'amount', value }),
                    }),
                  }),
                  field(h, {
                    htmlFor: 'native-edit-pantry-unit',
                    label: 'Unit',
                    children: textField(h, {
                      label: 'Unit',
                      value: editor.unit,
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedPantryEditorField({ field: 'unit', value }),
                    }),
                  }),
                  Typography.muted(h).children('Storage zone'),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 })
                    .children(
                      PantryState.ZONE_ORDER.map((storage) =>
                        button(h, {
                          label: PantryState.ZONE_LABELS[storage],
                          variant: editor.storage === storage ? 'secondary' : 'outline',
                          size: 'sm',
                          onPress: Messages.FondMessage.UpdatedPantryEditorStorage({ storage }),
                        }),
                      ),
                    ),
                  Typography.muted(h).children('Stock level'),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 })
                    .children(
                      LEVELS.map((level) =>
                        button(h, {
                          label: PantryState.LEVEL_LABELS[level],
                          variant: editor.level === level ? 'secondary' : 'outline',
                          size: 'sm',
                          onPress: Messages.FondMessage.UpdatedPantryEditorLevel({ level }),
                        }),
                      ),
                    ),
                  field(h, {
                    htmlFor: 'native-edit-pantry-useby',
                    label: 'Use by (YYYY-MM-DD, optional)',
                    children: textField(h, {
                      label: '2026-12-20',
                      value: editor.useBy,
                      returnKeyType: 'done',
                      onSubmit: () => Messages.FondMessage.SavedPantryEditor(),
                      onUpdate: (value) =>
                        Messages.FondMessage.UpdatedPantryEditorField({ field: 'useBy', value }),
                    }),
                  }),
                  editor.error !== null &&
                    NativeAlert.alert(h, {
                      variant: 'destructive',
                      size: 'sm',
                      icon: CircleAlert,
                      title: 'Check item details',
                      description: editor.error,
                    }),
                  NativeSheet.sheetFooter(h).children(
                    button(h, {
                      label: 'Cancel',
                      variant: 'ghost',
                      size: 'sm',
                      onPress: Messages.FondMessage.ClosedPantryEditor(),
                    }),
                    button(h, {
                      label: 'Save item',
                      variant: 'primary',
                      size: 'sm',
                      onPress: Messages.FondMessage.SavedPantryEditor(),
                    }),
                  ),
                ),
              ),
        ),
      ),
  });
}
