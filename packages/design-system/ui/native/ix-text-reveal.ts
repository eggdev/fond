import * as Native from '@effect/ui-native/Native';
import type { IxTextRevealOptions } from '@repo/design-system/ui/ix-text-reveal-options';
import * as IxTextRevealState from '@repo/design-system/ui/ix-text-reveal-state';
import { button } from '@repo/design-system/ui/native/button';
import { ixTextReveal as ixTextRevealStyles } from '@repo/design-system/ui/native/styles/ix-text-reveal';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxTextRevealControl = Native.component({
  ...IxTextRevealState.ixTextRevealSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({
    ...IxTextRevealState.ixTextRevealInitial($.props),
    inView: true,
  }),
  update: {
    Seen: ($) => ($.model.inView ? $.model : $.evolve({ inView: true })),
    Left: ($) => ($.model.inView ? $.evolve({ inView: false }) : $.model),
    Replayed: ($) =>
      $.evolve({
        inView: true,
        generation: $.model.generation + 1,
        revealed: $.props.reducedMotion ? IxTextRevealState.textRevealGroups($.props).count : 0,
      }),
    Stepped: ($, { generation, from }) =>
      generation === $.model.generation && from === $.model.revealed
        ? $.evolve({ revealed: from + 1 })
        : $.model,
  },
  subscriptions: ({ model, props }) => IxTextRevealState.ixTextRevealSubscriptions(model, props),
  view: (h, model) => {
    const { props } = h;
    const s = ixTextRevealStyles(h.reads.theme);
    const { groups, count } = IxTextRevealState.textRevealGroups(props);
    const started = props.play && (!props.startOnView || model.inView);
    let shown = 0;
    if (props.reducedMotion) {
      shown = count;
    } else if (started) {
      shown = model.revealed;
    }

    return h.view
      .prop('accessibilityLabel', props.text)
      .prop('testID', `ix-text-reveal-gen-${model.generation}`)
      .style(s.root.view)
      .children(
        h.view.style(s.visual.view).children(
          groups.map((group) =>
            h.view
              .key(`${model.generation}-${group.key}`)
              .style(s.group.view)
              .children(
                group.units.map((unit) => {
                  const visible = unit.index < shown;
                  return h.text
                    .key(`${model.generation}-${unit.key}`)
                    .style({
                      ...s.unit.text,
                      opacity: visible ? 1 : 0,
                    })
                    .children(unit.text);
                }),
              ),
          ),
        ),
        props.showReplay &&
          h.view.style(s.footer.view).children(
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: props.replayLabel,
              onPress: IxTextRevealState.ixTextRevealMessage.Replayed(),
            }),
          ),
      );
  },
});

/** Staggered reveal of words or characters with optional replay. */
export function ixTextReveal<M>(h: ThemedH<M>, options: IxTextRevealOptions) {
  return IxTextRevealControl(h, {
    key: options.key,
    props: {
      text: options.text,
      by: options.by ?? 'word',
      stagger: options.stagger ?? 0.055,
      maxDuration: options.maxDuration ?? 1.6,
      startOnView: options.startOnView ?? true,
      play: options.play ?? true,
      once: options.once ?? true,
      amount: options.amount ?? 0.35,
      showReplay: options.showReplay ?? false,
      replayLabel: options.replayLabel ?? 'Replay',
      reducedMotion: options.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
