import * as GalleryBlockLogin from '@repo/application/ui/gallery-block-login';
import { blockLogin } from '@repo/design-system/ui/web/block-login';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(GalleryBlockLogin.loginSample.spec).make({
  ...GalleryBlockLogin.loginSample.state,
  view: (h, model) => {
    const { data } = model;
    return blockLogin(h, {
      key: `login-${data.layout}`,
      layout: data.layout,
      ...GalleryBlockLogin.loginBrand,
      ...(data.codeSentTo === null ? {} : { codeSentTo: data.codeSentTo }),
      codeStatus: data.codeStatus,
      codeError: data.codeError,
      resendInSeconds: data.resendIn,
      error: data.error,
      notice: data.notice,
      done: data.done,
      pending: GalleryBlockLogin.loginPendingOf(model),
      onSubmitEmail: (email) =>
        GalleryBlockLogin.loginSample.ask(GalleryBlockLogin.LoginIntent.SubmitEmail({ email })),
      onVerifyCode: ({ email, code }) =>
        GalleryBlockLogin.loginSample.ask(
          GalleryBlockLogin.LoginIntent.VerifyCode({ email, code }),
        ),
      onResendCode: (email) =>
        GalleryBlockLogin.loginSample.ask(GalleryBlockLogin.LoginIntent.ResendCode({ email })),
      onChangeEmail: () =>
        GalleryBlockLogin.loginSample.ask(GalleryBlockLogin.LoginIntent.ChangeEmail()),
      onPasskey: () => GalleryBlockLogin.loginSample.ask(GalleryBlockLogin.LoginIntent.Passkey()),
      onWorkAccount: () =>
        GalleryBlockLogin.loginSample.ask(GalleryBlockLogin.LoginIntent.WorkAccount()),
      onSso: (email) =>
        GalleryBlockLogin.loginSample.ask(GalleryBlockLogin.LoginIntent.Sso({ email })),
      onSubmitPassword: ({ email, password }) =>
        GalleryBlockLogin.loginSample.ask(
          GalleryBlockLogin.LoginIntent.SubmitPassword({ email, password }),
        ),
      onForgotPassword: (email) =>
        GalleryBlockLogin.loginSample.ask(GalleryBlockLogin.LoginIntent.ForgotPassword({ email })),
      onSignUp: ({ email }) =>
        GalleryBlockLogin.loginSample.ask(GalleryBlockLogin.LoginIntent.SignUp({ email })),
    });
  },
});

/** Each layout on screen, each answered by its own stand-in server. */
export function galleryBlockLogin<M>(h: Html.H<M>) {
  return {
    'block-login': () =>
      blockStates(
        h,
        ...GalleryBlockLogin.LOGIN_LAYOUTS.map((layout) =>
          Live(h, { key: `login-live-${layout}`, props: GalleryBlockLogin.loginInitial(layout) }),
        ),
      ),
  };
}
