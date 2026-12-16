import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockFeatureVotingData from '@repo/design-system/ui/block-feature-voting-data';
import type { FeatureIdea, FeatureStatus } from '@repo/design-system/ui/block-feature-voting-data';
import type { BlockFeatureVotingOptions } from '@repo/design-system/ui/block-feature-voting-options';
import * as BlockFeatureVotingState from '@repo/design-system/ui/block-feature-voting-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { tabs as uiTabs } from '@repo/design-system/ui/native/tabs';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronUp, MessageSquare, Plus } from 'lucide';

const Control = Native.component({
  ...BlockFeatureVotingState.blockFeatureVotingSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockFeatureVotingState.blockFeatureVotingState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { total, votedCount, sorted, similar, typedEnough } =
      BlockFeatureVotingState.blockFeatureVotingView(model);

    const mutedSmall = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textCaption,
      color: theme.fgMuted,
    };

    const statusChip = (s: FeatureStatus) => {
      const look = BlockFeatureVotingData.FEATURE_STATUS[s];
      const statusHue = look.hue === null ? null : BlockColors.hueColors[look.hue];
      return h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          borderRadius: NativeTokens.nativeMetrics.radiusPill,
          paddingHorizontal: sp * 2,
          paddingVertical: 2,
          ...(statusHue === null
            ? { borderWidth: 1, borderStyle: 'dashed', borderColor: theme.line }
            : { backgroundColor: nativeColor(BlockColors.withAlpha(statusHue.fill, 0.15)) }),
        })
        .children(
          h.view.style({
            width: 8,
            height: 8,
            borderRadius: 4,
            ...(look.hollow
              ? {
                  borderWidth: 2,
                  borderStyle: 'solid',
                  borderColor: statusHue === null ? theme.fgMuted : nativeColor(statusHue.ink),
                }
              : {
                  backgroundColor: statusHue === null ? theme.fgMuted : nativeColor(statusHue.ink),
                }),
          }),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textCaption,
              fontWeight: '500',
              color: statusHue === null ? theme.fgMuted : nativeColor(statusHue.ink),
            })
            .children(look.label),
        );
    };

    const voteButton = (idea: FeatureIdea, compact: boolean) =>
      Pressable(h, {
        onPress: BlockFeatureVotingState.BlockFeatureVotingMessage.Voted({ id: idea.id }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop(
          'accessibilityLabel',
          compact ? `Vote similar ${idea.title}` : `Vote for ${idea.title}`,
        )
        .prop('accessibilityState', { selected: idea.voted })
        .style({
          flexDirection: compact ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: compact ? sp : 0,
          width: compact ? undefined : 56,
          height: compact ? 36 : 56,
          paddingHorizontal: compact ? sp * 3 : 0,
          borderRadius: sp * 2,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: idea.voted ? theme.accent : theme.line,
          backgroundColor: idea.voted ? theme.accent : 'transparent',
        })
        .children(
          icon(h, {
            icon: ChevronUp,
            size: 16,
            color: idea.voted ? theme.onAccent : theme.fg,
          }),
          rollingNumber(h, {
            key: `votes-${compact ? 's-' : ''}${idea.id}`,
            text: String(idea.votes),
          }),
        );

    const row = (idea: FeatureIdea, index: number, count: number) => {
      const area = BlockFeatureVotingData.FEATURE_AREAS.find((a) => a.id === idea.area);
      return h.view
        .key(idea.id)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 4,
          marginHorizontal: sp * 5,
          paddingVertical: 14,
          borderWidth: 0,
          borderBottomWidth: index === count - 1 ? 0 : 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          voteButton(idea, false),
          h.view.style({ flex: 1, minWidth: 0, flexDirection: 'column', gap: sp * 2 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(idea.title),
            h.view
              .style({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: sp * 3,
              })
              .children(
                statusChip(idea.status),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                  h.view.style({
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    backgroundColor:
                      area === undefined
                        ? theme.fgMuted
                        : nativeColor(BlockColors.hueColors[area.hue].fill),
                  }),
                  h.text.style(mutedSmall).children(area?.label ?? ''),
                ),
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
                  .children(
                    icon(h, { icon: MessageSquare, size: 14, color: theme.fgMuted }),
                    rollingNumber(h, { key: `comments-${idea.id}`, text: String(idea.comments) }),
                  ),
              ),
          ),
        );
    };

    const form = model.composing
      ? h.view
          .key('form')
          .style({
            flexDirection: 'column',
            gap: sp * 4,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderWidth: 0,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children('Your idea'),
              input(h, {})
                .prop('accessibilityLabel', 'Your idea')
                .prop('placeholder', "For example, reminders in the patient's own language")
                .prop('value', model.idea)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockFeatureVotingState.BlockFeatureVotingMessage.IdeaTyped({ value }),
                ),
              similar.length > 0 &&
                h.view
                  .key('similar')
                  .style({ flexDirection: 'column', gap: sp * 2 })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: NativeTokens.nativeMetrics.textLabel,
                        color: theme.fgMuted,
                      })
                      .children(
                        `${BlockFeatureVotingData.pluralWord(similar.length, 'idea')} ${similar.length === 1 ? 'looks' : 'look'} the same. A vote counts for more than a second post.`,
                      ),
                    ...similar.map((idea) =>
                      h.view
                        .key(`similar-${idea.id}`)
                        .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
                        .children(
                          voteButton(idea, true),
                          h.text
                            .prop('numberOfLines', 1)
                            .style({
                              flex: 1,
                              fontFamily: NativeTokens.nativeMetrics.fontFamily,
                              fontSize: NativeTokens.nativeMetrics.textLabel,
                              color: theme.fg,
                            })
                            .children(idea.title),
                          statusChip(idea.status),
                        ),
                    ),
                  ),
            ),
            h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children('Area'),
              h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
                ...BlockFeatureVotingData.FEATURE_AREAS.map((area) => {
                  const on = area.id === model.area;
                  return Pressable(h, {
                    onPress: BlockFeatureVotingState.BlockFeatureVotingMessage.AreaPicked({
                      id: area.id,
                      focus: false,
                    }),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
                    .key(`area-${area.id}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'radio')
                    .prop('accessibilityLabel', area.label)
                    .prop('accessibilityState', { checked: on })
                    .style({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: sp * 2,
                      height: sp * 9,
                      paddingHorizontal: sp * 4,
                      borderRadius: NativeTokens.nativeMetrics.radiusPill,
                      borderWidth: 1,
                      borderStyle: 'solid',
                      borderColor: on ? theme.fg : theme.line,
                    })
                    .children(
                      h.view.style({
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        backgroundColor: nativeColor(BlockColors.hueColors[area.hue].fill),
                      }),
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: NativeTokens.nativeMetrics.textLabel,
                          color: on ? theme.fg : theme.fgMuted,
                        })
                        .children(area.label),
                    );
                }),
              ),
            ),
            h.view
              .style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 })
              .children(
                button(h, {
                  variant: 'ghost',
                  label: 'Cancel',
                  onPress: BlockFeatureVotingState.BlockFeatureVotingMessage.Cancelled(),
                }).children('Cancel'),
                button(h, {
                  label: similar.length > 0 ? 'Post anyway' : 'Post idea',
                  disabled: !typedEnough,
                  onPress: BlockFeatureVotingState.BlockFeatureVotingMessage.Posted(),
                }).children(similar.length > 0 ? 'Post anyway' : 'Post idea'),
              ),
          )
      : undefined;

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Ideas for Fernhill')
      .style(chrome.card.view)
      .children(
        h.view
          .style({ ...chrome.header.view, alignItems: 'flex-start', flexWrap: 'wrap', gap: sp * 3 })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text.style(chrome.title.text).children('Ideas for Fernhill'),
                h.text
                  .style(chrome.subtitle.text)
                  .children('Vote on what we build next. The team reads every idea.'),
              ),
            button(h, {
              label: 'Suggest an idea',
              onPress: BlockFeatureVotingState.BlockFeatureVotingMessage.FormToggled(),
            }).children(icon(h, { icon: Plus, size: 16 }), 'Suggest an idea'),
          ),
        form,
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingTop: sp * 4,
            paddingBottom: sp,
          })
          .children(
            uiTabs(h, {
              key: 'feature-voting-sort',
              value: model.sort,
              onValueChange: (value) =>
                BlockFeatureVotingState.BlockFeatureVotingMessage.Sorted({ value }),
              tabs: BlockFeatureVotingData.FEATURE_SORTS.map((s) => s.id),
              view: (tabs) =>
                tabs
                  .root()
                  .children(
                    tabs
                      .list()
                      .children(
                        BlockFeatureVotingData.FEATURE_SORTS.map((s) =>
                          tabs.trigger(s.id).children(s.label),
                        ),
                      ),
                  ),
            }),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
              rollingNumber(h, {
                key: 'feature-voting-total',
                text: total.toLocaleString('en-US'),
              }),
              h.text.style(mutedSmall).children('votes'),
            ),
          ),
        ...sorted.map((idea, idx) => row(idea, idx, sorted.length)),
        h.view
          .style({
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                color: theme.fgMuted,
              })
              .children(
                votedCount === 0
                  ? 'You have not voted yet.'
                  : `You voted on ${votedCount} of ${model.ideas.length} ideas.`,
              ),
          ),
      );
  },
});

export function blockFeatureVoting<M>(h: ThemedH<M>, options: BlockFeatureVotingOptions = {}) {
  return Control(h, { key: options.key });
}
