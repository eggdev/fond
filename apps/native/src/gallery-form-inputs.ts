import * as Native from '@effect/ui-native/Native';
import * as GalleryFormInputs from '@repo/application/ui/gallery-form-inputs';
import { fileInput } from '@repo/design-system/ui/native/file-input';
import { inlineEdit } from '@repo/design-system/ui/native/inline-edit';
import { phoneInput } from '@repo/design-system/ui/native/phone-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The locked field never confirms. */
function ignoreConfirm(): undefined {
  // Nothing to confirm.
}

/** The caption style of the source: 14 points in the muted foreground. */
const caption = (h: { readonly reads: { readonly theme: { readonly fgMuted: string } } }) => ({
  color: h.reads.theme.fgMuted,
  fontSize: 14,
  lineHeight: 20,
});
const pickAll = () => Promise.resolve(GalleryFormInputs.sampleFiles);
const pickOne = () => Promise.resolve(GalleryFormInputs.sampleFiles.slice(0, 1));

const FileDemo = Native.component({
  ...GalleryFormInputs.fileInputSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryFormInputs.fileInputState,
  view: (h, model) =>
    h.view.style({ gap: 24, width: 420, maxWidth: '100%' }).children(
      fileInput(h, {
        key: 'images',
        multiple: true,
        ...GalleryFormInputs.fileInputLimits,
        pickFiles: pickAll,
        onFileChange: (files) =>
          GalleryFormInputs.fileInputMessage.ChangedCount({ count: files.length }),
        attrs: { 'aria-label': 'Images' },
      }),
      h.text.style(caption(h)).children(GalleryFormInputs.fileCountLine(model.count)),
      fileInput(h, { key: 'single', pickFiles: pickOne, attrs: { 'aria-label': 'Single' } }),
      fileInput(h, { key: 'disabled', disabled: true, attrs: { 'aria-label': 'Disabled' } }),
    ),
});

const PhoneDemo = Native.component({
  ...GalleryFormInputs.phoneInputSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryFormInputs.phoneInputState,
  view: (h, model) =>
    h.view.style({ gap: 32, width: 360, maxWidth: '100%' }).children(
      phoneInput(h, {
        key: 'main',
        value: model.phone,
        onChange: (value) => GalleryFormInputs.phoneInputMessage.ChangedPhone({ value }),
      }),
      h.text.style(caption(h)).children(GalleryFormInputs.phoneNumberLine(model.phone)),
      phoneInput(h, { key: 'gb', value: GalleryFormInputs.secondPhone, defaultCountry: 'GB' }),
      phoneInput(h, { key: 'off', value: '', disabled: true }),
    ),
});

const EditDemo = Native.component({
  ...GalleryFormInputs.inlineEditSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryFormInputs.inlineEditState,
  view: (h, model) =>
    h.view.style({ gap: 16, width: 360, maxWidth: '100%' }).children(
      inlineEdit(h, {
        key: 'title',
        value: model.title,
        onConfirm: (value) => GalleryFormInputs.inlineEditMessage.Renamed({ value }),
        onCancel: () => GalleryFormInputs.inlineEditMessage.Cancelled(),
      }),
      inlineEdit(h, {
        key: 'empty',
        value: model.empty,
        onConfirm: (value) => GalleryFormInputs.inlineEditMessage.ChangedEmpty({ value }),
        placeholder: 'Add a subtitle',
      }),
      inlineEdit(h, {
        key: 'locked',
        value: 'Locked title',
        onConfirm: ignoreConfirm,
        disabled: true,
      }),
      h.text.style(caption(h)).children(GalleryFormInputs.lastLine(model.log)),
    ),
});

export function galleryFormInputs<M>(h: ThemedH<M>) {
  return {
    'file-input': () => FileDemo(h, { key: 'gallery-file-input' }),
    'phone-input': () => PhoneDemo(h, { key: 'gallery-phone-input' }),
    'inline-edit': () => EditDemo(h, { key: 'gallery-inline-edit' }),
  };
}
