import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProjectBoardData from '@repo/design-system/ui/block-project-board-data';
import type { BlockProjectBoardOptions } from '@repo/design-system/ui/block-project-board-options';
import * as BlockProjectBoardState from '@repo/design-system/ui/block-project-board-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as BlockProjectBoardViews from '@repo/design-system/ui/native/internal/block-project-board-views';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus } from 'lucide';

const Control = Native.component({
  ...BlockProjectBoardState.blockProjectBoardSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockProjectBoardState.blockProjectBoardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { total, done, fraction, visible } = BlockProjectBoardState.blockProjectBoardView(model);

    const column = (stage: number) => {
      const tasks = visible.filter((t) => t.stage === stage);
      return h.view
        .key(`stage-${stage}`)
        .style({ flexDirection: 'column', gap: sp * 2 })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              gap: sp * 2,
              paddingHorizontal: sp,
            })
            .children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(BlockProjectBoardData.STAGES[stage] ?? ''),
              h.view
                .style({
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  borderWidth: 1,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  paddingHorizontal: 6,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textCaption,
                      fontVariant: ['tabular-nums'],
                      color: theme.fgMuted,
                    })
                    .children(String(tasks.length)),
                ),
            ),
          stage === 0 &&
            model.adding &&
            BlockProjectBoardViews.nativeAddForm(h, theme, model.draft),
          h.view
            .style({
              flexDirection: 'column',
              gap: sp * 2,
              minHeight: sp * 16,
              borderRadius: sp * 3,
              ...(tasks.length === 0
                ? { borderWidth: 1, borderStyle: 'dashed', borderColor: theme.line }
                : {}),
            })
            .children(tasks.map((task) => BlockProjectBoardViews.nativeTaskCard(h, theme, task))),
        );
    };

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Booking sprint 14')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'column',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: sp * 3,
              })
              .children(
                h.view
                  .style({ flexDirection: 'column' })
                  .children(
                    h.text.style(chrome.title.text).children('Booking sprint 14'),
                    h.text
                      .style(chrome.subtitle.text)
                      .children(
                        rollingNumber(h, { key: 'points-done', text: String(done) }),
                        ` of ${total} points done this sprint`,
                      ),
                  ),
                h.view
                  .style({
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: sp * 3,
                  })
                  .children(
                    BlockProjectBoardViews.nativeAvatarRow(h, theme),
                    BlockProjectBoardViews.nativePillSwitch(h, theme, model.filter, (value) =>
                      BlockProjectBoardState.BlockProjectBoardMessage.Filtered({ value }),
                    ),
                    button(h, {
                      size: 'sm',
                      onPress: BlockProjectBoardState.BlockProjectBoardMessage.OpenedAdd(),
                    })
                      .prop('accessibilityLabel', 'Add task')
                      .children(
                        icon(h, { icon: Plus, size: 16, color: theme.onAccent }),
                        'Add task',
                      ),
                  ),
              ),
            h.view
              .prop('accessible', true)
              .prop('accessibilityRole', 'progressbar')
              .prop('accessibilityLabel', 'Sprint points done')
              .prop('accessibilityValue', { min: 0, max: 100, now: Math.round(fraction * 100) })
              .style({
                width: '100%',
                height: 6,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                overflow: 'hidden',
                backgroundColor: theme.press,
              })
              .children(
                h.view.style({
                  width: `${Math.round(fraction * 100)}%`,
                  height: 6,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  backgroundColor: nativeColor(BlockColors.hueColors.green.fill),
                }),
              ),
          ),
        h.view
          .style({ flexDirection: 'column', gap: sp * 4, padding: sp * 4 })
          .children(BlockProjectBoardData.STAGES.map((_, i) => column(i))),
      );
  },
});

export function blockProjectBoard<M>(h: ThemedH<M>, options: BlockProjectBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
