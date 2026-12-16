import * as BlockSecuritySettingsState from '@repo/design-system/ui/block-security-settings-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockSecuritySettingsWeb as web } from '@repo/design-system/ui/web/internal/block-security-settings.stylex';
import { radioGroup } from '@repo/design-system/ui/web/radio-group';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Check, KeyRound, MessageSquareText } from 'lucide';

type M = typeof BlockSecuritySettingsState.BlockSecuritySettingsMessage.Type;
type IconData = Parameters<typeof uiIcon>[1]['icon'];

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const strengthStyle = [web.strengthWeak, web.strengthFair, web.strengthGood] as const;

export type SecurityModel = {
  readonly step: number;
  readonly method: string;
  readonly code: string;
  readonly codeError: string | null;
  readonly copied: boolean;
  readonly current: string;
  readonly next: string;
  readonly passwordError: string | null;
};

export function renderWebSecuritySetup(h: Html.H<M>, model: SecurityModel) {
  const circle = (i: number) => {
    const n = i + 1;
    const done = model.step > n;
    const active = model.step === n;
    return h.li
      .key(`step-${n}`)
      .attr('aria-current', active ? 'step' : undefined)
      .class(css(web.stepItem))
      .children(
        done
          ? h.span
              .class(css(web.stepCircle, web.stepCircleDone))
              .children(
                uiIcon(h, { icon: Check, size: 12 }),
                h.span.class(css(blockChromeWeb.srOnly)).children(', done'),
              )
          : h.span
              .attr('aria-hidden', 'true')
              .class(css(web.stepCircle, active ? web.stepCircleActive : web.stepCircleIdle))
              .children(String(n)),
        h.span
          .class(css(active ? web.stepLabelActive : web.stepLabelIdle))
          .children(BlockSecuritySettingsState.SETUP_STEPS[i] ?? ''),
      );
  };

  const methodCard = (
    g: {
      readonly item: (value: string, opt?: { readonly id?: string }) => View.Content<M>;
    },
    value: string,
    icon: IconData,
    title: string,
    blurb: string,
  ) =>
    h.label
      .key(value)
      .attr('for', `sec-method-${value}`)
      .class(css(web.methodCard, model.method === value && web.methodCardOn))
      .children(
        uiIcon(h, { icon, size: 16 }),
        h.span
          .class(css(web.methodText))
          .children(
            h.span.class(css(web.methodTitle)).children(title),
            h.span.class(css(web.methodBlurb)).children(blurb),
          ),
        g.item(value, { id: `sec-method-${value}` }),
      );

  const stepBody = () => {
    if (model.step === 1) {
      return h.div
        .key('s1')
        .class(css(web.stepBody))
        .children(
          h.p.class(css(web.stepPrompt)).children('How should codes reach you?'),
          radioGroup(h, {
            key: 'sec-method',
            value: model.method,
            onValueChange: (method) =>
              BlockSecuritySettingsState.BlockSecuritySettingsMessage.PickedMethod({ method }),
            className: css(web.methodList),
            attrs: { 'aria-label': 'How should codes reach you?' },
            view: (g) =>
              g
                .root()
                .children(
                  methodCard(
                    g,
                    'app',
                    KeyRound,
                    'Authenticator app',
                    'A code from an app on your phone. Works offline.',
                  ),
                  methodCard(
                    g,
                    'text',
                    MessageSquareText,
                    'Text message',
                    'A code sent to +44 7700 900 412.',
                  ),
                ),
          }),
          h.div.class(css(web.between)).children(
            button(h, { variant: 'ghost', className: css(web.ghostFg) })
              .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.ClosedSetup())
              .children('Cancel'),
            button(h)
              .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.Continued())
              .children('Continue'),
          ),
        );
    }
    if (model.step === 2) {
      return h.div
        .key('s2')
        .class(css(web.stepBody))
        .children(
          h.div.class(css(web.rowGap4)).children(
            model.method === 'app'
              ? h.div.class(css(web.qrFrame)).children(
                  h.svg
                    .attr(
                      'viewBox',
                      `-2 -2 ${BlockSecuritySettingsState.QR_SIZE + 4} ${BlockSecuritySettingsState.QR_SIZE + 4}`,
                    )
                    .attr('role', 'img')
                    .attr(
                      'aria-label',
                      'QR code for the setup key. Scan it with an authenticator app, or type the key beside it.',
                    )
                    .attr('shape-rendering', 'crispEdges')
                    .class(css(web.qrSvg))
                    .children(
                      h.path.attr('d', BlockSecuritySettingsState.QR_PATH).attr('fill', 'black'),
                    ),
                )
              : '',
            h.form
              .class(css(web.codeForm))
              .on(
                'submit',
                BlockSecuritySettingsState.BlockSecuritySettingsMessage.ConfirmedCode(),
                { preventDefault: true },
              )
              .children(
                model.method === 'app'
                  ? h.p
                      .class(css(web.formText))
                      .children(
                        'Scan the code with your app, or type this key: ',
                        h.code
                          .class(css(web.monoInline))
                          .children(BlockSecuritySettingsState.SETUP_KEY),
                      )
                  : h.p
                      .class(css(web.formText))
                      .children('We sent a 6-digit code to +44 7700 900 412.'),
                h.label.attr('for', 'sec-code').class(css(web.fieldLabel)).children('6-digit code'),
                h.div.class(css(web.rowGap3)).children(
                  input(h, { className: css(web.codeInput) })
                    .attr('id', 'sec-code')
                    .attr('inputmode', 'numeric')
                    .attr('autocomplete', 'one-time-code')
                    .attr('maxlength', '6')
                    .attr('aria-invalid', model.codeError === null ? undefined : 'true')
                    .attr(
                      'aria-describedby',
                      model.codeError === null ? undefined : 'sec-code-error',
                    )
                    .value(model.code)
                    .on('input', ({ value }: { readonly value: string }) =>
                      BlockSecuritySettingsState.BlockSecuritySettingsMessage.TypedCode({ value }),
                    ),
                  button(h, {
                    onPress:
                      BlockSecuritySettingsState.BlockSecuritySettingsMessage.ConfirmedCode(),
                  })
                    .attr('type', 'submit')
                    .children('Confirm'),
                ),
                model.codeError === null
                  ? ''
                  : h.p
                      .attr('id', 'sec-code-error')
                      .attr('role', 'alert')
                      .class(css(web.errorText))
                      .children(model.codeError),
              ),
          ),
          h.div.children(
            button(h, { variant: 'ghost', className: css(web.ghostFg) })
              .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.WentBack())
              .children('Back'),
          ),
        );
    }
    return h.div
      .key('s3')
      .class(css(web.stepBody))
      .children(
        h.p
          .class(css(web.rowBlurb))
          .children('Each code works once. Keep them somewhere other than your phone.'),
        h.ul
          .class(css(web.backupGrid))
          .attr('aria-label', 'Backup codes')
          .children(
            BlockSecuritySettingsState.BACKUP_CODES.map((c) =>
              h.li.key(c).class(css(web.backupItem)).children(c),
            ),
          ),
        h.div.class(css(web.between)).children(
          button(h, { variant: 'ghost', className: css(web.ghostFg) })
            .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.WentBack())
            .children('Back'),
          h.div.class(css(web.rowGap2)).children(
            button(h, { variant: 'outline', className: css(web.bold) })
              .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.CopiedCodes())
              .children(model.copied ? 'Copied' : 'Copy codes'),
            button(h)
              .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.TurnedOn())
              .children('Turn on'),
          ),
        ),
      );
  };

  return h.div
    .key('setup')
    .attr('role', 'group')
    .attr('aria-label', 'Turn on two-factor sign-in')
    .class(css(web.setupBox))
    .children(
      h.ol
        .class(css(web.stepList))
        .children(BlockSecuritySettingsState.SETUP_STEPS.map((_, i) => circle(i))),
      stepBody(),
    );
}

export function renderWebPasswordForm(h: Html.H<M>, model: SecurityModel) {
  const strength = BlockSecuritySettingsState.strengthOf(model.next);
  return h.form
    .key('password-form')
    .class(css(web.passwordForm))
    .on('submit', BlockSecuritySettingsState.BlockSecuritySettingsMessage.SavedPassword(), {
      preventDefault: true,
    })
    .children(
      h.div.class(css(web.passwordFields)).children(
        h.div.class(css(web.fieldCol)).children(
          h.label
            .attr('for', 'sec-current')
            .class(css(web.fieldLabel))
            .children('Current password'),
          input(h)
            .attr('id', 'sec-current')
            .attr('type', 'password')
            .attr('autocomplete', 'current-password')
            .value(model.current)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockSecuritySettingsState.BlockSecuritySettingsMessage.TypedCurrent({ value }),
            ),
        ),
        h.div.class(css(web.fieldCol)).children(
          h.label.attr('for', 'sec-new').class(css(web.fieldLabel)).children('New password'),
          input(h)
            .attr('id', 'sec-new')
            .attr('type', 'password')
            .attr('autocomplete', 'new-password')
            .attr('aria-describedby', 'sec-new-hint')
            .value(model.next)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockSecuritySettingsState.BlockSecuritySettingsMessage.TypedNext({ value }),
            ),
          model.next === ''
            ? h.p
                .attr('id', 'sec-new-hint')
                .class(css(web.hintText))
                .children('Use 10 or more characters.')
            : h.div
                .attr('id', 'sec-new-hint')
                .class(css(web.strengthCol))
                .children(
                  h.div
                    .class(css(web.strengthBars))
                    .attr('aria-hidden', 'true')
                    .children(
                      strengthStyle.map((st, i) =>
                        h.span.key(`bar-${i}`).class(css(web.strengthBar, i < strength && st)),
                      ),
                    ),
                  h.p
                    .class(css(web.hintText))
                    .children(`Strength: ${BlockSecuritySettingsState.STRENGTH_LABELS[strength]}`),
                ),
        ),
      ),
      model.passwordError === null
        ? ''
        : h.p.attr('role', 'alert').class(css(web.errorText)).children(model.passwordError),
      h.div.class(css(web.endRow)).children(
        button(h, { variant: 'ghost', className: css(web.ghostFg) })
          .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.TogglePassword())
          .children('Cancel'),
        button(h, {
          onPress: BlockSecuritySettingsState.BlockSecuritySettingsMessage.SavedPassword(),
        })
          .attr('type', 'submit')
          .children('Save password'),
      ),
    );
}
