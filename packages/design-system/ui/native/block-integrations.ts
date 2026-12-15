import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { IntegrationTool } from '@repo/design-system/ui/block-integrations-data';
import type { BlockIntegrationsOptions } from '@repo/design-system/ui/block-integrations-options';
import * as BlockIntegrationsState from '@repo/design-system/ui/block-integrations-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, LoaderCircle, Search, Settings, X } from 'lucide';

const Control = Native.component({
  ...BlockIntegrationsState.blockIntegrationsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockIntegrationsState.blockIntegrationsState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { q, counts, shown } = BlockIntegrationsState.blockIntegrationsView(model);

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const filters = h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }).children(
      counts.map(([value, label, count]) => {
        const active = model.filter === value;
        return Pressable(h, {
          onPress: BlockIntegrationsState.BlockIntegrationsMessage.Filtered({ value }),
        })
          .key(`integrations-filter-${value}`)
          .prop('accessible', true)
          .prop('accessibilityLabel', `${label} (${count})`)
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            height: 36,
            paddingHorizontal: 12,
            borderRadius: 8,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: active ? theme.line : 'transparent',
            backgroundColor: active ? theme.bg : 'transparent',
          })
          .children(
            h.text
              .style({
                ...bodyText,
                fontWeight: '600',
                color: active ? theme.fg : theme.fgMuted,
              })
              .children(label),
            rollingNumber(h, {
              key: `integrations-count-${value}`,
              text: String(count),
            }).style({
              ...smallMuted,
              fontWeight: '500',
              color: active ? theme.fg : theme.fgMuted,
            }),
          );
      }),
    );

    const row = (t: IntegrationTool) => {
      const s = model.state[t.id];
      if (s === undefined) {
        return;
      }
      const tone = BlockColors.hueColors[t.hue];
      return h.view
        .key(t.id)
        .style({ paddingHorizontal: 20, paddingVertical: 14, gap: 12 })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            })
            .children(
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  flex: 1,
                  minWidth: 0,
                })
                .children(
                  h.view
                    .style({
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderStyle: 'solid',
                      borderColor: nativeColor(BlockColors.withAlpha(tone.fill, 0.2)),
                      backgroundColor: nativeColor(BlockColors.withAlpha(tone.fill, 0.1)),
                      alignItems: 'center',
                      justifyContent: 'center',
                    })
                    .children(icon(h, { icon: t.icon, size: 16, color: nativeColor(tone.ink) })),
                  h.view
                    .style({ flex: 1, minWidth: 0 })
                    .children(
                      h.view
                        .style({ flexDirection: 'row', alignItems: 'baseline', gap: 8 })
                        .children(
                          h.text.style({ ...bodyText, fontWeight: '500' }).children(t.name),
                          h.text.style(smallMuted).children(t.category),
                        ),
                      h.text.style(mutedText).children(t.note),
                    ),
                ),
              s.connected
                ? h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                    h.view
                      .style({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        height: 22,
                        paddingHorizontal: 8,
                        borderRadius: 999,
                        backgroundColor: theme.successTint,
                      })
                      .children(
                        icon(h, { icon: CircleCheck, size: 12, color: theme.successFg }),
                        h.text
                          .style({ ...smallMuted, fontWeight: '500', color: theme.successFg })
                          .children('Connected'),
                      ),
                    button(h, {
                      variant: 'outline',
                      onPress: BlockIntegrationsState.BlockIntegrationsMessage.Configure({
                        id: t.id,
                      }),
                      label: `Configure ${t.name}, connected`,
                    }).children(
                      h.view
                        .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                        .children(
                          icon(h, { icon: Settings, size: 14, color: theme.fg }),
                          h.text.style({ ...bodyText, fontWeight: '600' }).children('Configure'),
                        ),
                    ),
                  )
                : button(h, {
                    disabled: s.pending,
                    onPress: BlockIntegrationsState.BlockIntegrationsMessage.Connect({ id: t.id }),
                    label: s.pending ? `Connecting ${t.name}` : `Connect ${t.name}`,
                  }).children(
                    h.view
                      .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                      .children(
                        s.pending &&
                          icon(h, { icon: LoaderCircle, size: 14, color: theme.onAccent }),
                        h.text
                          .style({ ...bodyText, fontWeight: '600', color: theme.onAccent })
                          .children(s.pending ? 'Connecting' : 'Connect'),
                      ),
                  ),
            ),
          s.connected &&
            s.open &&
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                paddingLeft: 54,
              })
              .children(
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
                  switchControl(h, {
                    key: `integrations-setting-${t.id}`,
                    id: `integrations-setting-${t.id}`,
                    checked: s.setting,
                    onCheckedChange: (on) =>
                      BlockIntegrationsState.BlockIntegrationsMessage.Switched({ id: t.id, on }),
                  }),
                  h.text.style(bodyText).children(t.setting),
                ),
                button(h, {
                  variant: 'ghost',
                  onPress: BlockIntegrationsState.BlockIntegrationsMessage.Disconnect({ id: t.id }),
                  label: 'Disconnect',
                }).prop('accessibilityLabel', `Disconnect ${t.name}`),
              ),
        );
    };

    const search = h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
      icon(h, { icon: Search, size: 14, color: theme.fgMuted }),
      h.view.style({ flex: 1 }).children(
        input(h, {})
          .prop('accessibilityLabel', 'Search tools')
          .prop('placeholder', 'Search tools')
          .prop('value', model.query)
          .on('input', ({ value }) =>
            BlockIntegrationsState.BlockIntegrationsMessage.Searched({ value }),
          ),
      ),
      model.query !== '' &&
        Pressable(h, {
          onPress: BlockIntegrationsState.BlockIntegrationsMessage.Cleared(),
          props: { hitSlop: 6 },
        })
          .prop('accessible', true)
          .prop('accessibilityLabel', 'Clear search')
          .children(icon(h, { icon: X, size: 14, color: theme.fg })),
    );

    return h.view.style(chrome.card.view).children(
      h.view
        .style({ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, gap: 16 })
        .children(
          h.view
            .style({ gap: 12 })
            .children(
              h.view
                .style(chrome.headerLead.view)
                .children(
                  h.text.style(chrome.title.text).children('Integrations'),
                  h.text
                    .style(chrome.subtitle.text)
                    .children(
                      'Connect the tools your clinics already use. Bookings flow to them on their own.',
                    ),
                ),
              search,
            ),
          filters,
        ),
      shown.length === 0
        ? h.view
            .style({
              borderWidth: 0,
              borderTopWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              paddingHorizontal: 20,
              paddingVertical: 48,
              alignItems: 'center',
            })
            .children(
              h.text
                .style(mutedText)
                .children(
                  q === ''
                    ? 'No tool is in this group yet.'
                    : `No tool here matches “${model.query.trim()}”.`,
                ),
            )
        : h.view
            .style({
              borderWidth: 0,
              borderTopWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              paddingVertical: 8,
            })
            .children(shown.map(row)),
      model.notice !== '' &&
        h.text
          .style({ ...mutedText, paddingHorizontal: 20, paddingBottom: 16 })
          .children(model.notice),
    );
  },
});

/**
 * Integrations catalog: search tools, filter by category or connection status,
 * connect asynchronously, toggle per-tool settings and disconnect.
 */
export function blockIntegrations<M>(h: ThemedH<M>, options: BlockIntegrationsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
