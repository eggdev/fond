import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { input } from '@repo/design-system/ui/native/input';
import { ixOtpInput } from '@repo/design-system/ui/native/ix-otp-input';
import { ixPasswordStrength } from '@repo/design-system/ui/native/ix-password-strength';
import { ixTagInput } from '@repo/design-system/ui/native/ix-tag-input';
import { label } from '@repo/design-system/ui/native/label';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const TagDemoMessage = UiSchema.TaggedEnum({
  Changed: { tags: Schema.Array(Schema.String) },
});

const TagDemo = Native.component({
  name: 'NativeGalleryIxTagInputDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ tags: Schema.Array(Schema.String) }),
  message: TagDemoMessage,
}).make({
  init: () => ({ tags: ['Design', 'Motion', 'Layout', 'Typography'] }),
  update: {
    Changed: ($, { tags }) => $.evolve({ tags }),
  },
  view: (h, model) =>
    h.view.style({ width: 420, maxWidth: '100%', gap: 24 }).children(
      ixTagInput(h, {
        key: 'topics',
        label: 'Topics',
        value: model.tags,
        onChange: (tags) => TagDemoMessage.Changed({ tags }),
      }),
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 13, lineHeight: 20 })
        .children(`Topics: ${model.tags.join(', ') || 'none'}`),
      ixTagInput(h, {
        key: 'limited',
        label: 'Limited',
        defaultValue: ['one', 'two'],
        max: 4,
        placeholder: 'Up to four',
        validate: (candidate) => !/^\d/u.test(candidate),
      }),
    ),
});

const OtpDemoMessage = UiSchema.TaggedEnum({
  Edited: {},
  Completed: { value: Schema.String },
  Cleared: {},
  Focused: {},
});

const OtpDemo = Native.component({
  name: 'NativeGalleryIxOtpInputDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    status: Schema.Literals(['idle', 'error', 'success']),
    clearToken: Schema.Number,
    focusToken: Schema.Number,
  }),
  message: OtpDemoMessage,
}).make({
  init: () => ({ status: 'idle' as const, clearToken: 0, focusToken: 0 }),
  update: {
    Edited: ($) => ($.model.status === 'idle' ? $.model : $.evolve({ status: 'idle' })),
    Completed: ($, { value }) => $.evolve({ status: value === '123456' ? 'success' : 'error' }),
    Cleared: ($) => $.evolve({ status: 'idle', clearToken: (current) => current + 1 }),
    Focused: ($) => $.evolve({ focusToken: (current) => current + 1 }),
  },
  view: (h, model) =>
    h.view.style({ width: 420, maxWidth: '100%', gap: 24 }).children(
      ixOtpInput(h, {
        key: 'code',
        status: model.status,
        hint: 'Enter the 6-digit code',
        errorMessage: 'That code did not match',
        successMessage: 'Code accepted',
        clearToken: model.clearToken,
        focusToken: model.focusToken,
        onChange: () => OtpDemoMessage.Edited(),
        onComplete: (value) => OtpDemoMessage.Completed({ value }),
      }),
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Clear',
          onPress: OtpDemoMessage.Cleared(),
        }).key('clear'),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Focus first',
          onPress: OtpDemoMessage.Focused(),
        }).key('focus'),
      ),
      ixOtpInput(h, {
        key: 'access',
        length: 4,
        mode: 'alphanumeric',
        defaultValue: 'A1',
        groupEvery: 2,
        label: 'Access code',
        hint: 'Letters and digits',
      }),
    ),
});

const PwDemoMessage = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Toggled: {},
});

const PasswordDemo = Native.component({
  name: 'NativeGalleryIxPasswordStrengthDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    value: Schema.String,
    visible: Schema.Boolean,
  }),
  message: PwDemoMessage,
}).make({
  init: () => ({ value: '', visible: false }),
  update: {
    Changed: ($, { value }) => $.evolve({ value }),
    Toggled: ($) => $.evolve({ visible: !$.model.visible }),
  },
  view: (h, model) =>
    h.view.style({ width: 360, maxWidth: '100%', gap: 12 }).children(
      label(h).children('Password'),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
        h.view.style({ flex: 1 }).children(
          input(h)
            .value(model.value)
            .prop('secureTextEntry', !model.visible)
            .prop('placeholder', 'Choose a password')
            .prop('accessibilityLabel', 'Password')
            .prop('autoCapitalize', 'none')
            .prop('autoCorrect', false)
            .on('input', ({ value }) => PwDemoMessage.Changed({ value })),
        ),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: model.visible ? 'Hide password' : 'Show password',
          onPress: PwDemoMessage.Toggled(),
        }),
      ),
      ixPasswordStrength(h, { key: 'pw', value: model.value }),
    ),
});

export function galleryIxInputsB<M>(h: ThemedH<M>) {
  return {
    'ix-tag-input': () => TagDemo(h, { key: 'gallery-ix-tag-input' }),
    'ix-otp-input': () => OtpDemo(h, { key: 'gallery-ix-otp-input' }),
    'ix-password-strength': () => PasswordDemo(h, { key: 'gallery-ix-password-strength' }),
  };
}
