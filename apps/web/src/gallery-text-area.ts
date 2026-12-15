import * as GalleryTextArea from '@repo/application/ui/gallery-text-area';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import { button } from '@repo/design-system/ui/web/button';
import { text } from '@repo/design-system/ui/web/text';
import { textArea } from '@repo/design-system/ui/web/text-area';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: 16, width: '100%', maxWidth: 420 },
  row: { display: 'flex', alignItems: 'center', gap: 12 },
});

const Demo = Html.component(GalleryTextArea.textAreaSampleSpec).make({
  ...GalleryTextArea.textAreaSampleState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.stack).className).children(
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
        submitShortcut: appShortcuts['reply.send'],
      }),
      h.div.class(stylex.props(layout.row).className).children(
        button(h, {
          label: GalleryTextArea.textAreaSampleCopy.send,
          variant: 'primary',
          onPress: GalleryTextArea.textAreaSampleMessage.Sent(),
        }),
        text(h).children(GalleryTextArea.textAreaSampleSent(model)),
      ),
      textArea(h, {
        id: 'gallery-text-area-bio',
        label: GalleryTextArea.textAreaSampleCopy.bioLabel,
        value: GalleryTextArea.textAreaSampleCopy.bio,
        maxLength: 160,
        rows: 2,
        error: GalleryTextArea.textAreaSampleCopy.bioError,
        onUpdate: (value) => GalleryTextArea.textAreaSampleMessage.Edited({ value }),
      }),
      textArea(h, {
        id: 'gallery-text-area-env',
        label: GalleryTextArea.textAreaSampleCopy.envLabel,
        value: GalleryTextArea.textAreaSampleCopy.env,
        rows: 2,
        mono: true,
        onUpdate: (value) => GalleryTextArea.textAreaSampleMessage.Edited({ value }),
      }),
      textArea(h, {
        id: 'gallery-text-area-note',
        label: GalleryTextArea.textAreaSampleCopy.noteLabel,
        value: GalleryTextArea.textAreaSampleCopy.note,
        rows: 2,
        disabled: true,
        onUpdate: (value) => GalleryTextArea.textAreaSampleMessage.Edited({ value }),
      }),
    ),
});

export function galleryTextArea<M>(h: Html.H<M>) {
  return { 'text-area': () => Demo(h, { key: 'gallery-text-area' }) };
}
