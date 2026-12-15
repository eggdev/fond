import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockLoginOptions } from '@repo/design-system/ui/block-login-options';
import * as BlockLoginState from '@repo/design-system/ui/block-login-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import * as InputOtp from '@repo/design-system/ui/native/input-otp';
import { loginNativeSignupFlow } from '@repo/design-system/ui/native/internal/block-login-signup';
import * as BlockLoginViews from '@repo/design-system/ui/native/internal/block-login-views';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';
import { ArrowRight, Building2, KeyRound, ShieldCheck } from 'lucide';

const Control = Native.component({
  ...BlockLoginState.blockLoginSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockLoginState.blockLoginState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const l = BlockLoginState.loginLabels(props);
    const err = (key: string) => model.errors[key];
    const pending = (intent: Parameters<typeof BlockLoginState.loginPending>[1]) =>
      BlockLoginState.loginPending(props, intent);
    const serverNote = () =>
      BlockLoginViews.loginNativeServerNote(h, theme, props.error, props.notice);

    const titleText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 18,
      lineHeight: 26,
      fontWeight: '500' as const,
      color: theme.fg,
    };
    const ledeText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fgMuted,
    };

    // A link is 44pt high, as touch needs. While its intent is pending it draws a spinner,
    // reads as busy and takes no press, as web's does.
    const linkBtn = (
      key: string,
      label: string,
      onPress: typeof BlockLoginState.BlockLoginMessage.Type,
      busy = false,
    ) =>
      (busy
        ? h.view
        : Pressable(h, {
            onPress,
            props: { pressedStyle: { opacity: 0.7 } },
          })
      )
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { disabled: busy, busy })
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: NativeTokens.nativeMetrics.spacing * 11,
        })
        .children(
          busy && spinner(h, { size: 'sm', label }),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 14,
              fontWeight: '600',
              color: busy ? theme.fgMuted : theme.accent,
            })
            .children(label),
        );

    const emailStep = (heading: string) =>
      h.view
        .key('code-email')
        .style({ gap: 0 })
        .children(
          h.text.style(titleText).children(heading),
          h.text.style({ ...ledeText, marginTop: 4 }).children(l.codeLede),
          BlockLoginViews.loginNativeField(
            h,
            theme,
            { label: l.workEmail, error: err('email'), marginTop: 18 },
            BlockLoginViews.loginNativeTextInput(h, 'email', model.email, l.emailPlaceholder),
          ),
          serverNote(),
          BlockLoginViews.loginNativePrimaryBtn(
            h,
            'continue-email',
            l.continue,
            BlockLoginState.BlockLoginMessage.ContinuedEmail(),
            10,
            pending('email'),
          ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 })
            .children(
              h.view.style({
                flex: 1,
                height: NativeTokens.nativeMetrics.hairline,
                backgroundColor: theme.line,
              }),
              h.text.style({ fontSize: 12, color: theme.fgMuted }).children(l.or),
              h.view.style({
                flex: 1,
                height: NativeTokens.nativeMetrics.hairline,
                backgroundColor: theme.line,
              }),
            ),
          h.view
            .style({ gap: 8 })
            .children(
              BlockLoginViews.loginNativeMethodBtn(
                h,
                'passkey',
                l.passkey,
                KeyRound,
                BlockLoginState.BlockLoginMessage.UsedPasskey(),
                true,
                pending('passkey'),
              ),
              BlockLoginViews.loginNativeMethodBtn(
                h,
                'work',
                l.workAccount,
                Building2,
                BlockLoginState.BlockLoginMessage.UsedWorkAccount(),
                false,
                pending('workAccount'),
              ),
              BlockLoginViews.loginNativeMethodBtn(
                h,
                'sso',
                l.sso,
                ShieldCheck,
                BlockLoginState.BlockLoginMessage.UsedSso(),
                false,
                pending('sso'),
              ),
            ),
        );

    const codeStep = () => {
      const check = BlockLoginState.loginCodeStatus(props, model);
      return h.view
        .key('code-code')
        .style({ gap: 0 })
        .children(
          h.text.style(titleText).children(l.checkTitle),
          h.text
            .style({ ...ledeText, marginTop: 4 })
            .children(`${l.checkLede} ${props.codeSentTo ?? ''}. ${l.checkLedeEnd}`),
          h.view.style({ marginTop: 16 }).children(
            InputOtp.inputOTP(h, {
              key: 'login-otp',
              maxLength: BlockLoginState.LOGIN_CODE_LENGTH,
              mode: 'numeric',
              groupEvery: 3,
              label: l.codeLabel,
              autoFocus: true,
              fill: true,
              value: model.code,
              status: check.status,
              errorMessage: check.message,
              pending: pending('code'),
              labels: { pending: l.checking },
              onChange: (value: string) => BlockLoginState.BlockLoginMessage.CodeEdited({ value }),
              onComplete: (value: string) =>
                BlockLoginState.BlockLoginMessage.VerifiedCode({ value }),
            }),
          ),
          serverNote(),
          BlockLoginViews.loginNativePrimaryBtn(
            h,
            'verify-code',
            l.verify,
            BlockLoginState.BlockLoginMessage.VerifiedCode({ value: null }),
            14,
            pending('code'),
            ArrowRight,
          ),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 16,
            })
            .children(
              linkBtn(
                'change-email',
                l.changeEmail,
                BlockLoginState.BlockLoginMessage.ChangedEmail(),
              ),
              props.resendInSeconds > 0
                ? h.text
                    .key('resend-wait')
                    .style({ ...ledeText, fontVariant: ['tabular-nums'] })
                    .children(`${l.resendIn} ${props.resendInSeconds} ${l.seconds}`)
                : linkBtn(
                    'resend-now',
                    l.resend,
                    BlockLoginState.BlockLoginMessage.ResentCode(),
                    pending('resend'),
                  ),
            ),
        );
    };

    const codeFlow = (heading: string) => {
      if (props.done) {
        return BlockLoginViews.loginNativeDoneView(h, theme, 'code', l.doneTitle, l.doneLede);
      }
      return props.codeSentTo === undefined ? emailStep(heading) : codeStep();
    };

    const passwordFlow = () =>
      props.done
        ? BlockLoginViews.loginNativeDoneView(h, theme, 'password', l.doneTitle, l.doneLede)
        : h.view
            .key('password-form')
            .style({ gap: 0 })
            .children(
              h.view
                .style({ alignItems: 'center', gap: 4 })
                .children(
                  BlockLoginViews.loginNativeLogoTile(theme, h),
                  h.text.style({ ...titleText, marginTop: 16 }).children(l.passwordTitle),
                  h.text.style({ ...ledeText, textAlign: 'center' }).children(l.passwordLede),
                ),
              BlockLoginViews.loginNativeField(
                h,
                theme,
                { label: l.email, error: err('pwEmail'), marginTop: 18 },
                BlockLoginViews.loginNativeTextInput(
                  h,
                  'pwEmail',
                  model.pwEmail,
                  l.emailPlaceholder,
                ),
              ),
              BlockLoginViews.loginNativeField(
                h,
                theme,
                { label: l.password, error: err('pw'), marginTop: 8 },
                BlockLoginViews.loginNativePasswordInput(
                  h,
                  theme,
                  'pw',
                  model.pw,
                  model.showPw,
                  'showPw',
                  l,
                ),
              ),
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 8,
                })
                .children(
                  NativeCheckbox.checkbox(h, {
                    key: 'login-keep',
                    label: l.keepSignedIn,
                    checked: model.keep,
                    onCheckedChange: (on) =>
                      BlockLoginState.BlockLoginMessage.Flagged({ field: 'keep', on }),
                  }),
                  linkBtn(
                    'forgot-pw',
                    l.forgot,
                    BlockLoginState.BlockLoginMessage.ForgotPassword(),
                    pending('reset'),
                  ),
                ),
              serverNote(),
              BlockLoginViews.loginNativePrimaryBtn(
                h,
                'submit-pw',
                l.signIn,
                BlockLoginState.BlockLoginMessage.SubmittedPassword(),
                12,
                pending('password'),
              ),
            );

    const signupFlow = () =>
      props.done
        ? BlockLoginViews.loginNativeDoneView(
            h,
            theme,
            'signup',
            l.signupDoneTitle,
            l.signupDoneLede,
          )
        : loginNativeSignupFlow(h, theme, model, l, pending('signup'), props);

    const body = (layout: string) =>
      Match.value(layout).pipe(
        Match.when('centred', () => h.view.style({ padding: 20 }).children(passwordFlow())),
        Match.when('split', () =>
          h.view
            .style({ padding: 20, gap: 16 })
            .children(
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
                .children(
                  BlockLoginViews.loginNativeLogoTile(theme, h, true),
                  h.text
                    .style({ fontSize: 14, fontWeight: '600', color: theme.fg })
                    .children(props.brandName),
                ),
              BlockLoginViews.loginNativeCalendarArt(h, theme),
              codeFlow(l.codeTitle),
            ),
        ),
        Match.when('immersive', () =>
          h.view
            .style({
              position: 'relative',
              overflow: 'hidden',
              backgroundColor: theme.bg,
              padding: 20,
            })
            .children(
              BlockLoginViews.loginNativeImmersiveArt(theme),
              h.view
                .style({
                  borderRadius: 12,
                  borderWidth: NativeTokens.nativeMetrics.hairline,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  backgroundColor: theme.surface,
                  padding: 20,
                })
                .children(codeFlow(l.codeTitle)),
            ),
        ),
        Match.when('signup', () => h.view.style({ padding: 20 }).children(signupFlow())),
        Match.orElse(() => h.view.style({ padding: 20 }).children(codeFlow(l.codeTitle))),
      );

    return h.view.style(chrome.card.view).children(body(props.layout));
  },
});

/**
 * Sign-in and sign-up forms in five layouts: an emailed code (plain, beside
 * art, or over art), a password, and sign up. The block checks an address's
 * shape and a password's length, and sends each intent for the caller to answer.
 */
export function blockLogin<M>(h: ThemedH<M>, options: BlockLoginOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockLoginState.blockLoginProps(options),
    onEmit: BlockLoginState.blockLoginEmit(options),
  });
}
