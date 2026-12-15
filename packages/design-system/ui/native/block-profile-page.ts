import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProfilePageData from '@repo/design-system/ui/block-profile-page-data';
import type { BlockProfilePageOptions } from '@repo/design-system/ui/block-profile-page-options';
import * as BlockProfilePageState from '@repo/design-system/ui/block-profile-page-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as BlockProfilePageViews from '@repo/design-system/ui/native/internal/block-profile-page-views';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { tabs as uiTabs } from '@repo/design-system/ui/native/tabs';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CalendarDays, Globe, MapPin, Share2 } from 'lucide';

const Control = Native.component({
  ...BlockProfilePageState.blockProfilePageSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockProfilePageState.blockProfilePageState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { profile } = model;
    const name = profile['name'] ?? '';
    const initials = BlockProfilePageState.profileInitials(name);
    const site = profile['site'] ?? '';

    const stat = (s: (typeof BlockProfilePageData.PROFILE_STATS)[number], index: number) =>
      h.view
        .key(s.id)
        .style({
          flexDirection: 'column',
          gap: sp,
          paddingHorizontal: sp * 4,
          paddingVertical: sp * 3,
          ...(index > 0
            ? { borderTopWidth: 1, borderStyle: 'solid', borderColor: theme.line }
            : {}),
        })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textCaption,
              color: theme.fgMuted,
            })
            .children(s.label),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textTitle,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(
              rollingNumber(h, {
                key: `stat-${s.id}`,
                text: model.statsReady ? s.text : s.text.replaceAll(/\d/gu, '0'),
              }),
            ),
        );

    const tabs = uiTabs(h, {
      key: 'profile-tabs',
      value: model.tab,
      variant: 'underline',
      onValueChange: (value) =>
        BlockProfilePageState.BlockProfilePageMessage.SelectedTab({ value }),
      tabs: [{ value: 'activity' }, { value: 'projects' }],
      view: (t) =>
        t
          .root()
          .children(
            t
              .list()
              .children(
                t.trigger('activity').children('Activity'),
                t
                  .trigger('projects')
                  .children(`Projects ${BlockProfilePageData.PROFILE_PROJECTS.length}`),
              ),
            t.content('activity')?.children(BlockProfilePageViews.nativeActivityList(h, theme)),
            t
              .content('projects')
              ?.children(BlockProfilePageViews.nativeProjectsList(h, theme, model.starred)),
          ),
    });

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', name)
      .style(chrome.card.view)
      .children(
        BlockProfilePageViews.nativeProfileBanner(h),
        h.view
          .style({
            flexDirection: 'column',
            gap: sp * 4,
            paddingHorizontal: sp * 5,
            paddingBottom: sp * 5,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: sp * 3,
              })
              .children(
                h.view
                  .prop('accessible', false)
                  .style({
                    marginTop: -40,
                    width: sp * 20,
                    height: sp * 20,
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    borderWidth: 4,
                    borderStyle: 'solid',
                    borderColor: theme.surface,
                    backgroundColor: nativeColor(
                      BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.22),
                    ),
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 24,
                        fontWeight: '600',
                        color: theme.fg,
                      })
                      .children(initials),
                  ),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
                  button(h, {
                    variant: 'outline',
                    onPress: BlockProfilePageState.BlockProfilePageMessage.Shared(),
                  })
                    .prop('accessibilityLabel', 'Share')
                    .children(icon(h, { icon: Share2, size: 14, color: theme.fg }), 'Share'),
                  BlockProfilePageViews.nativeEditProfileSheet(h, theme, model),
                ),
              ),
            h.view.style({ flexDirection: 'column' }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textTitle,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children(name),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  color: theme.fgMuted,
                })
                .children(
                  `@${name.toLowerCase().replaceAll(/\s+/gu, '.')}, ${profile['role'] ?? ''}`,
                ),
            ),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                color: theme.fg,
              })
              .children(profile['bio'] ?? ''),
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', columnGap: sp * 4, rowGap: 6 })
              .children(
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                  icon(h, { icon: MapPin, size: 14, color: theme.fgMuted }),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textLabel,
                      color: theme.fgMuted,
                    })
                    .children(profile['place'] ?? ''),
                ),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                  icon(h, { icon: Globe, size: 14, color: theme.fgMuted }),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textLabel,
                      fontWeight: '600',
                      color: theme.accent,
                    })
                    .children(site),
                ),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                  icon(h, { icon: CalendarDays, size: 14, color: theme.fgMuted }),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textLabel,
                      color: theme.fgMuted,
                    })
                    .children('Joined March 2021'),
                ),
              ),
            h.view
              .style({
                flexDirection: 'column',
                overflow: 'hidden',
                borderRadius: sp * 3,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
              })
              .children(BlockProfilePageData.PROFILE_STATS.map((s, i) => stat(s, i))),
          ),
        h.view.style({ paddingHorizontal: sp * 5, paddingBottom: sp * 5 }).children(tabs),
      );
  },
});

export function blockProfilePage<M>(h: ThemedH<M>, options: BlockProfilePageOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
