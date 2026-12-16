import { Pressable } from '@effect/ui-native/kit';
import * as BlockSidebarContentData from '@repo/design-system/ui/block-sidebar-content-data';
import * as BlockSidebarData from '@repo/design-system/ui/block-sidebar-data';
import type { SidebarLayout, SidebarSection } from '@repo/design-system/ui/block-sidebar-data';
import * as BlockSidebarState from '@repo/design-system/ui/block-sidebar-state';
import type { BlockSidebarModel } from '@repo/design-system/ui/block-sidebar-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const sp = NativeTokens.nativeMetrics.spacing;
type H = ThemedH<typeof BlockSidebarState.BlockSidebarMessage.Type>;

export function renderNativeSidebarStatsPage(
  h: H,
  layout: SidebarLayout,
  sections: ReadonlyArray<SidebarSection>,
  current: string,
  clinicName: string,
) {
  const { theme } = h.reads;
  const page = BlockSidebarData.pageFor(current);
  const title = BlockSidebarData.labelOf(sections, current);
  const sub =
    layout === 'workspace' ? `${clinicName}, Thursday 12 November` : 'Thursday 12 November';

  const stat = (label: string, value: number) =>
    h.view
      .key(label)
      .style({
        flex: 1,
        paddingHorizontal: sp * 3,
        paddingVertical: sp * 3,
        backgroundColor: theme.surface,
        gap: sp * 1,
      })
      .children(
        h.text
          .prop('numberOfLines', 1)
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: sp * 3,
            color: theme.fgMuted,
          })
          .children(label),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: sp * 5,
            fontWeight: '600',
            color: theme.fg,
            fontVariant: ['tabular-nums'],
          })
          .children(String(value)),
      );

  return h.view.style({ padding: sp * 4, gap: sp * 4 }).children(
    h.view.style({ gap: sp * 0.5 }).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: sp * 5,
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
        .children(sub),
    ),
    h.view
      .style({
        flexDirection: 'row',
        gap: 1,
        borderRadius: sp * 3,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        backgroundColor: theme.line,
        overflow: 'hidden',
      })
      .children(
        stat('Visits today', page.stats[0]),
        stat('Free slots', page.stats[1]),
        stat('No-shows this week', page.stats[2]),
      ),
    h.view.style({ gap: sp * 2 }).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: sp * 3.5,
          fontWeight: '500',
          color: theme.fg,
        })
        .children('Next visits'),
      h.view
        .style({
          borderRadius: sp * 3,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          padding: sp * 1,
          gap: sp * 1,
        })
        .children(
          page.visits.map((x, i) => {
            const tone = BlockSidebarData.TONE_STYLE[BlockSidebarData.STATUS_TONE[x.status]];
            return h.view
              .key(`visit-${i}`)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: sp * 3,
                paddingHorizontal: sp * 2,
                paddingVertical: sp * 2,
              })
              .children(
                h.text
                  .style({
                    width: sp * 11,
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3,
                    color: theme.fgMuted,
                    fontVariant: ['tabular-nums'],
                  })
                  .children(x.time),
                h.view.style({ flex: 1, minWidth: 0 }).children(
                  h.text
                    .prop('numberOfLines', 1)
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children(x.who),
                  h.text
                    .prop('numberOfLines', 1)
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3,
                      color: theme.fgMuted,
                    })
                    .children(x.what),
                ),
                h.view
                  .style({
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    paddingHorizontal: sp * 2,
                    paddingVertical: sp * 0.5,
                    backgroundColor: nativeColor(tone.bg),
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: sp * 3,
                        fontWeight: '500',
                        color: nativeColor(tone.fg),
                      })
                      .children(x.status),
                  ),
              );
          }),
        ),
    ),
  );
}

export function renderNativeSidebarMailPage(h: H, model: BlockSidebarModel, current: string) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const list = BlockSidebarContentData.inFolder(current);
  const open = list.find((m) => m.id === model.mail) ?? list[0];

  return h.view.style({ padding: sp * 4, gap: sp * 4 }).children(
    h.view.style({ gap: sp * 1 }).children(
      list.map((m) => {
        const unread = model.unread.includes(m.id);
        const on = open?.id === m.id;
        return Pressable(h, {
          onPress: BlockSidebarState.BlockSidebarMessage.PickedMail({ id: m.id }),
          props: { pressedStyle: { opacity: 0.85 } },
        })
          .key(m.id)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `${m.from}, ${m.subject}`)
          .style({
            paddingHorizontal: sp * 3,
            paddingVertical: sp * 2,
            borderRadius: sp * 2,
            backgroundColor: on ? theme.press : 'transparent',
            gap: sp * 0.5,
          })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              unread &&
                h.view.style({
                  width: sp * 2,
                  height: sp * 2,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  backgroundColor: theme.accent,
                }),
              h.text
                .prop('numberOfLines', 1)
                .style({
                  flex: 1,
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  fontWeight: unread ? '600' : '400',
                  color: theme.fg,
                })
                .children(m.from),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3,
                  color: theme.fgMuted,
                })
                .children(m.time),
            ),
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fg,
              })
              .children(m.subject),
          );
      }),
    ),
    open
      ? h.view
          .key(open.id)
          .style({
            paddingTop: sp * 3,
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderTopColor: theme.line,
            gap: sp * 3,
          })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 4.5,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(open.subject),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fgMuted,
              })
              .children(`From ${open.from}, ${open.time}`),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fg,
              })
              .children(open.body),
            h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
              Pressable(h, {
                onPress: BlockSidebarState.BlockSidebarMessage.Acted({
                  text: `Reply to ${open.from} started.`,
                }),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Reply')
                .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.primary.view })
                .children(
                  h.text.style({ ...chrome.button.text, ...chrome.primary.text }).children('Reply'),
                ),
              Pressable(h, {
                onPress: BlockSidebarState.BlockSidebarMessage.Acted({
                  text: `Booking for ${open.from} opened.`,
                }),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Open booking')
                .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.outline.view })
                .children(
                  h.text
                    .style({ ...chrome.button.text, ...chrome.outline.text })
                    .children('Open booking'),
                ),
            ),
            model.status !== '' &&
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3,
                  color: theme.fgMuted,
                })
                .children(model.status),
          )
      : h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            color: theme.fgMuted,
          })
          .children('No messages in this folder.'),
  );
}

export function renderNativeSidebarDocsPage(h: H, _model: BlockSidebarModel, current: string) {
  const { theme } = h.reads;
  const a =
    BlockSidebarContentData.ARTICLES.find((x) => x.id === current) ??
    BlockSidebarContentData.ARTICLES[0];
  if (a === undefined) {
    return h.view;
  }
  return h.view.style({ padding: sp * 4, gap: sp * 4 }).children(
    h.text
      .prop('accessibilityRole', 'header')
      .style({
        fontFamily: NativeTokens.nativeMetrics.fontFamily,
        fontSize: sp * 5,
        fontWeight: '600',
        color: theme.fg,
      })
      .children(a.title),
    h.text
      .style({
        fontFamily: NativeTokens.nativeMetrics.fontFamily,
        fontSize: sp * 3.5,
        color: theme.fgMuted,
      })
      .children(a.intro),
    a.sections.map((s) =>
      h.view
        .key(s.id)
        .style({ gap: sp * 1 })
        .children(
          h.text
            .prop('accessibilityRole', 'header')
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(s.heading),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fg,
            })
            .children(s.text),
        ),
    ),
  );
}
