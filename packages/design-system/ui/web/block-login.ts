import type { BlockLoginOptions } from '@repo/design-system/ui/block-login-options';
import * as BlockLoginState from '@repo/design-system/ui/block-login-state';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InputOtp from '@repo/design-system/ui/web/input-otp';
import { loginFocusTitle } from '@repo/design-system/ui/web/internal/block-login-mount';
import { loginSignupFlow } from '@repo/design-system/ui/web/internal/block-login-signup';
import * as BlockLoginViews from '@repo/design-system/ui/web/internal/block-login-views';
import { blockLoginWeb as web } from '@repo/design-system/ui/web/internal/block-login.stylex';
import type * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import { Html } from 'effect/ui/html';
import { ArrowRight, Building2, KeyRound, ShieldCheck } from 'lucide';

const Control = Html.component(BlockLoginState.blockLoginSpec).make({
  ...BlockLoginState.blockLoginState,
  view: (h, model) => {
    const { props } = h;
    const l = BlockLoginState.loginLabels(props);
    const err = (key: string) => model.errors[key];
    const pending = (intent: Parameters<typeof BlockLoginState.loginPending>[1]) =>
      BlockLoginState.loginPending(props, intent);
    const serverNote = (key: string) =>
      BlockLoginViews.loginServerNote(h, key, props.error, props.notice);

    const emailStep = (heading: string) =>
      h.form
        .key('code-email')
        .class(BlockLoginViews.loginCss(web.colForm))
        .attr('novalidate', '')
        .on('submit', BlockLoginState.BlockLoginMessage.ContinuedEmail(), { preventDefault: true })
        .children(
          BlockLoginViews.loginTitle(h, heading),
          BlockLoginViews.loginLede(h, l.codeLede),
          BlockLoginViews.loginField(
            h,
            {
              id: h.id('login-email'),
              label: l.workEmail,
              error: err('email'),
              extra: web.fieldMt5,
            },
            BlockLoginViews.loginTextInput(h, model, h.id('login-email'), 'email', model.email, {
              type: 'email',
              name: 'email',
              autocomplete: 'email',
              inputmode: 'email',
              placeholder: l.emailPlaceholder,
            }),
          ),
          serverNote('email'),
          button(h, {
            variant: 'primary',
            loading: pending('email'),
            onPress: BlockLoginState.BlockLoginMessage.ContinuedEmail(),
            className: BlockLoginViews.loginCss(web.submitBtn),
          }).children(l.continue),
          BlockLoginViews.loginOrDivider(h, l.or),
          h.div
            .class(BlockLoginViews.loginCss(web.methods))
            .children(
              BlockLoginViews.loginMethodButton(
                h,
                'passkey',
                l.passkey,
                KeyRound,
                BlockLoginState.BlockLoginMessage.UsedPasskey(),
                true,
                pending('passkey'),
              ),
              BlockLoginViews.loginMethodButton(
                h,
                'work',
                l.workAccount,
                Building2,
                BlockLoginState.BlockLoginMessage.UsedWorkAccount(),
                false,
                pending('workAccount'),
              ),
              BlockLoginViews.loginMethodButton(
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
      return h.form
        .key('code-code')
        .class(BlockLoginViews.loginCss(web.colForm))
        .on('submit', BlockLoginState.BlockLoginMessage.VerifiedCode({ value: null }), {
          preventDefault: true,
        })
        .children(
          BlockLoginViews.loginTitle(h, l.checkTitle, undefined, false),
          h.p
            .class(BlockLoginViews.loginCss(web.lede))
            .children(
              `${l.checkLede} `,
              h.strong
                .class(BlockLoginViews.loginCss(web.ledeStrong))
                .children(props.codeSentTo ?? ''),
              `. ${l.checkLedeEnd}`,
            ),
          h.div.class(BlockLoginViews.loginCss(web.fieldMt5)).children(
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
          serverNote('code'),
          button(h, {
            variant: 'primary',
            loading: pending('code'),
            onPress: BlockLoginState.BlockLoginMessage.VerifiedCode({ value: null }),
            className: BlockLoginViews.loginCss(web.submitBtnMt4),
          }).children(icon(h, { icon: ArrowRight, size: 16 }), l.verify),
          h.div.class(BlockLoginViews.loginCss(web.codeFooter)).children(
            button(h, {
              variant: 'link',
              onPress: BlockLoginState.BlockLoginMessage.ChangedEmail(),
              className: BlockLoginViews.loginCss(web.linkBtn),
            }).children(l.changeEmail),
            BlockLoginViews.loginResendControl(h, props.resendInSeconds, l, pending('resend')),
          ),
        );
    };

    const codeFlow = (heading: string) => {
      if (props.done) {
        return BlockLoginViews.loginDoneView(h, 'code', l.doneTitle, l.doneLede);
      }
      return props.codeSentTo === undefined ? emailStep(heading) : codeStep();
    };

    const passwordFlow = () =>
      props.done
        ? BlockLoginViews.loginDoneView(h, 'password', l.doneTitle, l.doneLede)
        : h.form
            .key('password-form')
            .class(BlockLoginViews.loginCss(web.colForm))
            .attr('novalidate', '')
            .on('submit', BlockLoginState.BlockLoginMessage.SubmittedPassword(), {
              preventDefault: true,
            })
            .children(
              h.div
                .class(BlockLoginViews.loginCss(web.centredHeader))
                .children(
                  BlockLoginViews.loginLogoTile(h),
                  BlockLoginViews.loginTitle(h, l.passwordTitle, web.titleMt6),
                  BlockLoginViews.loginLede(h, l.passwordLede),
                ),
              BlockLoginViews.loginField(
                h,
                {
                  id: h.id('login-pw-email'),
                  label: l.email,
                  error: err('pwEmail'),
                  extra: web.fieldMt5,
                },
                BlockLoginViews.loginTextInput(
                  h,
                  model,
                  h.id('login-pw-email'),
                  'pwEmail',
                  model.pwEmail,
                  {
                    type: 'email',
                    name: 'email',
                    autocomplete: 'username',
                    inputmode: 'email',
                    placeholder: l.emailPlaceholder,
                  },
                ),
              ),
              BlockLoginViews.loginField(
                h,
                { id: h.id('login-pw'), label: l.password, error: err('pw'), extra: web.fieldMt35 },
                BlockLoginViews.loginPasswordInput(
                  h,
                  model,
                  h.id('login-pw'),
                  'pw',
                  model.pw,
                  model.showPw,
                  'showPw',
                  'current-password',
                  l,
                ),
              ),
              h.div.class(BlockLoginViews.loginCss(web.keepRow)).children(
                h.div.class(BlockLoginViews.loginCss(web.checkRow)).children(
                  WebCheckbox.checkbox(h, {
                    key: 'login-keep',
                    id: h.id('login-keep'),
                    checked: model.keep,
                    onCheckedChange: (on) =>
                      BlockLoginState.BlockLoginMessage.Flagged({ field: 'keep', on }),
                  }),
                  h.label
                    .attr('for', h.id('login-keep'))
                    .class(BlockLoginViews.loginCss(web.checkLabel))
                    .children(l.keepSignedIn),
                ),
                button(h, {
                  variant: 'link',
                  loading: pending('reset'),
                  onPress: BlockLoginState.BlockLoginMessage.ForgotPassword(),
                  className: BlockLoginViews.loginCss(web.linkBtn),
                }).children(l.forgot),
              ),
              serverNote('password'),
              button(h, {
                variant: 'primary',
                loading: pending('password'),
                onPress: BlockLoginState.BlockLoginMessage.SubmittedPassword(),
                className: BlockLoginViews.loginCss(web.submitBtnMt3),
              }).children(l.signIn),
            );

    const signupFlow = () =>
      props.done
        ? BlockLoginViews.loginDoneView(h, 'signup', l.signupDoneTitle, l.signupDoneLede)
        : loginSignupFlow(h, model, l, pending('signup'), props);

    const column = (
      colStyle: stylex.StyleXStyles,
      content:
        | ReturnType<typeof codeFlow>
        | ReturnType<typeof passwordFlow>
        | ReturnType<typeof signupFlow>,
      centred = false,
    ) =>
      h.div
        .class(BlockLoginViews.loginCss(web.columnWrap, centred && web.columnWrapCentred))
        .children(h.div.class(BlockLoginViews.loginCss(colStyle)).children(content));

    const splitBody = () =>
      h.div
        .class(BlockLoginViews.loginCss(web.splitGrid))
        .children(
          h.div
            .class(BlockLoginViews.loginCss(web.splitLeft))
            .children(
              h.div
                .class(BlockLoginViews.loginCss(web.splitBrand))
                .children(BlockLoginViews.loginLogoTile(h, true), props.brandName),
              BlockLoginViews.loginCalendarArt(h),
              props.quoteText === ''
                ? ''
                : h.figure
                    .class(BlockLoginViews.loginCss(web.splitQuote))
                    .children(
                      h.blockquote
                        .class(BlockLoginViews.loginCss(web.splitQuoteText))
                        .children(props.quoteText),
                      h.figcaption
                        .class(BlockLoginViews.loginCss(web.splitQuoteCap))
                        .children(props.quoteCaption),
                    ),
            ),
          h.div
            .class(BlockLoginViews.loginCss(web.splitRight))
            .children(
              h.div
                .class(BlockLoginViews.loginCss(web.splitFormBox))
                .children(codeFlow(l.codeTitle)),
            ),
        );

    const immersiveBody = () =>
      h.div
        .class(BlockLoginViews.loginCss(web.immersiveWrap))
        .children(
          BlockLoginViews.loginImmersiveArt(h),
          h.div.class(BlockLoginViews.loginCss(web.immersiveCard)).children(codeFlow(l.codeTitle)),
        );

    const body = (layout: string) =>
      Match.value(layout).pipe(
        Match.when('centred', () => column(web.colCentred, passwordFlow(), true)),
        Match.when('split', () => splitBody()),
        Match.when('immersive', () => immersiveBody()),
        Match.when('signup', () => column(web.colSignup, signupFlow())),
        Match.orElse(() => column(web.colCode, codeFlow(l.codeTitle))),
      );

    return h.section
      .class(BlockLoginViews.loginCss(web.card), props.className)
      .attr('aria-label', props.layout === 'signup' ? l.signupTitle : l.signIn)
      .onMount(loginFocusTitle({ seq: model.focusSeq }))
      .children(body(props.layout));
  },
});

/**
 * Sign-in and sign-up forms in five layouts: an emailed code (plain, beside
 * art, or over art), a password, and sign up. The block checks an address's
 * shape and a password's length, and sends each intent for the caller to answer.
 */
export function blockLogin<M>(h: Html.H<M>, options: BlockLoginOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockLoginState.blockLoginProps(options),
    onEmit: BlockLoginState.blockLoginEmit(options),
  });
}
