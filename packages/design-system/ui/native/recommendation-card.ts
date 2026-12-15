import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { recommendationCard as recommendationCardStyles } from '@repo/design-system/ui/native/styles/recommendation-card';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as UiRecommendationCardOptions from '@repo/design-system/ui/recommendation-card-options';
import type { RecommendationCardOptions } from '@repo/design-system/ui/recommendation-card-options';
import * as RecommendationCardState from '@repo/design-system/ui/recommendation-card-state';

const Control = Native.component({
  ...RecommendationCardState.recommendationCardSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...RecommendationCardState.recommendationCardState,
  view: (h, model) => {
    const { question, options, className } = h.props;
    const { selected, open, accepted, dismissed } = model;
    const active = options[selected];
    if (active === undefined) {
      return h.view;
    }
    const s = recommendationCardStyles(h.reads.theme);
    const tones = { high: s.barHigh.view, mid: s.barMid.view, none: s.barNone.view } as const;
    const others = options.flatMap((option, index) =>
      index === selected ? [] : [{ option, index }],
    );
    const meter = (signal: number, name: string) =>
      h.view
        .prop('accessible', true)
        .prop('accessibilityRole', 'image')
        .prop('accessibilityLabel', name)
        .style(s.meter.view)
        .children(
          [0, 1, 2].map((bar) =>
            h.view.key(String(bar)).style({
              ...s.bar.view,
              ...(bar < signal && tones[RecommendationCardState.signalTone(signal)]),
            }),
          ),
        );
    const action = (
      message: typeof RecommendationCardState.RecommendationMessage.Type,
      label: string,
      view: object,
      text: object,
    ) =>
      Pressable(h, { onPress: message })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({ ...s.action.view, ...view })
        .children(h.text.style({ ...s.action.text, ...text }).children(label));
    return h.view
      .prop('className', className)
      .style(s.root.view)
      .children(
        h.view.style(s.body.view).children(
          h.text.style(s.question.text).children(question),
          h.text
            .key(active.key)
            .style(s.prose.text)
            .children(
              active.body.map((part, i) =>
                typeof part === 'string'
                  ? part
                  : h.text.key(String(i)).style(s.chip.text).children(part.code),
              ),
            ),
        ),
        open &&
          h.view
            .key('alternatives')
            .style(s.drawer.view)
            .children(
              h.text.style(s.drawerTitle.text).children('Other options'),
              others.map(({ option, index }) =>
                Pressable(h, {
                  onPress: RecommendationCardState.RecommendationMessage.Picked({ index }),
                })
                  .key(option.key)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `${option.short}, ${option.label}`)
                  .style(s.alt.view)
                  .children(
                    meter(
                      option.signal,
                      RecommendationCardState.signalText(option.signal, option.label),
                    ),
                    h.text.style(s.altShort.text).children(option.short),
                    h.text.style(s.altLabel.text).children(option.label),
                  ),
              ),
            ),
        h.view
          .style(s.footer.view)
          .children(
            h.view
              .style(s.status.view)
              .children(
                meter(
                  active.signal,
                  RecommendationCardState.signalText(active.signal, active.label),
                ),
                h.text.style(s.statusText.text).children(active.label),
              ),
            h.view
              .style(s.actions.view)
              .children(
                action(
                  RecommendationCardState.RecommendationMessage.Toggled(),
                  'Alternatives',
                  open ? s.actionOpen.view : {},
                  {},
                ),
                action(
                  RecommendationCardState.RecommendationMessage.Dismissed({ index: selected }),
                  dismissed ? 'Dismissed' : 'Dismiss',
                  {},
                  dismissed ? s.dismissed.text : {},
                ),
                action(
                  RecommendationCardState.RecommendationMessage.Accepted({ index: selected }),
                  accepted ? 'Accepted' : active.cta,
                  accepted ? s.done.view : s.primary.view,
                  accepted ? s.done.text : s.primary.text,
                ),
              ),
          ),
      );
  },
});

/**
 * An agent suggestion with a confidence meter. "Alternatives" opens the other
 * options and picking one promotes it; the primary action accepts and
 * "Dismiss" turns the suggestion down.
 */
export function recommendationCard<M>(h: ThemedH<M>, options: RecommendationCardOptions<M> = {}) {
  const list = options.options ?? UiRecommendationCardOptions.defaultRecommendationOptions;
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      question: options.question ?? UiRecommendationCardOptions.defaultRecommendationQuestion,
      options: list,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Accept: ({ index }) => {
        const option = list[index];
        return option === undefined ? undefined : options.onAccept?.(option);
      },
      Dismiss: ({ index }) => {
        const option = list[index];
        return option === undefined ? undefined : options.onDismiss?.(option);
      },
    },
  });
}
