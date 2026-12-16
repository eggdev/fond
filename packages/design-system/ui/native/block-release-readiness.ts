import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';
import * as BlockReleaseReadinessData from '@repo/design-system/ui/block-release-readiness-data';
import type { Check } from '@repo/design-system/ui/block-release-readiness-data';
import type { BlockReleaseReadinessOptions } from '@repo/design-system/ui/block-release-readiness-options';
import * as BlockReleaseReadinessState from '@repo/design-system/ui/block-release-readiness-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { progress } from '@repo/design-system/ui/native/progress';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, Lock } from 'lucide';

function initialsBadge<M>(
  h: ThemedH<M>,
  options: { readonly initials: string; readonly hue: Hue; readonly stacked?: boolean },
) {
  const tone = BlockColors.hueColors[options.hue];
  return h.view
    .style({
      width: 28,
      height: 28,
      borderRadius: 9999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: nativeColor(BlockColors.withAlpha(tone.fill, 0.16)),
      marginLeft: options.stacked ? -6 : 0,
      borderWidth: options.stacked ? 2 : 0,
      borderColor: h.reads.theme.surface,
    })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 11,
          fontWeight: '600',
          color: nativeColor(tone.ink),
        })
        .children(options.initials),
    );
}

const Control = Native.component({
  ...BlockReleaseReadinessState.blockReleaseReadinessSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockReleaseReadinessState.blockReleaseReadinessState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { total, doneCount, complete, locked, summary, rolloutPct, rolloutLabel, hintText } =
      BlockReleaseReadinessState.blockReleaseReadinessView(model);

    const row = (c: Check) => {
      const checked = model.done.includes(c.id);
      return Pressable(h, {
        props: { disabled: locked },
        onPress: BlockReleaseReadinessState.BlockReleaseReadinessMessage.Toggled({
          id: c.id,
          on: !checked,
        }),
      })
        .key(c.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'checkbox')
        .prop('accessibilityLabel', c.title)
        .prop('accessibilityState', { checked, disabled: locked })
        .style({
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: NativeTokens.nativeMetrics.spacing * 3,
          paddingHorizontal: NativeTokens.nativeMetrics.spacing * 3,
          paddingVertical: NativeTokens.nativeMetrics.spacing * 2.5,
          borderRadius: NativeTokens.nativeMetrics.spacing * 3,
        })
        .children(
          h.view.style({ marginTop: 2 }).children(
            NativeCheckbox.checkbox(h, {
              key: `release-check-${c.id}`,
              checked,
              disabled: locked,
              onCheckedChange: (on) =>
                BlockReleaseReadinessState.BlockReleaseReadinessMessage.Toggled({ id: c.id, on }),
            }),
          ),
          h.view.style({ flex: 1, minWidth: 0, gap: 2 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                lineHeight: 20,
                fontWeight: '500',
                color: checked ? theme.fgMuted : theme.fg,
                textDecorationLine: checked ? 'line-through' : 'none',
              })
              .children(c.title),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 12,
                lineHeight: 16,
                color: theme.fgMuted,
              })
              .children(c.detail),
          ),
          initialsBadge(h, { initials: c.initials, hue: c.hue }),
        );
    };

    const action = () => {
      if (model.phase === 'done') {
        return button(h, {
          variant: 'outline',
          label: 'Plan the next release',
          onPress: BlockReleaseReadinessState.BlockReleaseReadinessMessage.Reset(),
        });
      }
      if (model.phase === 'rolling') {
        return button(h, { loading: true, label: 'Rolling out' });
      }
      return button(h, {
        disabled: !complete,
        label: 'Start release',
        onPress: BlockReleaseReadinessState.BlockReleaseReadinessMessage.Started(),
      });
    };

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Release checklist')
      .style(chrome.card.view)
      .children(
        h.view.style(chrome.header.view).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children('Fernhill 4.2'),
              h.text
                .style(chrome.subtitle.text)
                .children('Clinic workspace, ships Thursday, Nov 12'),
            ),
          h.view
            .prop('accessible', true)
            .prop(
              'accessibilityLabel',
              BlockReleaseReadinessData.TEAM.map((t) => t.name).join(', '),
            )
            .style({ flexDirection: 'row', alignItems: 'center' })
            .children(
              BlockReleaseReadinessData.TEAM.map((t, idx) =>
                initialsBadge(h, {
                  initials: t.initials,
                  hue: t.hue,
                  stacked: idx > 0,
                }).key(t.initials),
              ),
            ),
        ),
        h.view
          .style({
            gap: NativeTokens.nativeMetrics.spacing * 2,
            paddingHorizontal: NativeTokens.nativeMetrics.spacing * 5,
            paddingTop: NativeTokens.nativeMetrics.spacing * 4,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: NativeTokens.nativeMetrics.spacing * 3,
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(summary),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fgMuted,
                  })
                  .children(`${doneCount} of ${total}`),
              ),
            progress(h, { value: (doneCount / total) * 100, label: 'Checks done', size: 'sm' }),
          ),
        h.view
          .style({
            paddingHorizontal: NativeTokens.nativeMetrics.spacing * 2,
            paddingVertical: NativeTokens.nativeMetrics.spacing * 3,
            gap: 2,
          })
          .children(BlockReleaseReadinessData.CHECKS.map(row)),
        h.view
          .style({
            borderTopWidth: 1,
            borderColor: theme.line,
            paddingHorizontal: NativeTokens.nativeMetrics.spacing * 5,
            paddingVertical: NativeTokens.nativeMetrics.spacing * 4,
            gap: NativeTokens.nativeMetrics.spacing * 4,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: NativeTokens.nativeMetrics.spacing * 4,
              })
              .children(
                h.view.style({ flex: 1, minWidth: 0 }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 14,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children('Tell the clinic managers channel'),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children('Posts when the rollout starts and when it ends'),
                ),
                switchControl(h, {
                  key: 'release-notify',
                  checked: model.notify,
                  disabled: model.phase === 'rolling',
                  attrs: { 'aria-label': 'Tell the clinic managers channel' },
                  onCheckedChange: (on) =>
                    BlockReleaseReadinessState.BlockReleaseReadinessMessage.SetNotify({ on }),
                }),
              ),
            model.phase !== 'idle' &&
              h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 2 }).children(
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: NativeTokens.nativeMetrics.spacing * 3,
                  })
                  .children(
                    h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                      model.phase === 'done' &&
                        icon(h, { icon: CircleCheck, size: 16, color: theme.successFg }),
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 14,
                          fontWeight: model.phase === 'done' ? '500' : '400',
                          color: theme.fg,
                        })
                        .children(rolloutLabel),
                    ),
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 14,
                        color: theme.fgMuted,
                      })
                      .children(
                        `${model.waves} of ${BlockReleaseReadinessData.WAVES.length} waves`,
                      ),
                  ),
                progress(h, { value: rolloutPct, label: 'Rollout', size: 'sm' }),
              ),
            h.view
              .style({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: NativeTokens.nativeMetrics.spacing * 3,
              })
              .children(
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 })
                  .children(
                    model.phase === 'idle' &&
                      !complete &&
                      icon(h, { icon: Lock, size: 14, color: theme.fgMuted }),
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(hintText),
                  ),
                action(),
              ),
          ),
      );
  },
});

export function blockReleaseReadiness<M>(
  h: ThemedH<M>,
  options: BlockReleaseReadinessOptions = {},
) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
