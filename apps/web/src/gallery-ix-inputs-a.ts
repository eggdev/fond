import { space } from '@repo/design-system/ui/tokens.stylex';
import { ixExpandingSearch } from '@repo/design-system/ui/web/ix-expanding-search';
import { ixFloatingLabel } from '@repo/design-system/ui/web/ix-floating-label';
import { ixInlineValidation } from '@repo/design-system/ui/web/ix-inline-validation';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  floatingStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    width: 'calc(var(--spacing) * 80)',
  },
  validationStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: 'calc(var(--spacing) * 90)',
  },
  searchStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[8],
  },
  searchSlot: {
    width: 'calc(var(--spacing) * 90)',
  },
});

const validateEmail = (value: string) => {
  if (value.length === 0) {
    return 'Enter your email address.';
  }
  return /^\S+@\S+\.\S+$/u.test(value) ? null : "That doesn't look like an email address.";
};

const validateUsername = (value: string) =>
  value.length >= 3
    ? null
    : 'Usernames need at least three characters, so keep typing until this message goes away.';

const ValidationDemoMessage = UiSchema.TaggedEnum({
  ChangedEmail: { value: Schema.String },
  ChangedUsername: { value: Schema.String },
});

const InlineValidationDemo = Html.component({
  name: 'GalleryIxInlineValidation',
  model: Schema.Struct({ email: Schema.String, username: Schema.String }),
  message: ValidationDemoMessage,
}).make({
  init: () => ({ email: '', username: '' }),
  update: {
    ChangedEmail: ($, { value }) => $.evolve({ email: value }),
    ChangedUsername: ($, { value }) => $.evolve({ username: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.validationStack).className).children(
      ixInlineValidation(h, {
        key: 'email',
        label: 'Email',
        value: model.email,
        onChange: (value) => ValidationDemoMessage.ChangedEmail({ value }),
        validate: validateEmail,
        hint: 'We never share your email.',
        type: 'email',
        placeholder: 'you@example.com',
        autoComplete: 'email',
      }),
      ixInlineValidation(h, {
        key: 'username',
        label: 'Username',
        value: model.username,
        onChange: (value) => ValidationDemoMessage.ChangedUsername({ value }),
        validate: validateUsername,
        reserveLines: 2,
        required: true,
        placeholder: 'ada',
      }),
    ),
});

function floatingLabelDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.floatingStack).className).children(
    ixFloatingLabel(h, {
      key: 'email',
      label: 'Email',
      type: 'email',
      hint: 'We never share it',
    }),
    ixFloatingLabel(h, {
      key: 'name',
      label: 'Display name',
      defaultValue: 'Ada',
      maxLength: 20,
      hint: 'Shown on your profile',
      required: true,
    }),
    ixFloatingLabel(h, {
      key: 'code',
      label: 'Invite code',
      invalid: true,
      hint: 'That code has expired',
    }),
    ixFloatingLabel(h, {
      key: 'locked',
      label: 'Workspace',
      defaultValue: 'Acme',
      disabled: true,
    }),
  );
}

function expandingSearchDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.searchStack).className).children(
    h.div.class(stylex.props(layout.searchSlot).className).children(
      ixExpandingSearch(h, {
        key: 'right',
        label: 'Search projects',
        placeholder: 'Search projects',
      }),
    ),
    h.div.class(stylex.props(layout.searchSlot).className).children(
      ixExpandingSearch(h, {
        key: 'left',
        align: 'left',
        label: 'Search people',
        placeholder: 'Search people',
        defaultOpen: true,
        defaultValue: 'design',
        resultCount: 7,
      }),
    ),
  );
}

export function galleryIxInputsA<M>(h: Html.H<M>) {
  return {
    'ix-floating-label': () => floatingLabelDemo(h),
    'ix-inline-validation': () => InlineValidationDemo(h, { key: 'gallery-ix-inline-validation' }),
    'ix-expanding-search': () => expandingSearchDemo(h),
  };
}
