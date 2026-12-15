import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockSettingsCommandData from '@repo/design-system/ui/block-settings-command-data';
import type { SettingItem } from '@repo/design-system/ui/block-settings-command-data';
import type { BlockSettingsCommandOptions } from '@repo/design-system/ui/block-settings-command-options';
import * as BlockSettingsCommandState from '@repo/design-system/ui/block-settings-command-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeCommand from '@repo/design-system/ui/native/command';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { select } from '@repo/design-system/ui/native/select';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';
import { Match } from 'effect';
import { Search } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockSettingsCommandState.blockSettingsCommandSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSettingsCommandState.blockSettingsCommandState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const v = (id: string) => model.values[id] ?? '';

    const control = (s: SettingItem) =>
      Match.value(s.control).pipe(
        Match.discriminatorsExhaustive('kind')({
          text: () =>
            input(h)
              .prop('accessibilityLabel', s.title)
              .prop('value', v(s.id))
              .on('input', ({ value }) =>
                BlockSettingsCommandState.BlockSettingsCommandMessage.SetValue({ id: s.id, value }),
              ),
          select: (c) =>
            select(h, {
              key: `sc-${s.id}`,
              value: v(s.id),
              onValueChange: (value) =>
                BlockSettingsCommandState.BlockSettingsCommandMessage.SetValue({ id: s.id, value }),
              items: c.options.map((o) => ({ value: o, label: o })),
              view: (sel) => [
                sel.trigger({ attrs: { 'aria-label': s.title } }, sel.value()),
                sel.content({}, ...c.options.map((o) => sel.item({ value: o }))),
              ],
            }),
          segment: (c) =>
            toggleGroup(h, {
              key: `sc-${s.id}`,
              type: 'single',
              value: v(s.id),
              onValueChange: (value) =>
                value === '' || globalThis.Array.isArray(value)
                  ? undefined
                  : BlockSettingsCommandState.BlockSettingsCommandMessage.SetValue({
                      id: s.id,
                      value,
                    }),
              attrs: { 'aria-label': s.title },
              view: (g) => g.root().children(c.options.map((o) => g.item(o).children(o))),
            }),
          switch: () =>
            switchControl(h, {
              key: `sc-${s.id}`,
              id: `sc-${s.id}`,
              checked: v(s.id) === '1',
              onCheckedChange: (on) =>
                BlockSettingsCommandState.BlockSettingsCommandMessage.SetValue({
                  id: s.id,
                  value: on ? '1' : '0',
                }),
              attrs: { 'aria-label': s.title, 'aria-description': s.hint },
            }),
        }),
      );

    const row = (s: SettingItem) => {
      const highlighted = model.target === s.id;
      return h.view
        .key(s.id)
        .style({
          gap: sp * 2,
          padding: sp * 3,
          borderRadius: sp * 2.5,
          backgroundColor: highlighted ? theme.hover : 'transparent',
        })
        .children(
          h.view.style({ gap: sp * 0.5 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(s.title),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3,
                color: theme.fgMuted,
              })
              .children(s.hint),
          ),
          control(s),
        );
    };

    return h.view
      .key('settings-command')
      .prop('accessibilityLabel', 'Workspace settings')
      .style(chrome.card.view)
      .children(
        h.view.style({ ...chrome.header.view, flexWrap: 'wrap' }).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('Workspace settings'),
              h.text.style(chrome.subtitle.text).children('Fernhill Physio Group, 3 clinics'),
            ),
          Pressable(h, {
            onPress: BlockSettingsCommandState.BlockSettingsCommandMessage.SetOpen({ open: true }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Search settings')
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              gap: sp * 2,
              height: sp * 10,
              paddingHorizontal: sp * 3,
              borderRadius: sp * 2,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              backgroundColor: theme.press,
            })
            .children(
              icon(h, { icon: Search, size: 16, color: theme.fgMuted }),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  fontWeight: '500',
                  color: theme.fgMuted,
                })
                .children('Search settings'),
            ),
        ),
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: sp * 1.5,
            paddingHorizontal: sp * 4,
            paddingVertical: sp * 3,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderBottomColor: theme.line,
          })
          .children(
            BlockSettingsCommandData.COMMAND_SECTIONS.map((s) => {
              const active = model.section === s.id;
              return Pressable(h, {
                onPress: BlockSettingsCommandState.BlockSettingsCommandMessage.Jumped({
                  target: `section:${s.id}`,
                }),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .key(s.id)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', s.label)
                .prop('accessibilityState', { selected: active })
                .style({
                  paddingHorizontal: sp * 3,
                  paddingVertical: sp * 1.5,
                  borderRadius: sp * 2,
                  backgroundColor: active ? theme.press : 'transparent',
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      fontWeight: '600',
                      color: active ? theme.fg : theme.fgMuted,
                    })
                    .children(s.label),
                );
            }),
          ),
        h.view.style({ padding: sp * 4, gap: sp * 4 }).children(
          BlockSettingsCommandData.COMMAND_SECTIONS.filter((sec) => sec.id === model.section).map(
            (sec) =>
              h.view
                .key(sec.id)
                .style({ gap: sp * 2 })
                .children(
                  h.text
                    .prop('accessibilityRole', 'header')
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(sec.label),
                  ...BlockSettingsCommandData.COMMAND_SETTINGS.filter(
                    (s) => s.section === sec.id,
                  ).map(row),
                ),
          ),
        ),
        NativeCommand.commandDialog(h, {
          key: 'settings-command-dialog',
          open: model.open,
          onOpenChange: (open) =>
            BlockSettingsCommandState.BlockSettingsCommandMessage.SetOpen({ open }),
          view: (c) => [
            c.input({ placeholder: 'Search settings' }),
            c.list(
              {},
              c.empty({}, 'No settings match.'),
              ...BlockSettingsCommandData.COMMAND_SETTINGS.map((s) =>
                c.item(
                  {
                    value: `${s.title} ${s.hint} ${BlockSettingsCommandData.commandSectionLabel(s.section)}`,
                    onSelect: () =>
                      BlockSettingsCommandState.BlockSettingsCommandMessage.Jumped({
                        target: s.id,
                      }),
                  },
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children(s.title),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3,
                      color: theme.fgMuted,
                    })
                    .children(BlockSettingsCommandData.commandSectionLabel(s.section)),
                ),
              ),
            ),
          ],
        }),
      );
  },
});

export function blockSettingsCommand<M>(h: ThemedH<M>, options: BlockSettingsCommandOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
