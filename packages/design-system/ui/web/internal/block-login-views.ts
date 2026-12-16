import * as BlockLoginArt from '@repo/design-system/ui/block-login-art';
import type { BlockLoginLabels } from '@repo/design-system/ui/block-login-options';
import * as BlockLoginState from '@repo/design-system/ui/block-login-state';
import type {
  BlockLoginModel,
  LoginFlagField,
  LoginTextField,
} from '@repo/design-system/ui/block-login-state';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockLoginWeb as web } from '@repo/design-system/ui/web/internal/block-login.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleAlert, CircleCheck, Eye, EyeOff, Sprout } from 'lucide';
import type { IconNode } from 'lucide';

export type LoginH = Html.H<typeof BlockLoginState.BlockLoginMessage.Type>;
export type LoginContent =
  | string
  | ReturnType<typeof loginTextInput>
  | ReturnType<typeof loginPasswordInput>;

export const loginCss = (
  ...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>
) => stylex.props(...styles).className;

const TONE_STYLE = {
  blue: web.toneBlue,
  orange: web.toneOrange,
  green: web.toneGreen,
  violet: web.toneViolet,
  pink: web.tonePink,
} as const;

export function loginTitle(h: LoginH, text: string, extra?: stylex.StyleXStyles, focusable = true) {
  return h.h2
    .class(loginCss(web.title, extra))
    .attr('data-step-title', focusable ? '' : undefined)
    .attr('tabindex', '-1')
    .children(text);
}

export function loginLede(
  h: LoginH,
  text: string | ReturnType<LoginH['strong']['children']>,
  extra?: stylex.StyleXStyles,
  ...rest: ReadonlyArray<string | ReturnType<LoginH['strong']['children']>>
) {
  return h.p.class(loginCss(web.lede, extra)).children(text, ...rest);
}

export function loginLogoTile(h: LoginH, small = false) {
  return h.span
    .class(loginCss(web.logoTile, small && web.logoTileSm))
    .attr('aria-hidden', 'true')
    .children(uiIcon(h, { icon: Sprout, size: small ? 14 : 18 }));
}

export function loginOrDivider(h: LoginH, text: string) {
  return h.div
    .class(loginCss(web.divider))
    .children(
      h.span.class(loginCss(web.dividerLine)).attr('aria-hidden', 'true'),
      text,
      h.span.class(loginCss(web.dividerLine)).attr('aria-hidden', 'true'),
    );
}

export function loginField(
  h: LoginH,
  opts: {
    readonly id: string;
    readonly label: string;
    readonly note?: string | undefined;
    readonly error?: string | undefined;
    readonly hint?: string | undefined;
    readonly extra?: stylex.StyleXStyles;
  },
  control: LoginContent,
) {
  const msg = opts.error ?? opts.hint;
  return h.div.class(loginCss(web.field, opts.extra)).children(
    h.label
      .attr('for', opts.id)
      .class(loginCss(web.fieldLabel))
      .children(
        opts.label,
        opts.note === undefined ? '' : h.span.class(loginCss(web.fieldNote)).children(opts.note),
      ),
    control,
    h.p
      .class(loginCss(web.fieldMsg, opts.error !== undefined && web.fieldError))
      .attr('id', `${opts.id}-message`)
      .attr('role', opts.error === undefined ? undefined : 'alert')
      .children(msg ?? ''),
  );
}

export function loginTextInput(
  h: LoginH,
  model: BlockLoginModel,
  id: string,
  field: LoginTextField,
  value: string,
  attrs: Readonly<globalThis.Record<string, string>> = {},
) {
  return input(h, { className: loginCss(web.inputBase) })
    .attrs({ ...BlockLoginArt.loginFieldProps(id, model.errors[field]), ...attrs })
    .value(value)
    .on('input', ({ value: next }) =>
      BlockLoginState.BlockLoginMessage.Edited({ field, value: next }),
    );
}

export function loginPasswordInput(
  h: LoginH,
  model: BlockLoginModel,
  id: string,
  field: 'pw' | 'suPw',
  value: string,
  shown: boolean,
  flag: LoginFlagField,
  auto: string,
  labels: BlockLoginLabels,
) {
  return h.div.class(loginCss(web.pwRow)).children(
    input(h, { className: loginCss(web.pwInput) })
      .attrs({
        ...BlockLoginArt.loginFieldProps(id, model.errors[field], field === 'suPw'),
        type: shown ? 'text' : 'password',
        autocomplete: auto,
        name: id,
      })
      .value(value)
      .on('input', ({ value: next }) =>
        BlockLoginState.BlockLoginMessage.Edited({ field, value: next }),
      ),
    button(h, {
      variant: 'outline',
      size: 'icon',
      onPress: BlockLoginState.BlockLoginMessage.Flagged({ field: flag, on: !shown }),
    })
      .key(`${id}-toggle`)
      .attr('aria-label', shown ? labels.hidePassword : labels.showPassword)
      .attr('aria-pressed', shown ? 'true' : 'false')
      .children(uiIcon(h, { icon: shown ? EyeOff : Eye, size: 16 })),
  );
}

export function loginMethodButton(
  h: LoginH,
  key: string,
  label: string,
  icon: IconNode,
  message: typeof BlockLoginState.BlockLoginMessage.Type,
  quiet = false,
  loading = false,
) {
  return button(h, {
    variant: quiet ? 'secondary' : 'outline',
    onPress: message,
    loading,
    className: loginCss(web.methodBtn, quiet && web.methodBtnQuiet),
  })
    .key(key)
    .children(uiIcon(h, { icon, size: 14 }), label);
}

export function loginDoneView(h: LoginH, key: string, heading: string, text: string) {
  return h.div
    .key(`done-${key}`)
    .class(loginCss(web.doneWrap))
    .attr('role', 'status')
    .children(
      h.span
        .class(loginCss(web.doneBadge))
        .attr('aria-hidden', 'true')
        .children(uiIcon(h, { icon: CircleCheck, size: 20 })),
      loginTitle(h, heading, web.titleMt4),
      loginLede(h, text, web.ledeMax),
    );
}

export function loginCalendarArt(h: LoginH) {
  return h.div
    .class(loginCss(web.calWrap))
    .attr('aria-hidden', 'true')
    .children(
      h.div
        .class(loginCss(web.calDays))
        .children(BlockLoginArt.LOGIN_DAYS.map((d) => h.span.key(d).children(d))),
      h.div.class(loginCss(web.calBody)).children(
        BlockLoginArt.LOGIN_HOUR_LINES.map((top) =>
          h.div
            .key(`line-${top}`)
            .class(loginCss(web.calLine))
            .style({ top: `${top}px` }),
        ),
        h.div.class(loginCss(web.calCols)).children(
          BlockLoginArt.LOGIN_DAYS.map((d, day) =>
            h.div
              .key(`day-${d}`)
              .class(loginCss(web.calCol))
              .children(
                BlockLoginArt.LOGIN_SCHEDULE.filter((s) => s.day === day).map((s) =>
                  h.div
                    .key(`block-${day}-${s.top}`)
                    .class(loginCss(web.calSlot, TONE_STYLE[s.tone]))
                    .style({ top: `${s.top}px`, height: `${s.height}px` }),
                ),
              ),
          ),
        ),
      ),
    );
}

export function loginImmersiveArt(h: LoginH) {
  return h.svg
    .attrs({
      viewBox: '0 0 1008 580',
      preserveAspectRatio: 'xMidYMid slice',
      class: loginCss(web.immersiveArt),
      'aria-hidden': 'true',
    })
    .children(
      h.circle.attrs({ cx: '70', cy: '110', r: '270', class: loginCss(web.artSky) }),
      h.circle.attrs({ cx: '960', cy: '60', r: '250', class: loginCss(web.artDusk) }),
      h.path.attrs({
        d: 'M0 400 C 180 320 330 330 520 390 S 860 450 1008 340 L1008 580 L0 580 Z',
        class: loginCss(web.artHill),
      }),
      h.path.attrs({
        d: 'M0 470 C 200 440 360 500 560 480 S 860 400 1008 430 L1008 580 L0 580 Z',
        class: loginCss(web.artField),
      }),
      h.path.attrs({
        d: 'M470 580 C 495 540 500 500 520 470 M560 580 C 560 540 575 510 585 470',
        class: loginCss(web.artStem),
      }),
    );
}

export function loginResendControl(
  h: LoginH,
  seconds: number,
  labels: BlockLoginLabels,
  loading: boolean,
) {
  return seconds > 0
    ? h.span
        .key('resend-wait')
        .class(loginCss(web.resendWait, blockChromeWeb.tabular))
        .attr('aria-live', 'off')
        .children(`${labels.resendIn} ${seconds} ${labels.seconds}`)
    : button(h, {
        variant: 'link',
        loading,
        onPress: BlockLoginState.BlockLoginMessage.ResentCode(),
        className: loginCss(web.linkBtn),
      })
        .key('resend-now')
        .children(labels.resend);
}

/**
 * The server's answer to a form: its refusal as a destructive alert, with a
 * border, an icon and its text, or what it did as a status.
 */
export function loginServerNote(h: LoginH, key: string, error: string, notice: string) {
  return [
    error === ''
      ? ''
      : WebAlert.alert(h, { variant: 'destructive', icon: CircleAlert, description: error })
          .key(`${key}-error`)
          .class(loginCss(web.serverError)),
    notice === ''
      ? ''
      : h.p
          .key(`${key}-notice`)
          .class(loginCss(web.notice))
          .attr('role', 'status')
          .children(notice),
  ];
}
