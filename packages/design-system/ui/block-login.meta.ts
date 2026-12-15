import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockLoginMeta = {
  component: 'blockLogin',
  whenNotToUse: [],
  aliases: ['sign in', 'sign-in form', 'log in', 'sign up', 'magic code', 'passwordless'],
  example:
    "blockLogin(h, { key: 'login', layout: 'code', codeSentTo: model.codeSentTo, codeStatus: model.codeStatus, codeError: model.codeError, resendInSeconds: model.resendIn, error: model.error, notice: model.notice, done: model.signedIn, pending: model.pending, onSubmitEmail: (email) => Message.SubmitEmail({ email }), onVerifyCode: ({ email, code }) => Message.VerifyCode({ email, code }), onResendCode: (email) => Message.ResendCode({ email }), onChangeEmail: () => Message.ChangeEmail(), onPasskey: () => Message.Passkey() })",
} satisfies ComponentMeta;
