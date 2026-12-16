import type { BlockLoginLabels } from '@repo/design-system/ui/block-login-options';
import * as BlockLoginState from '@repo/design-system/ui/block-login-state';
import type { BlockLoginModel } from '@repo/design-system/ui/block-login-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import * as BlockLoginViews from '@repo/design-system/ui/native/internal/block-login-views';
import type { LoginNativeH } from '@repo/design-system/ui/native/internal/block-login-views';

export function loginNativeSignupFlow(
  h: LoginNativeH,
  theme: NativePalette,
  model: BlockLoginModel,
  l: BlockLoginLabels,
  pending: boolean,
  server: { readonly error: string; readonly notice: string },
) {
  const err = (key: string) => model.errors[key];
  return h.view
    .key('signup-form')
    .style({ gap: 0 })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 18,
          lineHeight: 26,
          fontWeight: '500',
          color: theme.fg,
        })
        .children(l.signupTitle),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 14,
          lineHeight: 20,
          color: theme.fgMuted,
          marginTop: 4,
        })
        .children(l.signupLede),
      h.view
        .style({ flexDirection: 'row', gap: 12, marginTop: 16 })
        .children(
          h.view
            .style({ flex: 1 })
            .children(
              BlockLoginViews.loginNativeField(
                h,
                theme,
                { label: l.name, error: err('suName') },
                BlockLoginViews.loginNativeTextInput(h, 'suName', model.suName),
              ),
            ),
          h.view
            .style({ flex: 1 })
            .children(
              BlockLoginViews.loginNativeField(
                h,
                theme,
                { label: l.organization, note: l.optional },
                BlockLoginViews.loginNativeTextInput(h, 'suClinic', model.suClinic),
              ),
            ),
        ),
      BlockLoginViews.loginNativeField(
        h,
        theme,
        { label: l.workEmail, error: err('suEmail'), marginTop: 6 },
        BlockLoginViews.loginNativeTextInput(h, 'suEmail', model.suEmail, l.emailPlaceholder),
      ),
      BlockLoginViews.loginNativeField(
        h,
        theme,
        {
          label: l.password,
          error: err('suPw'),
          hint: l.passwordHint,
          marginTop: 6,
        },
        BlockLoginViews.loginNativePasswordInput(
          h,
          theme,
          'suPw',
          model.suPw,
          model.suShow,
          'suShow',
          l,
        ),
      ),
      h.view.style({ marginTop: 6 }).children(
        NativeCheckbox.checkbox(h, {
          key: 'login-su-accept',
          label: l.accept,
          checked: model.suAccept,
          onCheckedChange: (on) =>
            BlockLoginState.BlockLoginMessage.Flagged({ field: 'suAccept', on }),
        }),
      ),
      h.text
        .style({ minHeight: 16, fontSize: 12, color: theme.errorFg, marginTop: 4 })
        .children(err('suAccept') ?? ''),
      BlockLoginViews.loginNativeServerNote(h, theme, server.error, server.notice),
      BlockLoginViews.loginNativePrimaryBtn(
        h,
        'submit-signup',
        l.createAccount,
        BlockLoginState.BlockLoginMessage.SubmittedSignup(),
        8,
        pending,
      ),
    );
}
