import * as GalleryDialog from '@repo/application/ui/gallery-dialog';
import { button } from '@repo/design-system/ui/web/button';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { text } from '@repo/design-system/ui/web/text';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
});

/** The dialog a caller draws whole: a small destructive confirm, and a large one only its buttons close. */
export const DialogStates = Html.component(GalleryDialog.dialogSampleSpec).make({
  ...GalleryDialog.dialogSampleState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.row).className).children(
      button(h, {
        variant: 'outline',
        label: GalleryDialog.dialogSampleCopy.deleteTrigger,
        onPress: GalleryDialog.dialogSampleMessage.Opened({ dialog: 'delete' }),
      }),
      button(h, {
        variant: 'outline',
        label: GalleryDialog.dialogSampleCopy.renameTrigger,
        onPress: GalleryDialog.dialogSampleMessage.Opened({ dialog: 'rename' }),
      }),
      model.note !== '' && text(h).attr('role', 'status').children(model.note),
      WebDialog.dialog(h, {
        key: 'delete-draft',
        open: model.open === 'delete',
        size: 'sm',
        title: GalleryDialog.dialogSampleCopy.deleteTitle,
        description: GalleryDialog.dialogSampleCopy.deleteText,
        closeLabel: GalleryDialog.dialogSampleCopy.cancel,
        confirmLabel: GalleryDialog.dialogSampleCopy.deleteTrigger,
        destructive: true,
        initialFocus: 'close',
        pending: model.pending,
        ...(model.pending
          ? {
              content: button(h, {
                variant: 'ghost',
                label: GalleryDialog.dialogSampleCopy.answer,
                onPress: GalleryDialog.dialogSampleMessage.Answered(),
              }),
            }
          : {}),
        onClose: GalleryDialog.dialogSampleMessage.Closed(),
        onConfirm: GalleryDialog.dialogSampleMessage.Confirmed(),
      }),
      WebDialog.dialog(h, {
        key: 'rename-project',
        open: model.open === 'rename',
        size: 'lg',
        dismissible: false,
        title: GalleryDialog.dialogSampleCopy.renameTitle,
        description: GalleryDialog.dialogSampleCopy.renameText,
        onClose: GalleryDialog.dialogSampleMessage.Closed(),
        footer: WebDialog.dialogFooter(h).children(
          button(h, {
            variant: 'secondary',
            label: GalleryDialog.dialogSampleCopy.keep,
            onPress: GalleryDialog.dialogSampleMessage.Closed(),
          }),
          button(h, {
            variant: 'primary',
            label: GalleryDialog.dialogSampleCopy.save,
            onPress: GalleryDialog.dialogSampleMessage.Confirmed(),
          }),
        ),
      }),
    ),
});
