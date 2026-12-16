import * as Native from '@effect/ui-native/Native';
import * as GalleryDialog from '@repo/application/ui/gallery-dialog';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeDialog from '@repo/design-system/ui/native/dialog';
import { text } from '@repo/design-system/ui/native/text';
import * as Theme from '@repo/design-system/ui/native/theme';

/** The dialog a caller draws whole: a small destructive confirm, and a large one only its buttons close. */
export const DialogStates = Native.component({
  ...GalleryDialog.dialogSampleSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryDialog.dialogSampleState,
  view: (h, model) =>
    h.view
      .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 })
      .children(
        button(h, {
          variant: 'outline',
          label: GalleryDialog.dialogSampleCopy.deleteTrigger,
          onPress: GalleryDialog.dialogSampleMessage.Opened({ dialog: 'delete' }),
        }).key('delete'),
        button(h, {
          variant: 'outline',
          label: GalleryDialog.dialogSampleCopy.renameTrigger,
          onPress: GalleryDialog.dialogSampleMessage.Opened({ dialog: 'rename' }),
        }).key('rename'),
        model.note !== '' &&
          text(h).key('note').prop('accessibilityLiveRegion', 'polite').children(model.note),
        NativeDialog.dialog(h, {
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
        NativeDialog.dialog(h, {
          key: 'rename-project',
          open: model.open === 'rename',
          size: 'lg',
          dismissible: false,
          title: GalleryDialog.dialogSampleCopy.renameTitle,
          description: GalleryDialog.dialogSampleCopy.renameText,
          onClose: GalleryDialog.dialogSampleMessage.Closed(),
          footer: NativeDialog.dialogFooter(h).children(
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
