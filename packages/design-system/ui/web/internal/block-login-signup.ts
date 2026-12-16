import type { BlockLoginLabels } from '@repo/design-system/ui/block-login-options';
import * as BlockLoginState from '@repo/design-system/ui/block-login-state';
import type { BlockLoginModel } from '@repo/design-system/ui/block-login-state';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import * as BlockLoginViews from '@repo/design-system/ui/web/internal/block-login-views';
import type { LoginH } from '@repo/design-system/ui/web/internal/block-login-views';
import { blockLoginWeb as web } from '@repo/design-system/ui/web/internal/block-login.stylex';

/** The sign-up form: the server's answer shows under the terms, above the submit button. */
export function loginSignupFlow(
  h: LoginH,
  model: BlockLoginModel,
  l: BlockLoginLabels,
  pending: boolean,
  server: { readonly error: string; readonly notice: string },
) {
  const err = (key: string) => model.errors[key];
  return h.form
    .key('signup-form')
    .class(BlockLoginViews.loginCss(web.colForm))
    .attr('novalidate', '')
    .on('submit', BlockLoginState.BlockLoginMessage.SubmittedSignup(), { preventDefault: true })
    .children(
      BlockLoginViews.loginTitle(h, l.signupTitle),
      BlockLoginViews.loginLede(h, l.signupLede),
      h.div.class(BlockLoginViews.loginCss(web.nameGrid)).children(
        BlockLoginViews.loginField(
          h,
          { id: h.id('login-su-name'), label: l.name, error: err('suName') },
          BlockLoginViews.loginTextInput(h, model, h.id('login-su-name'), 'suName', model.suName, {
            type: 'text',
            name: 'name',
            autocomplete: 'name',
          }),
        ),
        BlockLoginViews.loginField(
          h,
          { id: h.id('login-su-clinic'), label: l.organization, note: l.optional },
          BlockLoginViews.loginTextInput(
            h,
            model,
            h.id('login-su-clinic'),
            'suClinic',
            model.suClinic,
            {
              type: 'text',
              name: 'organization',
              autocomplete: 'organization',
            },
          ),
        ),
      ),
      BlockLoginViews.loginField(
        h,
        {
          id: h.id('login-su-email'),
          label: l.workEmail,
          error: err('suEmail'),
          extra: web.fieldMt35,
        },
        BlockLoginViews.loginTextInput(h, model, h.id('login-su-email'), 'suEmail', model.suEmail, {
          type: 'email',
          name: 'email',
          autocomplete: 'email',
          inputmode: 'email',
          placeholder: l.emailPlaceholder,
        }),
      ),
      BlockLoginViews.loginField(
        h,
        {
          id: h.id('login-su-pw'),
          label: l.password,
          error: err('suPw'),
          hint: l.passwordHint,
          extra: web.fieldMt35,
        },
        BlockLoginViews.loginPasswordInput(
          h,
          model,
          h.id('login-su-pw'),
          'suPw',
          model.suPw,
          model.suShow,
          'suShow',
          'new-password',
          l,
        ),
      ),
      h.div.class(BlockLoginViews.loginCss(web.acceptRow)).children(
        WebCheckbox.checkbox(h, {
          key: 'login-su-accept',
          id: h.id('login-su-accept'),
          checked: model.suAccept,
          attrs: {
            ...(err('suAccept') === undefined ? {} : { 'aria-invalid': 'true' }),
            'aria-describedby': h.id('login-su-accept-message'),
          },
          onCheckedChange: (on) =>
            BlockLoginState.BlockLoginMessage.Flagged({ field: 'suAccept', on }),
        }),
        h.label
          .attr('for', h.id('login-su-accept'))
          .class(BlockLoginViews.loginCss(web.acceptLabel))
          .children(l.accept),
      ),
      h.p
        .class(
          BlockLoginViews.loginCss(web.fieldMsg, err('suAccept') !== undefined && web.fieldError),
        )
        .attr('id', h.id('login-su-accept-message'))
        .attr('role', err('suAccept') === undefined ? undefined : 'alert')
        .children(err('suAccept') ?? ''),
      BlockLoginViews.loginServerNote(h, 'signup', server.error, server.notice),
      button(h, {
        variant: 'primary',
        loading: pending,
        onPress: BlockLoginState.BlockLoginMessage.SubmittedSignup(),
        className: BlockLoginViews.loginCss(web.submitBtnMt2),
      }).children(l.createAccount),
    );
}
