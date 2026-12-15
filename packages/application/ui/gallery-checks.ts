import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const stringList = Schema.Array(Schema.String);
const Message = UiSchema.TaggedEnum({
  ChangedControlled: { checked: Schema.Boolean },
  ChangedChild: { index: Schema.Number, checked: Schema.Boolean },
  ChangedParent: { checked: Schema.Boolean },
  ChangedGroup: { group: Schema.Literals(['fruit', 'days', 'channels']), value: stringList },
});

export const checksGallerySpec = {
  name: 'GalleryChecks',
  props: Schema.Struct({ scene: Schema.Literals(['checkbox', 'switch', 'checkbox-group']) }),
  model: Schema.Struct({
    checked: Schema.Boolean,
    children: Schema.Array(Schema.Boolean),
    fruit: stringList,
    days: stringList,
    channels: stringList,
  }),
  message: Message,
} as const;
const definition = Component.define(checksGallerySpec);
const update = definition.update({
  ChangedControlled: ($, { checked }) => $.evolve({ checked }),
  ChangedChild: ($, { index, checked }) =>
    $.evolve({ children: $.model.children.map((old, i) => (i === index ? checked : old)) }),
  ChangedParent: ($, { checked }) => $.evolve({ children: [checked, checked] }),
  ChangedGroup: ($, { group, value }) => $.evolve({ [group]: value }),
});
export const checksGalleryState = {
  init: () => ({
    checked: false,
    children: [false, false],
    fruit: ['banana', 'cherry'],
    days: [],
    channels: ['email'],
  }),
  update: ($: Update<typeof definition>, message: typeof Message.Type) => update($, message),
};
type GalleryModel = typeof checksGallerySpec.model.Type;

const controlled = (model: GalleryModel, id: string) => ({
  id,
  label: `Controlled: ${model.checked ? 'on' : 'off'}`,
  checked: model.checked,
  onCheckedChange: (checked: boolean) => Message.ChangedControlled({ checked }),
});

export function demoCheckboxes(model: GalleryModel) {
  return [
    { id: 'terms', label: 'Accept terms' },
    { id: 'news', label: 'Newsletter', defaultChecked: true },
    { id: 'off', label: 'Disabled', disabled: true },
    { id: 'off-on', label: 'Disabled checked', defaultChecked: true, disabled: true },
    controlled(model, 'controlled'),
    { id: 'mixed', label: 'Indeterminate', defaultChecked: 'indeterminate' as const },
    {
      id: 'mixed-off',
      label: 'Indeterminate disabled',
      defaultChecked: 'indeterminate' as const,
      disabled: true,
    },
    {
      id: 'parent',
      label: 'Select all',
      checked:
        model.children.every(Boolean) ||
        (model.children.some(Boolean) ? ('indeterminate' as const) : false),
      onCheckedChange: (checked: boolean) => Message.ChangedParent({ checked }),
    },
    ...model.children.map((checked, index) => ({
      id: `child-${index ? 'b' : 'a'}`,
      label: `Child ${index ? 'B' : 'A'}`,
      checked,
      onCheckedChange: (value: boolean) => Message.ChangedChild({ index, checked: value }),
    })),
  ];
}
export function demoSwitches(model: GalleryModel) {
  return [
    { id: 'airplane', label: 'Airplane mode' },
    { id: 'notify', label: 'Notifications', defaultChecked: true },
    { id: 'switch-off', label: 'Disabled', disabled: true },
    { id: 'switch-off-on', label: 'Disabled on', defaultChecked: true, disabled: true },
    controlled(model, 'switch-controlled'),
  ];
}
export function demoGroups<Content>(
  model: GalleryModel,
  channelContent: {
    email: Content;
    push: Content;
    emailDescription: Content;
    pushDescription: Content;
  },
) {
  const group = (key: 'fruit' | 'days' | 'channels', label: string) => ({
    key,
    label,
    value: model[key],
    onValueChange: (value: string[]) => Message.ChangedGroup({ group: key, value }),
  });
  return [
    {
      ...group('fruit', 'Fruit'),
      name: 'fruit',
      options: [
        { value: 'apple', label: 'Apple', description: 'Crisp and sweet' },
        { value: 'banana', label: 'Banana', description: 'Rich in potassium' },
        { value: 'cherry', label: 'Cherry' },
        { value: 'durian', label: 'Durian', description: 'Not available', disabled: true },
      ],
    },
    {
      ...group('days', 'Days'),
      orientation: 'horizontal' as const,
      options: ['Mon', 'Tue', 'Wed'].map((day) => ({ value: day.toLowerCase(), label: day })),
    },
    {
      ...group('channels', 'Channels'),
      options: [
        {
          value: 'email',
          label: channelContent.email,
          description: channelContent.emailDescription,
        },
        { value: 'push', label: channelContent.push, description: channelContent.pushDescription },
        { value: 'sms', label: 'SMS', description: '' },
      ],
    },
  ];
}
