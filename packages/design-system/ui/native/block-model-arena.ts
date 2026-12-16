import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { DataSlot } from '@repo/design-system/ui/block-colors';
import type {
  ArenaAnswer,
  BlockModelArenaOptions,
} from '@repo/design-system/ui/block-model-arena-options';
import * as BlockModelArenaState from '@repo/design-system/ui/block-model-arena-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { field } from '@repo/design-system/ui/native/field';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Play, RotateCcw, Scale, Square } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockModelArenaState.blockModelArenaSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockModelArenaState.blockModelArenaState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const v = BlockModelArenaState.blockModelArenaView(props, model);
    const { l, live } = v;
    const { round } = props;
    const fillOf = (slot: DataSlot) => theme[`data${slot}Fill`];

    const label = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textLabel,
      lineHeight: NativeTokens.nativeMetrics.labelLineHeight,
      color: theme.fg,
    };
    const caption = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textCaption,
      lineHeight: NativeTokens.nativeMetrics.captionLineHeight,
      color: theme.fgMuted,
    };

    const card = (side: 'a' | 'b') => {
      const answer: ArenaAnswer | undefined = round?.[side];
      const letter = side.toUpperCase();
      const won = props.vote === side;
      let body = { text: l.idleBody, color: theme.fgMuted };
      if (answer?.status === 'error') {
        body = { text: l.failedBody, color: theme.errorFg };
      } else if (answer !== undefined) {
        body = { text: answer.text, color: theme.fg };
      }
      return h.view
        .key(`card-${letter}`)
        .prop('accessibilityLabel', BlockAnalytics.fill(l.answer, { side: letter }))
        .prop('accessibilityState', { busy: answer?.status === 'thinking' })
        .style({
          minHeight: sp * 16,
          borderRadius: NativeTokens.nativeMetrics.radiusSurface,
          borderWidth: NativeTokens.nativeMetrics.hairline,
          borderColor: won ? theme.accent : theme.line,
          backgroundColor: won ? theme.press : 'transparent',
          overflow: 'hidden',
        })
        .children(
          h.view
            .style({
              minHeight: sp * 10,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: sp * 2,
              paddingHorizontal: sp * 3,
              borderBottomWidth: NativeTokens.nativeMetrics.hairline,
              borderColor: theme.line,
            })
            .children(
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2, flexShrink: 1 })
                .children(
                  h.text.style({ ...caption, fontWeight: '600', color: theme.fg }).children(letter),
                  answer !== undefined && v.revealed
                    ? h.view
                        .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                        .children(
                          h.view.style({
                            width: sp * 2,
                            height: sp * 2,
                            borderRadius: NativeTokens.nativeMetrics.radiusPill,
                            backgroundColor: fillOf(v.slotOf(answer.modelId)),
                          }),
                          h.text
                            .prop('numberOfLines', 1)
                            .style({ ...label, fontWeight: '500' })
                            .children(v.nameOf(answer.modelId)),
                        )
                    : h.text.style(caption).children(l.hiddenModel),
                ),
              h.text.style(caption).children(v.statusText(answer)),
            ),
          h.text.style({ ...label, color: body.color, padding: sp * 3 }).children(body.text),
        );
    };

    const voteButton = (vote: 'a' | 'b' | 'tie', text: string) => {
      const loading = props.votePending && model.pressed === vote;
      return button(h, {
        variant: 'secondary',
        label: text,
        disabled: !v.canVote && !loading,
        loading,
        loadingLabel: l.voting,
        onPress: BlockModelArenaState.BlockModelArenaMessage.Voted({ vote }),
      }).key(`vote-${vote}`);
    };

    const leaderboard = () =>
      h.view
        .prop('accessibilityLabel', l.leaderboard)
        .style({ gap: sp })
        .children(
          v.ranked.map((s, i) =>
            h.view
              .key(`rank-${s.modelId}`)
              .prop('accessible', true)
              .prop('accessibilityLabel', v.rankLabel(s))
              .style({ minHeight: sp * 8, flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
              .children(
                h.text.style({ ...caption, minWidth: sp * 4 }).children(String(i + 1)),
                h.view.style({ flex: 1, minWidth: 0, gap: sp }).children(
                  h.text
                    .prop('numberOfLines', 1)
                    .style({ ...label, fontWeight: '500' })
                    .children(v.nameOf(s.modelId)),
                  h.view
                    .style({
                      height: sp,
                      borderRadius: NativeTokens.nativeMetrics.radiusPill,
                      backgroundColor: theme.press,
                    })
                    .children(
                      h.view.style({
                        height: sp,
                        width: `${v.barShare(s.rating)}%`,
                        borderRadius: NativeTokens.nativeMetrics.radiusPill,
                        backgroundColor: fillOf(v.slotOf(s.modelId)),
                      }),
                    ),
                ),
                h.text
                  .style({ ...label, fontWeight: '500', fontVariant: ['tabular-nums'] })
                  .children(
                    rollingNumber(h, { key: `rating-${s.modelId}`, text: v.rating(s.rating) }),
                  ),
              ),
          ),
        );

    return h.view
      .prop('accessibilityLabel', props.title)
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            padding: sp * 4,
            gap: sp * 4,
            borderBottomWidth: NativeTokens.nativeMetrics.hairline,
            borderColor: theme.line,
          })
          .children(
            h.view
              .style({ gap: sp })
              .children(
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                  .children(
                    icon(h, { icon: Scale, size: 16, color: theme.accent }),
                    h.text
                      .prop('accessibilityRole', 'header')
                      .style(chrome.title.text)
                      .children(props.title),
                  ),
                props.subtitle !== '' &&
                  h.text.style(chrome.subtitle.text).children(props.subtitle),
              ),
            statusBody(h, {
              status: props.status,
              errorMessage: props.errorMessage,
              retry: props.canRetry
                ? BlockModelArenaState.BlockModelArenaMessage.Retried()
                : undefined,
              empty: props.empty,
              isEmpty: props.standings.length === 0,
              labels: l,
              rows: 5,
              ready: leaderboard,
            }),
            h.view
              .style({
                minHeight: NativeTokens.nativeMetrics.controlHeight,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: sp * 3,
              })
              .children(
                h.text.style({ ...label, flexShrink: 1 }).children(l.hideNames),
                switchControl(h, {
                  key: 'arena-hide',
                  checked: model.hide,
                  onCheckedChange: (hide) =>
                    BlockModelArenaState.BlockModelArenaMessage.HideChanged({ hide }),
                  label: l.hideNames,
                }),
              ),
          ),
        h.view.style({ padding: sp * 4, gap: sp * 3 }).children(
          h.view.style({ flexDirection: 'row', alignItems: 'flex-end', gap: sp * 3 }).children(
            h.view.style({ flex: 1, minWidth: 0 }).children(
              field(h, {
                label: l.prompt,
                children: input(h, { disabled: live })
                  .prop('placeholder', l.placeholder)
                  .value(model.prompt)
                  .on('input', ({ value }: { readonly value: string }) =>
                    BlockModelArenaState.BlockModelArenaMessage.Typed({ value }),
                  )
                  .on('submit', BlockModelArenaState.BlockModelArenaMessage.Ran()),
              }),
            ),
            button(h, {
              variant: 'primary',
              icon: live ? Square : Play,
              label: live ? l.stop : l.run,
              disabled: !live && model.prompt.trim() === '',
              onPress: live
                ? BlockModelArenaState.BlockModelArenaMessage.Stopped()
                : BlockModelArenaState.BlockModelArenaMessage.Ran(),
            }).key('arena-run'),
          ),
          props.presets.length !== 0 &&
            h.view
              .prop('accessibilityLabel', l.examples)
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 })
              .children(
                props.presets.map((p, i) => {
                  const matched = model.prompt === p.prompt;
                  return Pressable(h, {
                    onPress: BlockModelArenaState.BlockModelArenaMessage.Preset({ index: i }),
                    props: { disabled: live, pressedStyle: { backgroundColor: theme.press } },
                  })
                    .key(`preset-${i}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', p.label)
                    .prop('accessibilityState', { selected: matched, disabled: live })
                    .style({
                      minHeight: NativeTokens.nativeMetrics.controlHeight,
                      paddingHorizontal: sp * 3,
                      borderRadius: NativeTokens.nativeMetrics.radiusControl,
                      borderWidth: NativeTokens.nativeMetrics.hairline,
                      borderColor: theme.line,
                      backgroundColor: matched ? theme.press : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: live ? 0.5 : 1,
                    })
                    .children(h.text.style({ ...label, fontWeight: '500' }).children(p.label));
                }),
              ),
          card('a'),
          card('b'),
          h.view
            .style({
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: sp * 3,
            })
            .children(
              button(h, {
                variant: 'ghost',
                icon: RotateCcw,
                label: l.runAgain,
                disabled: round === null || live,
                onPress: BlockModelArenaState.BlockModelArenaMessage.Ran(),
              }).key('arena-again'),
              props.vote === null
                ? h.view
                    .prop('accessibilityLabel', l.vote)
                    .style({
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: sp * 2,
                    })
                    .children(
                      voteButton('a', l.aBetter),
                      voteButton('tie', l.tie),
                      voteButton('b', l.bBetter),
                    )
                : button(h, {
                    variant: 'secondary',
                    label: l.nextRound,
                    onPress: BlockModelArenaState.BlockModelArenaMessage.NextRound(),
                  }).key('arena-next'),
            ),
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({ ...label, color: theme.fgMuted })
            .children(v.verdict === '' ? v.announcement : v.verdict),
        ),
      );
  },
});

/**
 * Model arena: send one prompt to two hidden models, vote for the better
 * answer, then see who wrote each. The caller runs the round and keeps the
 * leaderboard.
 */
export function blockModelArena<M>(h: ThemedH<M>, options: BlockModelArenaOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockModelArenaState.blockModelArenaProps(options),
    onEmit: BlockModelArenaState.blockModelArenaEmit(options),
  });
}
