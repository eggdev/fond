import { Pressable } from '@effect/ui-native/kit';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockSupportWidgetData from '@repo/design-system/ui/block-support-widget-data';
import type { ExportArticle } from '@repo/design-system/ui/block-support-widget-data';
import * as BlockSupportWidgetState from '@repo/design-system/ui/block-support-widget-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronRight, MessageSquare, Search, X } from 'lucide';

type H = ThemedH<typeof BlockSupportWidgetState.BlockSupportWidgetMessage.Type>;
const sp = NativeTokens.nativeMetrics.spacing;

export function nativeAgentAvatar(h: H, small = false) {
  const agentTone = BlockColors.hueColors[BlockSupportWidgetData.AGENT.hue];
  const size = small ? sp * 6 : sp * 8;
  return h.view
    .prop('accessible', false)
    .style({
      width: size,
      height: size,
      borderRadius: NativeTokens.nativeMetrics.radiusPill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: nativeColor(BlockColors.withAlpha(agentTone.fill, 0.2)),
    })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: small ? 10 : 12,
          fontWeight: '600',
          color: nativeColor(agentTone.ink),
        })
        .children(BlockSupportWidgetData.AGENT.initials),
    );
}

export function nativeWidgetPage(h: H, theme: NativePalette) {
  const chrome = blockChrome(theme);
  return h.view.style({ flex: 1, flexDirection: 'column' }).children(
    h.view
      .style({
        height: sp * 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: sp * 4,
        paddingHorizontal: sp * 4,
        borderBottomWidth: 1,
        borderColor: theme.line,
      })
      .children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            fontWeight: '600',
            color: theme.fg,
          })
          .children('Fernhill'),
        ...BlockSupportWidgetData.NAV.map((n) =>
          h.text
            .key(`nav-${n}`)
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 14,
              fontWeight: n === 'Exports' ? '500' : '400',
              color: n === 'Exports' ? theme.fg : theme.fgMuted,
            })
            .children(n),
        ),
      ),
    h.view.style({ padding: sp * 5, gap: sp * 5 }).children(
      h.view
        .style({ gap: sp })
        .children(
          h.text
            .prop('accessibilityRole', 'header')
            .style(chrome.title.text)
            .children('Scheduled exports'),
          h.text
            .style(chrome.subtitle.text)
            .children(
              'Harbour Street sends these on their own. A failed run stays here until it runs again.',
            ),
        ),
      h.view.children(
        BlockSupportWidgetData.EXPORTS.map((e) =>
          h.view
            .key(e.name)
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: sp * 4,
              paddingVertical: sp * 2.5,
            })
            .children(
              h.view.style({ flex: 1, minWidth: 0 }).children(
                h.text
                  .prop('numberOfLines', 1)
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(e.name),
                h.text
                  .prop('numberOfLines', 1)
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.fgMuted,
                  })
                  .children(e.when),
              ),
              badge(h, {
                variant: BlockSupportWidgetData.STATE_BADGE[e.state].variant,
                size: 'lg',
                label: e.state,
              }),
            ),
        ),
      ),
    ),
  );
}

export function nativeWidgetHome(
  h: H,
  theme: NativePalette,
  opts: {
    readonly query: string;
    readonly searching: boolean;
    readonly hits: ReadonlyArray<ExportArticle>;
    readonly unread: number;
  },
) {
  return h.view
    .key('home')
    .style({ flex: 1, flexDirection: 'column' })
    .children(
      h.scroll
        .style({ flex: 1 })
        .prop('contentContainerStyle', { padding: sp * 4, gap: sp * 3 })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 16,
              fontWeight: '600',
              color: theme.fg,
            })
            .children('Hi Lena, how can we help?'),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
            icon(h, { icon: Search, size: 16, color: theme.fgMuted }),
            input(h, {})
              .prop('accessibilityLabel', 'Search help articles')
              .prop('placeholder', 'Search, like export or pause')
              .prop('value', opts.query)
              .style({ flex: 1, backgroundColor: theme.bg })
              .on('input', ({ value }) =>
                BlockSupportWidgetState.BlockSupportWidgetMessage.Typed({ value }),
              ),
            opts.searching &&
              Pressable(h, { onPress: BlockSupportWidgetState.BlockSupportWidgetMessage.Cleared() })
                .key('clear')
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Clear search')
                .style({ padding: sp * 1.5 })
                .children(icon(h, { icon: X, size: 16, color: theme.fgMuted })),
          ),
          opts.searching &&
            h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 12,
                color: theme.fgMuted,
              })
              .children(
                opts.hits.length === 0
                  ? `No articles match "${opts.query.trim()}".`
                  : `${BlockSupportWidgetData.plural(opts.hits.length, 'article')} found`,
              ),
          h.view.children(
            opts.hits.map((a) =>
              Pressable(h, {
                onPress: BlockSupportWidgetState.BlockSupportWidgetMessage.Opened({ id: a.id }),
                props: { pressedStyle: { backgroundColor: theme.press } },
              })
                .key(a.id)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', a.title)
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: sp * 3,
                  paddingVertical: sp * 2,
                  paddingHorizontal: sp * 2,
                  borderRadius: sp * 2,
                })
                .children(
                  h.view.style({ flex: 1, minWidth: 0 }).children(
                    h.text
                      .prop('numberOfLines', 1)
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 14,
                        fontWeight: '500',
                        color: theme.fg,
                      })
                      .children(a.title),
                    h.text
                      .prop('numberOfLines', 1)
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(a.blurb),
                  ),
                  icon(h, { icon: ChevronRight, size: 16, color: theme.fgMuted }),
                ),
            ),
          ),
        ),
      Pressable(h, {
        onPress: BlockSupportWidgetState.BlockSupportWidgetMessage.OpenedChat(),
        props: { pressedStyle: { backgroundColor: theme.press } },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Chat with the team')
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 3,
          paddingHorizontal: sp * 4,
          paddingVertical: sp * 3,
          borderTopWidth: 1,
          borderColor: theme.line,
        })
        .children(
          h.view.style({ position: 'relative' }).children(
            nativeAgentAvatar(h),
            h.view
              .style({
                position: 'absolute',
                right: -4,
                bottom: -4,
                width: sp * 4,
                height: sp * 4,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                backgroundColor: theme.surface,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(icon(h, { icon: MessageSquare, size: 10, color: theme.fg })),
          ),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                fontWeight: '500',
                color: theme.fg,
              })
              .children('Chat with the team'),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 12,
                color: theme.fgMuted,
              })
              .children('Usually replies in 4 minutes'),
          ),
          opts.unread > 0 &&
            h.view
              .style({
                minWidth: sp * 5,
                paddingHorizontal: sp * 1.5,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                backgroundColor: theme.errorTint,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    fontWeight: '500',
                    color: theme.errorFg,
                  })
                  .children(String(opts.unread)),
              ),
        ),
    );
}
