import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inputOtpMeta = {
  component: 'inputOTP',
  whenNotToUse: [],
  aliases: ['OTP', 'one-time code', 'verification code', 'PIN field'],
  example:
    "inputOTP(h, { key: 'sign-in', maxLength: 6, label: 'Six-digit code', hint: 'Sent to ada@example.com.', groupEvery: 3, value: model.code, status: model.codeStatus, errorMessage: 'That code is not right. Check the email and try again.', onChange: (value) => Message.CodeChanged({ value }), onComplete: (value) => Message.CodeCompleted({ value }) })",
} satisfies ComponentMeta;
