import * as GalleryFormInputs from '@repo/application/ui/gallery-form-inputs';
import { fileInput } from '@repo/design-system/ui/web/file-input';
import { inlineEdit } from '@repo/design-system/ui/web/inline-edit';
import { phoneInput } from '@repo/design-system/ui/web/phone-input';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

/** The locked field never confirms. */
function ignoreConfirm(): undefined {
  // Nothing to confirm.
}

const layout = stylex.create({
  files: { display: 'flex', flexDirection: 'column', gap: 24, width: 420 },
  phones: { display: 'flex', flexDirection: 'column', gap: 32, width: 360 },
  edits: { display: 'flex', flexDirection: 'column', gap: 16, width: 360 },
  caption: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
});

const FileDemo = Html.component(GalleryFormInputs.fileInputSpec).make({
  ...GalleryFormInputs.fileInputState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.files).className).children(
      fileInput(h, {
        key: 'images',
        multiple: true,
        ...GalleryFormInputs.fileInputLimits,
        onFileChange: (files) =>
          GalleryFormInputs.fileInputMessage.ChangedCount({ count: files.length }),
        attrs: { 'aria-label': 'Images' },
      }),
      h.p
        .class(stylex.props(layout.caption).className)
        .children(GalleryFormInputs.fileCountLine(model.count)),
      fileInput(h, { key: 'single', attrs: { 'aria-label': 'Single' } }),
      fileInput(h, { key: 'disabled', disabled: true, attrs: { 'aria-label': 'Disabled' } }),
    ),
});

const PhoneDemo = Html.component(GalleryFormInputs.phoneInputSpec).make({
  ...GalleryFormInputs.phoneInputState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.phones).className).children(
      phoneInput(h, {
        key: 'main',
        value: model.phone,
        onChange: (value) => GalleryFormInputs.phoneInputMessage.ChangedPhone({ value }),
      }),
      h.p
        .class(stylex.props(layout.caption).className)
        .children(GalleryFormInputs.phoneNumberLine(model.phone)),
      phoneInput(h, { key: 'gb', value: GalleryFormInputs.secondPhone, defaultCountry: 'GB' }),
      phoneInput(h, { key: 'off', value: '', disabled: true }),
    ),
});

const EditDemo = Html.component(GalleryFormInputs.inlineEditSpec).make({
  ...GalleryFormInputs.inlineEditState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.edits).className).children(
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
      h.p
        .class(stylex.props(layout.caption).className)
        .children(GalleryFormInputs.lastLine(model.log)),
    ),
});

export function galleryFormInputs<M>(h: Html.H<M>) {
  return {
    'file-input': () => FileDemo(h, { key: 'gallery-file-input' }),
    'phone-input': () => PhoneDemo(h, { key: 'gallery-phone-input' }),
    'inline-edit': () => EditDemo(h, { key: 'gallery-inline-edit' }),
  };
}
