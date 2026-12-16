import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockSettingsPageData from '@repo/design-system/ui/block-settings-page-data';
import type { BlockSettingsPageOptions } from '@repo/design-system/ui/block-settings-page-options';
import * as BlockSettingsPageState from '@repo/design-system/ui/block-settings-page-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { renderNativeSettingsSaveBar } from '@repo/design-system/ui/native/internal/block-settings-page-parts';
import { select } from '@repo/design-system/ui/native/select';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { tabs } from '@repo/design-system/ui/native/tabs';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';
import { User } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockSettingsPageState.blockSettingsPageSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSettingsPageState.blockSettingsPageState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const v = (key: string) => model.draft[key] ?? '';
    const { pending, photo, hasPhoto } = BlockSettingsPageState.blockSettingsPageView(model);
    const hue =
      BlockSettingsPageData.PHOTO_HUES[Number(photo) % BlockSettingsPageData.PHOTO_HUES.length] ??
      BlockSettingsPageData.PHOTO_HUES[0];

    const heading = (title: string, blurb: string) =>
      h.view.style({ gap: sp * 1 }).children(
        h.text
          .prop('accessibilityRole', 'header')
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: sp * 4.5,
            fontWeight: '600',
            color: theme.fg,
          })
          .children(title),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            color: theme.fgMuted,
          })
          .children(blurb),
      );

    const field = (key: string, label: string, hint?: string) =>
      h.view
        .key(`field-${key}`)
        .style({ gap: sp * 1.5 })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              fontWeight: '500',
              color: theme.fg,
            })
            .children(label),
          input(h)
            .prop('accessibilityLabel', label)
            .prop('value', v(key))
            .on('input', ({ value }) =>
              BlockSettingsPageState.BlockSettingsPageMessage.Typed({ key, value }),
            ),
          hint !== undefined &&
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3,
                color: theme.fgMuted,
              })
              .children(hint),
        );

    const switchRows = (
      rows: ReadonlyArray<{ readonly key: string; readonly title: string; readonly hint: string }>,
    ) =>
      h.view.style({ gap: sp * 5 }).children(
        rows.map((row) =>
          h.view
            .key(row.key)
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: sp * 4,
            })
            .children(
              h.view.style({ flex: 1, minWidth: 0, gap: sp * 0.5 }).children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(row.title),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3,
                    color: theme.fgMuted,
                  })
                  .children(row.hint),
              ),
              switchControl(h, {
                key: `settings-page-${row.key}`,
                id: `settings-page-${row.key}`,
                checked: v(row.key) === '1',
                onCheckedChange: (on) =>
                  BlockSettingsPageState.BlockSettingsPageMessage.Toggled({ key: row.key, on }),
                attrs: { 'aria-label': row.title, 'aria-description': row.hint },
              }),
            ),
        ),
      );

    const profile = h.view.style({ gap: sp * 6 }).children(
      heading('Your profile', 'Patients see your name and photo on booking pages and reminders.'),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 4 }).children(
        hasPhoto
          ? h.view
              .key('photo-set')
              .prop('accessible', false)
              .style({
                width: sp * 16,
                height: sp * 16,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: nativeColor(hue),
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 5,
                    fontWeight: '600',
                    color: '#ffffff',
                  })
                  .children(BlockSettingsPageData.initialsOf(v('name'))),
              )
          : h.view
              .key('photo-none')
              .prop('accessible', false)
              .style({
                width: sp * 16,
                height: sp * 16,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: theme.line,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(icon(h, { icon: User, size: 20, color: theme.fgMuted })),
        h.view.style({ flex: 1, gap: sp * 2 }).children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fgMuted,
            })
            .children(
              hasPhoto ? 'Square photos work best.' : 'No photo. Patients see your initials.',
            ),
          h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
            Pressable(h, {
              onPress: BlockSettingsPageState.BlockSettingsPageMessage.ChangedPhoto(),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Change photo')
              .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
              .children(
                h.text
                  .style({
                    ...chrome.button.text,
                    ...chrome.semibold.text,
                    ...chrome.outline.text,
                  })
                  .children('Change photo'),
              ),
            Pressable(h, {
              onPress: BlockSettingsPageState.BlockSettingsPageMessage.RemovedPhoto(),
              props: { disabled: !hasPhoto, pressedStyle: { opacity: 0.85 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Remove')
              .prop('accessibilityState', { disabled: !hasPhoto })
              .style({
                ...chrome.button.view,
                ...chrome.h8.view,
                ...chrome.ghostOnFg.view,
                ...(!hasPhoto && chrome.disabled.view),
              })
              .children(
                h.text
                  .style({
                    ...chrome.button.text,
                    ...chrome.semibold.text,
                    ...chrome.ghostOnFg.text,
                  })
                  .children('Remove'),
              ),
          ),
        ),
      ),
      h.view.style({ gap: sp * 4 }).children(
        field('name', 'Full name'),
        field('role', 'Role'),
        field('email', 'Email', 'Reminders and receipts come from this address.'),
        h.view
          .key('field-tz')
          .style({ gap: sp * 1.5 })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '500',
                color: theme.fg,
              })
              .children('Time zone'),
            select(h, {
              key: 'settings-page-tz',
              value: v('tz'),
              onValueChange: (value) =>
                BlockSettingsPageState.BlockSettingsPageMessage.Typed({ key: 'tz', value }),
              items: [...BlockSettingsPageData.ZONES],
              view: (s) => [
                s.trigger({ attrs: { 'aria-label': 'Time zone' } }, s.value()),
                s.content(
                  {},
                  ...BlockSettingsPageData.ZONES.map((z) => s.item({ value: z.value })),
                ),
              ],
            }),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3,
                color: theme.fgMuted,
              })
              .children('Your booking hours follow this zone.'),
          ),
      ),
    );

    const sectionBody = (id: string) =>
      Match.value(id).pipe(
        Match.when('notifications', () =>
          h.view
            .style({ gap: sp * 6 })
            .children(
              heading(
                'Notifications',
                'Choose which events reach your inbox. Urgent changes always do.',
              ),
              switchRows(BlockSettingsPageData.NOTIFICATION_ROWS),
            ),
        ),
        Match.when('security', () =>
          h.view
            .style({ gap: sp * 6 })
            .children(
              heading('Security', 'Keep your account safe on shared front-desk computers.'),
              switchRows(BlockSettingsPageData.SECURITY_ROWS),
            ),
        ),
        Match.when('billing', () =>
          h.view
            .style({ gap: sp * 6 })
            .children(
              heading(
                'Billing details',
                'These details print on every invoice Fernhill sends you.',
              ),
              h.view
                .style({ gap: sp * 4 })
                .children(
                  field('billName', 'Name on invoices'),
                  field('billEmail', 'Send invoices to', 'Your clinic plan renews on Dec 1.'),
                ),
            ),
        ),
        Match.orElse(() => profile),
      );

    return h.view
      .key('settings-page')
      .prop('accessibilityLabel', 'Account settings')
      .style(chrome.card.view)
      .children(
        h.view
          .style(chrome.header.view)
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Account settings'),
                h.text.style(chrome.subtitle.text).children('Harbour Street Physio, on Fernhill'),
              ),
          ),
        tabs(h, {
          key: 'settings-page-tabs',
          value: model.section,
          onSelect: (id) => BlockSettingsPageState.BlockSettingsPageMessage.SelectedSection({ id }),
          tabs: BlockSettingsPageData.SETTINGS_SECTIONS.map((s) => ({
            value: s.id,
            label: s.label,
            content: h.view.style({ padding: sp * 5 }).children(sectionBody(s.id)),
          })),
        }),
        renderNativeSettingsSaveBar(h, pending, model.notice),
      );
  },
});

export function blockSettingsPage<M>(h: ThemedH<M>, options: BlockSettingsPageOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
