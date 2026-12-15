import * as Native from '@effect/ui-native/Native';
import * as GalleryInputOtp from '@repo/application/ui/gallery-input-otp';
import type { InputOTPContext } from '@repo/design-system/ui/input-otp-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as InputOtp from '@repo/design-system/ui/native/input-otp';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const digits = (count: number) => globalThis.Array.from({ length: count }, (_, index) => index);

const Demo = Native.component({
  ...GalleryInputOtp.otpSampleSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryInputOtp.otpSampleState,
  view: (h, model) => {
    const lines = GalleryInputOtp.otpSampleLines(model);
    const caption = (text: string) =>
      h.text
        .style({
          color: h.reads.theme.fgMuted,
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 14,
          lineHeight: 20,
        })
        .children(text);
    const slots = (otp: InputOTPContext, from: number, to: number) =>
      InputOtp.inputOTPGroup(h).children(
        digits(to - from).map((offset) =>
          InputOtp.inputOTPSlot(h, otp, from + offset).key(`s${from + offset}`),
        ),
      );
    return h.view.style({ flexDirection: 'column', gap: 24 }).children(
      InputOtp.inputOTP(h, {
        key: 'code',
        maxLength: 6,
        value: model.value,
        onChange: (value) => GalleryInputOtp.otpSampleMessage.Changed({ value }),
        onComplete: (value) => GalleryInputOtp.otpSampleMessage.Completed({ value }),
        attrs: { 'aria-label': 'Verification code' },
        view: (otp) => [slots(otp, 0, 3), InputOtp.inputOTPSeparator(h), slots(otp, 3, 6)],
      }),
      caption(lines.value),
      InputOtp.inputOTP(h, {
        key: 'sign-in',
        maxLength: 6,
        label: GalleryInputOtp.otpSignInCopy.label,
        hint: GalleryInputOtp.otpSignInCopy.hint,
        groupEvery: 3,
        value: model.signIn,
        status: model.signInStatus,
        errorMessage: GalleryInputOtp.otpSignInCopy.errorMessage,
        successMessage: GalleryInputOtp.otpSignInCopy.successMessage,
        onChange: (value) => GalleryInputOtp.otpSampleMessage.SignInChanged({ value }),
        onComplete: (value) => GalleryInputOtp.otpSampleMessage.SignInCompleted({ value }),
      }),
      InputOtp.inputOTP(h, {
        key: 'recovery',
        maxLength: 8,
        mode: 'alphanumeric',
        label: GalleryInputOtp.otpSignInCopy.recoveryLabel,
        hint: GalleryInputOtp.otpSignInCopy.recoveryHint,
        groupEvery: 4,
        fill: true,
      }),
      InputOtp.inputOTP(h, {
        key: 'pin',
        maxLength: 4,
        pattern: '^[0-9]+$',
        attrs: { 'aria-label': 'PIN' },
        view: (otp) => slots(otp, 0, 4),
      }),
      InputOtp.inputOTP(h, {
        key: 'paste',
        maxLength: 6,
        pasteTransformer: (text) => text.replaceAll(/\D/gu, ''),
        attrs: { 'aria-label': 'Pasted code' },
        view: (otp) => [slots(otp, 0, 3), slots(otp, 3, 6)],
      }),
      InputOtp.inputOTP(h, {
        key: 'plain',
        maxLength: 4,
        pushPasswordManagerStrategy: 'none',
        attrs: { 'aria-label': 'Plain code' },
        view: (otp) => slots(otp, 0, 4),
      }),
      InputOtp.inputOTP(h, {
        key: 'locked',
        maxLength: 4,
        value: '12',
        disabled: true,
        attrs: { 'aria-label': 'Locked code' },
        view: (otp) => slots(otp, 0, 4),
      }),
      InputOtp.inputOTP(h, {
        key: 'checking',
        maxLength: 6,
        value: GalleryInputOtp.otpSampleCode,
        label: 'Code under check',
        pending: true,
      }),
      InputOtp.inputOTP(h, {
        key: 'digits',
        maxLength: 6,
        value: model.digits,
        onChange: (value) => GalleryInputOtp.otpSampleMessage.TriedDigits({ value }),
        attrs: { 'aria-label': 'Digits only' },
        view: (otp) => slots(otp, 0, 6),
      }),
      caption(lines.digits),
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
        button(h, {
          label: 'Fill digits',
          variant: 'outline',
          size: 'sm',
          onPress: GalleryInputOtp.otpSampleMessage.FilledDigits(),
        }).key('fill'),
        button(h, {
          label: 'Clear digits',
          variant: 'outline',
          size: 'sm',
          onPress: GalleryInputOtp.otpSampleMessage.ClearedDigits(),
        }).key('clear'),
      ),
    );
  },
});

export function galleryInputOtp<M>(h: ThemedH<M>) {
  return { 'input-otp': () => Demo(h, { key: 'gallery-input-otp' }) };
}
