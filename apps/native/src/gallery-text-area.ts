import * as Native from '@effect/ui-native/Native';
import * as GalleryTextArea from '@repo/application/ui/gallery-text-area';
import { button } from '@repo/design-system/ui/native/button';
import { text } from '@repo/design-system/ui/native/text';
import { textArea } from '@repo/design-system/ui/native/text-area';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Demo = Native.component({
  ...GalleryTextArea.textAreaSampleSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryTextArea.textAreaSampleState,
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 16 }).children(
      textArea(h, {
        id: 'gallery-text-area-reply',
        label: GalleryTextArea.textAreaSampleCopy.label,
        description: GalleryTextArea.textAreaSampleCopy.description,
        placeholder: GalleryTextArea.textAreaSampleCopy.placeholder,
        value: model.reply,
        maxLength: GalleryTextArea.textAreaSampleCopy.maxLength,
        error: model.error ?? undefined,
        required: true,
        onUpdate: (value) => GalleryTextArea.textAreaSampleMessage.Edited({ value }),
        onSubmit: GalleryTextArea.textAreaSampleMessage.Sent(),
      }).key('reply'),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
        button(h, {
          label: GalleryTextArea.textAreaSampleCopy.send,
          variant: 'primary',
          onPress: GalleryTextArea.textAreaSampleMessage.Sent(),
        }).key('send'),
        text(h).key('sent').children(GalleryTextArea.textAreaSampleSent(model)),
      ),
      textArea(h, {
        id: 'gallery-text-area-bio',
        label: GalleryTextArea.textAreaSampleCopy.bioLabel,
        value: GalleryTextArea.textAreaSampleCopy.bio,
        maxLength: 160,
        rows: 2,
        error: GalleryTextArea.textAreaSampleCopy.bioError,
        onUpdate: (value) => GalleryTextArea.textAreaSampleMessage.Edited({ value }),
      }).key('bio'),
      textArea(h, {
        label: GalleryTextArea.textAreaSampleCopy.envLabel,
        value: GalleryTextArea.textAreaSampleCopy.env,
        rows: 2,
        mono: true,
        onUpdate: (value) => GalleryTextArea.textAreaSampleMessage.Edited({ value }),
      }).key('env'),
      textArea(h, {
        id: 'gallery-text-area-note',
        label: GalleryTextArea.textAreaSampleCopy.noteLabel,
        value: GalleryTextArea.textAreaSampleCopy.note,
        rows: 2,
        disabled: true,
        onUpdate: (value) => GalleryTextArea.textAreaSampleMessage.Edited({ value }),
      }).key('note'),
    ),
});

export function galleryTextArea<M>(h: ThemedH<M>) {
  return { 'text-area': () => Demo(h, { key: 'gallery-text-area' }) };
}
