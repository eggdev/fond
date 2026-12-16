import type { BlockSecuritySettingsOptions } from '@repo/design-system/ui/block-security-settings-options';
import * as BlockSecuritySettingsState from '@repo/design-system/ui/block-security-settings-state';
import type { SecurityDevice } from '@repo/design-system/ui/block-security-settings-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as BlockSecuritySettingsForms from '@repo/design-system/ui/web/internal/block-security-settings-forms';
import { blockSecuritySettingsWeb as web } from '@repo/design-system/ui/web/internal/block-security-settings.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Laptop, Lock, MapPin, ShieldCheck, Smartphone, Tablet, TriangleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const deviceIcon = (d: SecurityDevice) => {
  if (d.kind === 'laptop') {
    return Laptop;
  }
  if (d.kind === 'phone') {
    return Smartphone;
  }
  return Tablet;
};

const Control = Html.component(BlockSecuritySettingsState.blockSecuritySettingsSpec).make({
  ...BlockSecuritySettingsState.blockSecuritySettingsState,
  view: (h, model) => {
    const present = new Set(model.devices.map((d) => d.id));
    const others = BlockSecuritySettingsState.SECURITY_DEVICES.filter(
      (d) => d.flag !== 'this' && present.has(d.id),
    );

    const statusBadge = h.span
      .class(css(web.pill, model.twoFactor ? web.pillOn : web.pillWarn))
      .children(model.twoFactor ? 'On' : 'Off');

    const row = (
      icon: View.Content<typeof BlockSecuritySettingsState.BlockSecuritySettingsMessage.Type>,
      title: View.Input<typeof BlockSecuritySettingsState.BlockSecuritySettingsMessage.Type>,
      blurb: string,
      action: View.Content<typeof BlockSecuritySettingsState.BlockSecuritySettingsMessage.Type>,
    ) =>
      h.div
        .class(css(web.row))
        .children(
          h.span.attr('aria-hidden', 'true').class(css(web.rowIcon)).children(icon),
          h.div
            .class(css(web.rowCopy))
            .children(
              h.p.class(css(web.rowTitle)).children(title),
              h.p.class(css(web.rowBlurb)).children(blurb),
            ),
          action,
        );

    const twoFactorAction = () => {
      if (model.twoFactor) {
        return button(h, { variant: 'outline', className: css(web.bold) })
          .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.TurnedOff())
          .children('Turn off');
      }
      if (model.step > 0) {
        return button(h)
          .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.ClosedSetup())
          .children('Close setup');
      }
      return button(h)
        .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.OpenedSetup())
        .children('Enable');
    };

    const deviceFlag = (d: SecurityDevice) => {
      if (d.flag === 'this') {
        return h.span.class(css(web.pill, web.pillOn)).children('This device');
      }
      if (d.flag === 'new') {
        return h.span
          .class(css(web.pill, web.pillWarn))
          .children(uiIcon(h, { icon: TriangleAlert, size: 12 }), 'New location');
      }
      return '';
    };

    const deviceRow = (d: SecurityDevice, i: number) =>
      h.li
        .key(d.id)
        .class(css(web.deviceRow, i > 0 && web.deviceRule))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.deviceBadgeIcon, d.flag === 'new' && web.deviceBadgeWarn))
            .children(uiIcon(h, { icon: deviceIcon(d), size: 16 })),
          h.div
            .class(css(web.rowCopy))
            .children(
              h.p.class(css(web.rowTitle)).children(d.name, deviceFlag(d)),
              h.p
                .class(css(web.deviceMeta))
                .children(
                  h.span.children(d.app),
                  h.span
                    .class(css(web.inlineIcon))
                    .children(uiIcon(h, { icon: MapPin, size: 12 }), d.place),
                  h.span.children(d.seen),
                ),
            ),
          d.flag === 'this'
            ? ''
            : button(h, { variant: 'outline', size: 'sm', className: css(web.bold) })
                .attr('aria-label', `Revoke ${d.name}`)
                .on(
                  'click',
                  BlockSecuritySettingsState.BlockSecuritySettingsMessage.Revoked({ id: d.id }),
                )
                .children('Revoke'),
        );

    return h.section
      .class(css(blockChrome.card), h.props.className)
      .attr('aria-labelledby', 'security-settings-title')
      .children(
        h.header
          .class(css(blockChrome.header, web.headerCol))
          .children(
            h.h2
              .attr('id', 'security-settings-title')
              .class(css(blockChrome.title))
              .children('Security for Amara Osei'),
            h.p.class(css(blockChrome.subtitle)).children('amara@harbourstreet.clinic'),
          ),
        h.div.class(css(web.body)).children(
          row(
            uiIcon(h, { icon: ShieldCheck, size: 16 }),
            h.span.children('Two-factor sign-in ', statusBadge),
            model.twoFactor
              ? `Codes come from your ${model.method === 'app' ? 'authenticator app' : 'text message'}.`
              : 'Ask for a code as well as your password when you sign in.',
            twoFactorAction(),
          ),
          model.step > 0 ? BlockSecuritySettingsForms.renderWebSecuritySetup(h, model) : '',
          row(
            uiIcon(h, { icon: Lock, size: 16 }),
            'Password',
            `Last changed ${model.changedToday ? 'today' : 'Jul 14, 2026'}`,
            button(h, { variant: 'outline', className: css(web.bold) })
              .attr('aria-expanded', model.passwordOpen ? 'true' : 'false')
              .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.TogglePassword())
              .children(model.passwordOpen ? 'Cancel' : 'Change'),
          ),
          model.passwordOpen ? BlockSecuritySettingsForms.renderWebPasswordForm(h, model) : '',
          h.div.class(css(web.devicesHead)).children(
            h.div.children(
              h.h3.class(css(web.devicesTitle)).children('Signed-in devices'),
              h.p.class(css(web.rowBlurb)).children('Sign out any device you do not recognise.'),
            ),
            button(h, {
              variant: 'ghost',
              disabled: others.length === 0,
              className: css(web.ghostFg),
            })
              .on(
                'click',
                BlockSecuritySettingsState.BlockSecuritySettingsMessage.SignedOutOthers(),
              )
              .children('Sign out all others'),
          ),
          h.ul
            .attr('aria-label', 'Signed-in devices')
            .class(css(web.deviceList))
            .children(
              BlockSecuritySettingsState.SECURITY_DEVICES.filter((d) => present.has(d.id)).map(
                deviceRow,
              ),
            ),
          h.div
            .attr('role', 'status')
            .class(css(web.statusRow))
            .children(
              model.notice ?? '',
              model.undo.length > 0
                ? button(h, { variant: 'ghost', size: 'sm', className: css(web.ghostFg) })
                    .on('click', BlockSecuritySettingsState.BlockSecuritySettingsMessage.Undone())
                    .children('Undo')
                : '',
            ),
        ),
      );
  },
});

export function blockSecuritySettings<M>(h: Html.H<M>, options: BlockSecuritySettingsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
