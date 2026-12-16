import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, PantryEditorDraft } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import type { PantryLevel } from '@repo/fond/contract/fond';
import type { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

type FondH = Html.H<FondMessageType>;

const LEVELS: ReadonlyArray<PantryLevel> = ['full', 'half', 'low', 'out'];

export function pantryEditorDialog(h: FondH, editor: PantryEditorDraft | null) {
  return WebDialog.dialog(h, {
    key: 'web-pantry-editor-dialog',
    open: editor !== null,
    title: editor ? `Edit ${editor.displayName}` : 'Edit pantry item',
    description: 'Update quantity, unit, storage zone, stock level, or use-by date.',
    onClose: Messages.FondMessage.ClosedPantryEditor(),
    content:
      editor === null
        ? h.div.class('sr-only').children('')
        : h.form
            .class('flex flex-col gap-3')
            .on('submit', Messages.FondMessage.SavedPantryEditor(), { preventDefault: true })
            .children(
              field(h, {
                htmlFor: 'fond-edit-pantry-name',
                label: 'Item name',
                children: input(h)
                  .id('fond-edit-pantry-name')
                  .attr('type', 'text')
                  .value(editor.displayName)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedPantryEditorField({ field: 'displayName', value }),
                  ),
              }),
              h.div.class('grid grid-cols-2 gap-3').children(
                field(h, {
                  htmlFor: 'fond-edit-pantry-amount',
                  label: 'Quantity',
                  children: input(h, { className: 'tabular-nums' })
                    .id('fond-edit-pantry-amount')
                    .attrs({ type: 'number', step: '0.1', min: '0.1' })
                    .value(editor.amount)
                    .on('input', ({ value }) =>
                      Messages.FondMessage.UpdatedPantryEditorField({ field: 'amount', value }),
                    ),
                }),
                field(h, {
                  htmlFor: 'fond-edit-pantry-unit',
                  label: 'Unit',
                  children: input(h)
                    .id('fond-edit-pantry-unit')
                    .attrs({ type: 'text', placeholder: 'e.g. lb, g, each' })
                    .value(editor.unit)
                    .on('input', ({ value }) =>
                      Messages.FondMessage.UpdatedPantryEditorField({ field: 'unit', value }),
                    ),
                }),
              ),
              h.div.class('flex flex-col gap-1.5').children(
                h.span.class('text-caption font-medium text-fg-muted').children('Storage zone'),
                h.div.class('flex flex-wrap gap-1.5').children(
                  PantryState.ZONE_ORDER.map((storage) =>
                    button(h, {
                      label: PantryState.ZONE_LABELS[storage],
                      variant: editor.storage === storage ? 'secondary' : 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.UpdatedPantryEditorStorage({ storage }),
                    }).attr('aria-pressed', editor.storage === storage ? 'true' : 'false'),
                  ),
                ),
              ),
              h.div.class('flex flex-col gap-1.5').children(
                h.span.class('text-caption font-medium text-fg-muted').children('Stock level'),
                h.div.class('flex flex-wrap gap-1.5').children(
                  LEVELS.map((level) =>
                    button(h, {
                      label: PantryState.LEVEL_LABELS[level],
                      variant: editor.level === level ? 'secondary' : 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.UpdatedPantryEditorLevel({ level }),
                    }).attr('aria-pressed', editor.level === level ? 'true' : 'false'),
                  ),
                ),
              ),
              field(h, {
                htmlFor: 'fond-edit-pantry-useby',
                label: 'Use by (YYYY-MM-DD, optional)',
                children: input(h, { className: 'tabular-nums' })
                  .id('fond-edit-pantry-useby')
                  .attrs({ type: 'text', placeholder: '2026-12-20' })
                  .value(editor.useBy)
                  .on('input', ({ value }) =>
                    Messages.FondMessage.UpdatedPantryEditorField({ field: 'useBy', value }),
                  ),
              }),
              editor.error !== null &&
                WebAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  icon: CircleAlert,
                  title: 'Check item details',
                  description: editor.error,
                }),
              h.div.class('flex items-center justify-end gap-2 pt-2').children(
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
                  type: 'submit',
                }),
              ),
            ),
    footer: h.span.class('sr-only').children('Pantry editor'),
  });
}
