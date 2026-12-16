import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockMagicLinkMeta = {
  component: 'blockMagicLink',
  whenNotToUse: [],
  aliases: ['magic link', 'passwordless sign-in', 'email link sign-in'],
  example:
    "blockMagicLink(h, { key: 'magic-link', subject: 'Your Fernhill sign-in link', legal: { termsHref: '/terms', privacyHref: '/privacy' }, sentTo: model.sentTo, resendInSeconds: model.resendIn, error: model.error, notice: model.notice, done: model.signedIn, pending: model.pending, onSubmit: (email) => Message.Submit({ email }), onResend: (email) => Message.Resend({ email }), onChangeEmail: () => Message.ChangeEmail() })",
} satisfies ComponentMeta;
