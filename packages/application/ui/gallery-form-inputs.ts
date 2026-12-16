import type { Update } from '@repo/application/ui/update';
import type { PickedFile } from '@repo/design-system/ui/file-input-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** The demos of the file input, the phone input and inline edit, as the source gallery draws them. */

export const fileInputMessage = UiSchema.TaggedEnum({ ChangedCount: { count: Schema.Number } });
export const fileInputSpec = {
  name: 'GalleryFileInput',
  model: Schema.Struct({ count: Schema.Number }),
  message: fileInputMessage,
} as const;
export const fileInputState = {
  init: () => ({ count: 0 }),
  update: (_: unknown, { count }: typeof fileInputMessage.Type) => ({ count }),
};
export const fileInputLimits = { accept: '.png,.jpg', maxSize: 5 * 1024 * 1024 } as const;
export const fileCountLine = (count: number) => `Files: ${count}`;
/** What the device's picker returns on native: two images under the limit and one over it. */
export const sampleFiles: ReadonlyArray<PickedFile> = [
  { name: 'floor-plan.png', size: 245_760 },
  { name: 'front-desk.jpg', size: 1_153_434 },
  { name: 'aerial-scan.png', size: 6_291_456 },
];

export const phoneInputMessage = UiSchema.TaggedEnum({ ChangedPhone: { value: Schema.String } });
export const phoneInputSpec = {
  name: 'GalleryPhoneInput',
  model: Schema.Struct({ phone: Schema.String }),
  message: phoneInputMessage,
} as const;
export const phoneInputState = {
  init: () => ({ phone: '' }),
  update: (_: unknown, { value }: typeof phoneInputMessage.Type) => ({ phone: value }),
};
export const phoneNumberLine = (phone: string) => `Number: ${phone || 'none'}`;
export const secondPhone = '020 7946 0958';

export const inlineEditMessage = UiSchema.TaggedEnum({
  Renamed: { value: Schema.String },
  Cancelled: {},
  ChangedEmpty: { value: Schema.String },
});
export const inlineEditSpec = {
  name: 'GalleryInlineEdit',
  model: Schema.Struct({ title: Schema.String, empty: Schema.String, log: Schema.String }),
  message: inlineEditMessage,
} as const;
type InlineModel = typeof inlineEditSpec.model.Type;
const inlineEditDef = Component.define(inlineEditSpec);
const inlineEditUpdate = inlineEditDef.update({
  Renamed: ($, { value }) => $.evolve({ title: value, log: `confirmed ${value}` }),
  Cancelled: ($) => $.evolve({ log: 'cancelled' }),
  ChangedEmpty: ($, { value }) => $.evolve({ empty: value }),
});
export const inlineEditState = {
  init: (): InlineModel => ({ title: 'Quarterly report', empty: '', log: 'none' }),
  update: ($: Update<typeof inlineEditDef>, message: typeof inlineEditMessage.Type) =>
    inlineEditUpdate($, message),
};
export const lastLine = (log: string) => `Last: ${log}`;
