import * as Native from '@effect/ui-native/Native';
import * as BlockCatchUpData from '@repo/design-system/ui/block-catch-up-data';
import type { CatchUpUpdate } from '@repo/design-system/ui/block-catch-up-data';
import type { BlockCatchUpOptions } from '@repo/design-system/ui/block-catch-up-options';
import * as BlockCatchUpState from '@repo/design-system/ui/block-catch-up-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUpRight, Check, RotateCcw, Sparkles } from 'lucide';

const Control = Native.component({
  ...BlockCatchUpState.blockCatchUpSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockCatchUpState.blockCatchUpState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { running, idle, items, shown, listed, range, readCount, toolsRead, title, footerText } =
      BlockCatchUpState.blockCatchUpView(model);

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

    const rangeTabs = h.view
      .style({ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' })
      .children(
        BlockCatchUpData.RANGES.map((r, i) =>
          button(h, {
            variant: model.range === i ? 'secondary' : 'ghost',
            size: 'sm',
            label: r.label,
            onPress: BlockCatchUpState.BlockCatchUpMessage.Range({ index: i }),
          }).key(`range-${i}`),
        ),
      );

    const toolCard = (t: (typeof BlockCatchUpData.TOOLS)[number], i: number) => {
      const count =
        items.length === 0
          ? 0
          : BlockCatchUpData.UPDATES.filter((u) => u.tool === t.id && u.age <= range.days).length;
      const reading = running && i === toolsRead && !listed;
      const waiting = running && i > toolsRead && !listed;
      let toolStatus = `${count} updates`;
      if (reading) {
        toolStatus = 'Reading...';
      } else if (waiting) {
        toolStatus = 'Waiting';
      }
      return h.view
        .key(`tool-${t.id}`)
        .style({
          width: '48%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          borderRadius: 8,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          backgroundColor: theme.bg,
          paddingHorizontal: 12,
          paddingVertical: 10,
        })
        .children(
          h.view
            .style({
              width: 28,
              height: 28,
              borderRadius: 6,
              backgroundColor: nativeColor(t.bg),
              alignItems: 'center',
              justifyContent: 'center',
            })
            .children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                  color: nativeColor(t.fg),
                })
                .children(t.letter),
            ),
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              h.text.style(bodyText).children(t.id),
              h.text.style(smallMuted).children(toolStatus),
            ),
        );
    };

    const intro = h.view.style({ padding: 20, gap: 16 }).children(
      h.text
        .style(mutedText)
        .children(
          idle
            ? `The assistant reads your connected tools for the last ${range.phrase} and ranks what needs you first.`
            : `Reading your connected tools for the last ${range.phrase}.`,
        ),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 10 })
        .children(BlockCatchUpData.TOOLS.map(toolCard)),
      idle &&
        button(h, {
          variant: 'primary',
          label: 'Catch me up',
          onPress: BlockCatchUpState.BlockCatchUpMessage.Started(),
        }).children(icon(h, { icon: Sparkles, size: 16, color: theme.onAccent })),
    );

    const row = (u: CatchUpUpdate, i: number) => {
      const words = shown[i] ?? 0;
      const tokens = BlockCatchUpData.tokenize(u.text);
      const finished = words === tokens.length;
      const tool = BlockCatchUpData.TOOLS.find((t) => t.id === u.tool) ?? BlockCatchUpData.TOOLS[0];
      const isRead = model.read.includes(u.id);
      return h.view
        .key(`update-${u.id}`)
        .style({ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 })
        .children(
          h.view
            .style({
              width: 28,
              height: 28,
              borderRadius: 6,
              backgroundColor: nativeColor(tool.bg),
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 2,
            })
            .children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                  color: nativeColor(tool.fg),
                })
                .children(tool.letter),
            ),
          h.view.style({ flex: 1, minWidth: 0, gap: 6 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 15,
                lineHeight: 20,
                color: isRead ? theme.fgMuted : theme.fg,
              })
              .children(tokens.slice(0, words).join('')),
            finished &&
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                h.view.style({ flexDirection: 'row', alignItems: 'center' }).children(
                  u.people.map((p, j) => {
                    const hue = BlockCatchUpData.HUE_COLORS[p.hue];
                    return h.view
                      .key(p.name)
                      .style({
                        width: 24,
                        height: 24,
                        borderRadius: 9999,
                        backgroundColor: nativeColor(hue.bg),
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginLeft: j > 0 ? -6 : 0,
                      })
                      .children(
                        h.text
                          .style({
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                            fontSize: 10,
                            fontWeight: '600',
                            color: nativeColor(hue.fg),
                          })
                          .children(BlockCatchUpData.initials(p.name)),
                      );
                  }),
                ),
                h.text.style(smallMuted).children(u.meta),
              ),
          ),
          finished &&
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
              button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                label: `Open ${u.meta}`,
                onPress: BlockCatchUpState.BlockCatchUpMessage.Opened({ id: u.id }),
              }).children(icon(h, { icon: ArrowUpRight, size: 14, color: theme.fg })),
              button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                label: isRead ? `Mark ${u.meta} unread` : `Mark ${u.meta} read`,
                onPress: BlockCatchUpState.BlockCatchUpMessage.Read({ id: u.id }),
              }).children(
                icon(h, {
                  icon: Check,
                  size: 14,
                  color: isRead ? theme.successFg : theme.fgMuted,
                }),
              ),
            ),
        );
    };

    const sections = BlockCatchUpData.RANKS.map((r) => ({
      r,
      rows: items.map((u, i) => ({ u, i })).filter(({ u }) => u.rank === r.id),
    })).filter((s) => s.rows.length > 0 && s.rows.some(({ i }) => (shown[i] ?? 0) > 0));

    const list = h.view.style({ paddingHorizontal: 20, paddingVertical: 12, gap: 12 }).children(
      sections.map(({ r, rows }) =>
        h.view
          .key(`rank-${r.id}`)
          .style({ gap: 4 })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 })
              .children(
                h.view.style({
                  width: 8,
                  height: 8,
                  borderRadius: 9999,
                  backgroundColor: nativeColor(r.color),
                }),
                h.text
                  .style({ ...smallMuted, fontWeight: '500' })
                  .children(`${r.label} ${rows.filter(({ i }) => (shown[i] ?? 0) > 0).length}`),
              ),
            rows.filter(({ i }) => (shown[i] ?? 0) > 0).map(({ u, i }) => row(u, i)),
          ),
      ),
    );

    let footerActions = null;
    if (!idle) {
      footerActions = running
        ? button(h, {
            variant: 'outline',
            size: 'sm',
            label: 'Stop reading',
            onPress: BlockCatchUpState.BlockCatchUpMessage.Stopped(),
          })
        : h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
            button(h, {
              variant: 'ghost',
              size: 'sm',
              label: 'Read again',
              onPress: BlockCatchUpState.BlockCatchUpMessage.Started(),
            }).children(icon(h, { icon: RotateCcw, size: 14, color: theme.fg })),
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'Mark all as read',
              disabled: readCount === items.length,
              onPress: BlockCatchUpState.BlockCatchUpMessage.AllRead(),
            }),
          );
    }

    return h.view.style(chrome.card.view).children(
      h.view
        .style({ ...chrome.header.view, flexWrap: 'wrap', gap: 12 })
        .children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children(title),
              h.text.style(chrome.subtitle.text).children('Fernhill, Harbour Street clinic'),
            ),
          rangeTabs,
        ),
      listed ? list : intro,
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          borderTopWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          paddingHorizontal: 20,
          paddingVertical: 10,
        })
        .children(
          h.text.prop('role', 'status').style(mutedText).children(footerText),
          footerActions,
        ),
    );
  },
});

/** Ranked catch-up digest that reads connected tools and streams updates. */
export function blockCatchUp<M>(h: ThemedH<M>, options: BlockCatchUpOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
