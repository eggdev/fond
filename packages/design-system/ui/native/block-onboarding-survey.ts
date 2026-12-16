import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockOnboardingSurveyOptions } from '@repo/design-system/ui/block-onboarding-survey-options';
import * as BlockOnboardingSurveyState from '@repo/design-system/ui/block-onboarding-survey-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, LoaderCircle, Sparkles } from 'lucide';

const Control = Native.component({
  ...BlockOnboardingSurveyState.blockOnboardingSurveySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockOnboardingSurveyState.blockOnboardingSurveyState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { question, picked, tasks, status, progress, summaryRows } =
      BlockOnboardingSurveyState.blockOnboardingSurveyView(model);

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

    const askPanel = h.view
      .key(`ask-${model.question}`)
      .style({ gap: 16 })
      .children(
        h.view.style({ gap: 4 }).children(
          h.text
            .prop('accessibilityRole', 'header')
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 18,
              lineHeight: 24,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(question.title),
          h.text.style(mutedText).children(question.hint),
        ),
        h.view
          .prop('accessibilityRole', 'radiogroup')
          .prop('accessibilityLabel', question.title)
          .style({ gap: 8 })
          .children(
            question.options.map((opt, i) => {
              const on = picked === i;
              return Pressable(h, {
                onPress: () =>
                  BlockOnboardingSurveyState.BlockOnboardingSurveyMessage.Picked({
                    index: i,
                    byArrow: false,
                  }),
              })
                .key(`option-${model.question}-${i}`)
                .prop('accessible', true)
                .prop('accessibilityRole', 'radio')
                .prop('accessibilityState', { checked: on })
                .prop('accessibilityLabel', `${opt.label}: ${opt.hint}`)
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderStyle: 'solid',
                  borderColor: on ? '#60a5fa' : theme.line,
                  backgroundColor: on ? 'rgba(96, 165, 250, 0.1)' : 'transparent',
                  padding: 14,
                })
                .children(
                  h.view
                    .style({
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderStyle: 'solid',
                      borderColor: on ? 'transparent' : theme.line,
                      backgroundColor: on ? '#60a5fa' : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    })
                    .children(
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 12,
                          fontWeight: '600',
                          color: on ? theme.onAccent : theme.fgMuted,
                        })
                        .children(String(i + 1)),
                    ),
                  h.view
                    .style({ flex: 1, gap: 2 })
                    .children(
                      h.text.style({ ...bodyText, fontWeight: '500' }).children(opt.label),
                      h.text.style(smallMuted).children(opt.hint),
                    ),
                );
            }),
          ),
      );

    const setupPanel = h.view
      .key('setup')
      .style({ gap: 16 })
      .children(
        h.view.style({ gap: 4 }).children(
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
            icon(h, { icon: Sparkles, size: 16, color: '#60a5fa' }),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 18,
                lineHeight: 24,
                fontWeight: '600',
                color: theme.fg,
              })
              .children('Setting up your workspace'),
          ),
          h.text.style(mutedText).children('This takes a few seconds.'),
        ),
        h.view.style({ gap: 10 }).children(
          tasks.map((task, i) => {
            const done = model.finished > i;
            const active = model.finished === i;
            let dotIcon;
            if (done) {
              dotIcon = icon(h, { icon: Check, size: 12, color: theme.bg });
            } else if (active) {
              dotIcon = icon(h, { icon: LoaderCircle, size: 14, color: theme.fg });
            }
            return h.view
              .key(`task-${i}`)
              .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
              .children(
                h.view
                  .style({
                    width: 20,
                    height: 20,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderStyle: 'solid',
                    borderColor: done ? '#4ade80' : theme.line,
                    backgroundColor: done ? '#4ade80' : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(dotIcon),
                h.text
                  .style({ ...bodyText, color: done || active ? theme.fg : theme.fgMuted })
                  .children(task),
              );
          }),
        ),
      );

    const readyPanel = h.view
      .key('ready')
      .style({ gap: 16 })
      .children(
        h.view.style({ gap: 4 }).children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 18,
              lineHeight: 24,
              fontWeight: '600',
              color: theme.fg,
            })
            .children('You are all set'),
          h.text.style(mutedText).children('Change any answer and we adjust your workspace.'),
        ),
        h.view
          .style({
            borderRadius: 12,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            paddingVertical: 4,
          })
          .children(
            summaryRows.map((row, i) =>
              h.view
                .key(`summary-${i}`)
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                })
                .children(
                  h.view
                    .style({ flex: 1, gap: 2 })
                    .children(
                      h.text.style(smallMuted).children(row.question),
                      h.text.style({ ...bodyText, fontWeight: '500' }).children(row.answer),
                    ),
                  button(h, {
                    variant: 'ghost',
                    size: 'sm',
                    disabled: model.opening,
                    onPress: BlockOnboardingSurveyState.BlockOnboardingSurveyMessage.Changed({
                      question: i,
                    }),
                  })
                    .prop('accessibilityLabel', `Change: ${row.question}`)
                    .children(h.text.style({ ...bodyText, fontWeight: '500' }).children('Change')),
                ),
            ),
          ),
      );

    let bodyPanel = readyPanel;
    if (model.phase === 'ask') {
      bodyPanel = askPanel;
    } else if (model.phase === 'setup') {
      bodyPanel = setupPanel;
    }

    let footer;
    if (model.phase === 'ask') {
      footer = h.view
        .key('footer-ask')
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingHorizontal: 20,
          paddingVertical: 14,
          borderTopWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          button(h, {
            variant: 'ghost',
            disabled: model.question === 0 && !model.editing,
            onPress: BlockOnboardingSurveyState.BlockOnboardingSurveyMessage.WentBack(),
          })
            .key('back')
            .prop('accessibilityLabel', 'Back')
            .children(h.text.style(bodyText).children('Back')),
          h.view.style({ flexDirection: 'row', gap: 8 }).children(
            button(h, {
              variant: 'ghost',
              onPress: BlockOnboardingSurveyState.BlockOnboardingSurveyMessage.Skipped(),
            })
              .key('skip')
              .prop('accessibilityLabel', 'Skip')
              .children(h.text.style(bodyText).children('Skip')),
            button(h, {
              variant: 'primary',
              disabled: picked < 0,
              onPress: BlockOnboardingSurveyState.BlockOnboardingSurveyMessage.Continued(),
            })
              .key('continue')
              .prop('accessibilityLabel', model.editing ? 'Save answer' : 'Continue')
              .children(
                h.text
                  .style({ ...chrome.button.text, ...chrome.primary.text })
                  .children(model.editing ? 'Save answer' : 'Continue'),
              ),
          ),
        );
    } else if (model.phase === 'ready') {
      footer = h.view
        .key('footer-ready')
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingHorizontal: 20,
          paddingVertical: 14,
          borderTopWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          h.text.style(mutedText).children(model.opening ? 'Opening your workspace.' : ''),
          button(h, {
            variant: 'primary',
            disabled: model.opening,
            onPress: BlockOnboardingSurveyState.BlockOnboardingSurveyMessage.Opened(),
          })
            .key('open')
            .prop('accessibilityLabel', 'Open my workspace')
            .children(
              h.text
                .style({ ...chrome.button.text, ...chrome.primary.text })
                .children('Open my workspace'),
            ),
        );
    }

    return h.view
      .key('onboarding-survey')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            gap: 12,
            paddingHorizontal: 20,
            paddingVertical: 16,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .onMount(
            BlockOnboardingSurveyState.onboardingSurveyClock({ running: model.phase === 'setup' }),
          )
          .children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              })
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Welcome to Fernhill'),
                h.text.style({ ...smallMuted, fontVariant: ['tabular-nums'] }).children(status),
              ),
            h.view
              .style({
                height: 6,
                borderRadius: 3,
                backgroundColor: theme.surfaceRaised,
                overflow: 'hidden',
              })
              .children(
                h.view.style({
                  height: '100%',
                  width: `${Math.round(progress * 100)}%`,
                  borderRadius: 3,
                  backgroundColor: '#60a5fa',
                }),
              ),
          ),
        h.view.style({ padding: 20 }).children(bodyPanel),
        footer,
      );
  },
});

/**
 * Three-question welcome survey: pick or skip each question, watch workspace
 * setup tasks complete, and review or change answers in the summary.
 */
export function blockOnboardingSurvey<M>(
  h: ThemedH<M>,
  options: BlockOnboardingSurveyOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
