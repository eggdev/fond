import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockResearchRunData from '@repo/design-system/ui/block-research-run-data';
import type { ResearchStep } from '@repo/design-system/ui/block-research-run-data';
import type { BlockResearchRunOptions } from '@repo/design-system/ui/block-research-run-options';
import * as BlockResearchRunState from '@repo/design-system/ui/block-research-run-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeSourceTile } from '@repo/design-system/ui/native/internal/block-research-run-parts';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUp, Check, ChevronDown, ChevronUp, RotateCcw, Square } from 'lucide';

function stepBadge<M>(h: ThemedH<M>, isDone: boolean, isActive: boolean, successColor: string) {
  if (isDone) {
    return icon(h, { icon: Check, size: 12, color: successColor });
  }
  return isActive
    ? h.view.style({
        width: 6,
        height: 6,
        borderRadius: 9999,
        backgroundColor: '#60a5fa',
      })
    : null;
}

const Control = Native.component({
  ...BlockResearchRunState.blockResearchRunSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockResearchRunState.blockResearchRunState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { run, running, done, stopped, finished, read, pieces, active, hasDraft, statusText } =
      BlockResearchRunState.blockResearchRunView(model);

    const stepRow = (s: ResearchStep, i: number) => {
      const isDone = i < finished || done;
      const isActive = running && i === finished;
      return h.view
        .key(`step-${i}`)
        .style({ flexDirection: 'row', alignItems: 'center', gap: 12, height: 32 })
        .children(
          h.view
            .style({
              width: 20,
              height: 20,
              borderRadius: 9999,
              borderWidth: 1,
              borderColor: isDone ? theme.successFg : theme.line,
              alignItems: 'center',
              justifyContent: 'center',
            })
            .children(stepBadge(h, isDone, isActive, theme.successFg)),
          h.text
            .prop('numberOfLines', 1)
            .style({
              flex: 1,
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 14,
              color: isDone || isActive ? theme.fg : theme.fgMuted,
            })
            .children(s.label),
          isDone &&
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 12,
                color: theme.fgMuted,
              })
              .children(s.metric),
        );
    };

    const answerLine = pieces.map((p) => ('t' in p ? p.t : ` [${p.c.join(', ')}] `)).join('');

    const citedChips = pieces
      .flatMap((p) => ('c' in p ? p.c : []))
      .filter((n, idx, arr) => arr.indexOf(n) === idx);

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Research run')
      .style({
        ...chrome.card.view,
        paddingHorizontal: NativeTokens.nativeMetrics.spacing * 5,
        paddingBottom: NativeTokens.nativeMetrics.spacing * 5,
        paddingTop: NativeTokens.nativeMetrics.spacing * 6,
        gap: NativeTokens.nativeMetrics.spacing * 3,
      })
      .children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 18,
            lineHeight: 28,
            fontWeight: '600',
            color: theme.fg,
          })
          .children(run.question),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 })
              .children(
                done
                  ? icon(h, { icon: Check, size: 14, color: theme.successFg })
                  : h.view.style({
                      width: 8,
                      height: 8,
                      borderRadius: 9999,
                      backgroundColor: running ? '#60a5fa' : theme.fgMuted,
                    }),
                h.text
                  .prop('numberOfLines', 1)
                  .style({
                    flex: 1,
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fgMuted,
                  })
                  .children(statusText),
              ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
              button(h, {
                variant: 'ghost',
                size: 'sm',
                label: model.stepsOpen ? 'Hide steps' : 'Show steps',
                onPress: BlockResearchRunState.BlockResearchRunMessage.ToggledSteps(),
              }).children(
                icon(h, {
                  icon: model.stepsOpen ? ChevronUp : ChevronDown,
                  size: 14,
                  color: theme.fg,
                }),
              ),
              running &&
                button(h, {
                  variant: 'outline',
                  size: 'sm',
                  label: 'Stop',
                  onPress: BlockResearchRunState.BlockResearchRunMessage.Stopped(),
                }).children(icon(h, { icon: Square, size: 12, color: theme.fg })),
            ),
          ),
        model.stepsOpen &&
          h.view
            .style({
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.line,
              backgroundColor: theme.bg,
              padding: 16,
              gap: 12,
            })
            .children(
              h.view.children(run.steps.map(stepRow)),
              h.view
                .style({
                  borderTopWidth: 1,
                  borderColor: theme.line,
                  paddingTop: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 14,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(
                      `${read.length} ${read.length === 1 ? 'source read' : 'sources read'}`,
                    ),
                  h.view
                    .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 4 })
                    .children(
                      read.map((n) => nativeSourceTile(h, n, active === n, theme.fg).key(`r-${n}`)),
                    ),
                ),
            ),
        pieces.length > 0 &&
          h.view.style({ gap: 8 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 15,
                lineHeight: 26,
                color: theme.fg,
              })
              .children(answerLine),
            citedChips.length > 0 &&
              h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }).children(
                citedChips.map((n) =>
                  Pressable(h, {
                    onPress: BlockResearchRunState.BlockResearchRunMessage.Pinned({ n }),
                  })
                    .key(`cite-${n}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop(
                      'accessibilityLabel',
                      `Source ${n}: ${BlockResearchRunData.SOURCES[n - 1]?.title ?? ''}`,
                    )
                    .style({
                      width: 22,
                      height: 22,
                      borderRadius: 9999,
                      borderWidth: 1,
                      borderColor: active === n ? theme.fgMuted : theme.line,
                      backgroundColor: active === n ? theme.press : theme.bg,
                      alignItems: 'center',
                      justifyContent: 'center',
                    })
                    .children(
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 11,
                          fontWeight: '600',
                          color: theme.fg,
                        })
                        .children(String(n)),
                    ),
                ),
              ),
          ),
        stopped &&
          h.view.style({ flexDirection: 'row' }).children(
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'Start again',
              onPress: BlockResearchRunState.BlockResearchRunMessage.Restarted(),
            }).children(icon(h, { icon: RotateCcw, size: 14, color: theme.fg })),
          ),
        done &&
          h.view.style({ gap: 16 }).children(
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
              copyButton(h, {
                key: 'copy-answer',
                value: BlockResearchRunData.plainAnswer(run),
                label: 'Copy the answer',
              }),
              button(h, {
                variant: 'outline',
                size: 'sm',
                label: 'Research again',
                onPress: BlockResearchRunState.BlockResearchRunMessage.Restarted(),
              }).children(icon(h, { icon: RotateCcw, size: 14, color: theme.fg })),
            ),
            h.view.style({ gap: 8 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                })
                .children('Sources'),
              BlockResearchRunData.citedSources(run).map((n) => {
                const s = BlockResearchRunData.SOURCES[n - 1] ?? BlockResearchRunData.SOURCES[0];
                if (s === undefined) {
                  return null;
                }
                return Pressable(h, {
                  onPress: BlockResearchRunState.BlockResearchRunMessage.Pinned({ n }),
                })
                  .key(`source-${n}`)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `Source ${n}: ${s.title}, ${s.kind}`)
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 6,
                    paddingHorizontal: 8,
                    borderRadius: 8,
                    backgroundColor: active === n ? theme.press : 'transparent',
                  })
                  .children(
                    nativeSourceTile(h, n, active === n, theme.fg),
                    h.view.style({ flex: 1, minWidth: 0 }).children(
                      h.text
                        .prop('numberOfLines', 1)
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 14,
                          color: theme.fg,
                        })
                        .children(s.title),
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 12,
                          color: theme.fgMuted,
                        })
                        .children(s.kind),
                    ),
                  );
              }),
            ),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
              BlockResearchRunData.FOLLOW_UPS.map((f, i) => ({ f, i }))
                .filter(({ i }) => i !== model.which)
                .map(({ f, i }) =>
                  button(h, {
                    variant: 'secondary',
                    size: 'sm',
                    label: f.question,
                    onPress: BlockResearchRunState.BlockResearchRunMessage.Asked({ index: i }),
                  }).key(`chip-${i}`),
                ),
            ),
          ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12 })
          .children(
            h.view.style({ flex: 1 }).children(
              input(h)
                .prop('accessibilityLabel', 'Ask a follow-up')
                .prop('placeholder', 'Ask a follow-up')
                .value(model.draft)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockResearchRunState.BlockResearchRunMessage.Typed({ value }),
                )
                .on('submit', () => BlockResearchRunState.BlockResearchRunMessage.Submitted()),
            ),
            button(h, {
              variant: running ? 'outline' : 'primary',
              size: 'icon',
              label: running ? 'Stop the research' : 'Send the question',
              disabled: !running && !hasDraft,
              onPress: running
                ? BlockResearchRunState.BlockResearchRunMessage.Stopped()
                : BlockResearchRunState.BlockResearchRunMessage.Submitted(),
            }).children(
              icon(h, {
                icon: running ? Square : ArrowUp,
                size: running ? 12 : 16,
                color: running ? theme.fg : theme.onAccent,
              }),
            ),
          ),
      );
  },
});

export function blockResearchRun<M>(h: ThemedH<M>, options: BlockResearchRunOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
