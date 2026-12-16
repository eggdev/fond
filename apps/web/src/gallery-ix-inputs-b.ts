import { color, space, text } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { ixOtpInput } from '@repo/design-system/ui/web/ix-otp-input';
import { ixPasswordStrength } from '@repo/design-system/ui/web/ix-password-strength';
import { ixTagInput } from '@repo/design-system/ui/web/ix-tag-input';
import { label } from '@repo/design-system/ui/web/label';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Eye, EyeOff } from 'lucide';

const layout = stylex.create({
  tagColumn: {
    display: 'flex',
    flexDirection: 'column',
    width: 'calc(var(--spacing) * 105)',
    maxWidth: '100%',
    gap: space[6],
  },
  otpColumn: {
    display: 'flex',
    flexDirection: 'column',
    width: 'calc(var(--spacing) * 105)',
    maxWidth: '100%',
    gap: space[6],
  },
  pwColumn: {
    display: 'flex',
    flexDirection: 'column',
    width: 'calc(var(--spacing) * 90)',
    maxWidth: '100%',
    gap: space[3],
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  pwInputWrap: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  echo: {
    margin: 0,
    color: color.fgMuted,
    fontSize: text.caption,
    lineHeight: space[5],
  },
});

const TagDemoMessage = UiSchema.TaggedEnum({
  Changed: { tags: Schema.Array(Schema.String) },
});

const TagDemo = Html.component({
  name: 'GalleryIxTagInputDemo',
  model: Schema.Struct({ tags: Schema.Array(Schema.String) }),
  message: TagDemoMessage,
}).make({
  init: () => ({ tags: ['Design', 'Motion', 'Layout', 'Typography'] }),
  update: {
    Changed: ($, { tags }) => $.evolve({ tags }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.tagColumn).className).children(
      ixTagInput(h, {
        key: 'topics',
        label: 'Topics',
        value: model.tags,
        onChange: (tags) => TagDemoMessage.Changed({ tags }),
      }),
      h.p
        .key('echo')
        .class(stylex.props(layout.echo).className)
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

const OtpDemo = Html.component({
  name: 'GalleryIxOtpInputDemo',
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
    h.div.class(stylex.props(layout.otpColumn).className).children(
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
      h.div
        .key('actions')
        .class(stylex.props(layout.row).className)
        .children(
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

const PasswordDemo = Html.component({
  name: 'GalleryIxPasswordStrengthDemo',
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
    h.div.class(stylex.props(layout.pwColumn).className).children(
      label(h, { htmlFor: 'ix-pw-input' }).children('Password'),
      h.div.class(stylex.props(layout.row).className).children(
        h.div.class(stylex.props(layout.pwInputWrap).className).children(
          input(h)
            .attrs({
              id: 'ix-pw-input',
              type: model.visible ? 'text' : 'password',
              placeholder: 'Choose a password',
            })
            .value(model.value)
            .on('input', ({ value }) => PwDemoMessage.Changed({ value })),
        ),
        button(h, {
          variant: 'outline',
          size: 'sm',
          onPress: PwDemoMessage.Toggled(),
        })
          .attrs({
            'aria-label': model.visible ? 'Hide password' : 'Show password',
            'aria-pressed': model.visible ? 'true' : 'false',
          })
          .children(icon(h, { icon: model.visible ? EyeOff : Eye, size: 15 })),
      ),
      ixPasswordStrength(h, { key: 'pw', value: model.value }),
    ),
});

export function galleryIxInputsB<M>(h: Html.H<M>) {
  return {
    'ix-tag-input': () => TagDemo(h, { key: 'gallery-ix-tag-input' }),
    'ix-otp-input': () => OtpDemo(h, { key: 'gallery-ix-otp-input' }),
    'ix-password-strength': () => PasswordDemo(h, { key: 'gallery-ix-password-strength' }),
  };
}
