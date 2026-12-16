import * as Native from '@effect/ui-native/Native';
import * as GalleryChoiceGroups from '@repo/application/ui/gallery-choice-groups';
import { radioGroup } from '@repo/design-system/ui/native/radio-group';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import { choice } from '@repo/design-system/ui/native/styles/choice-group';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';

const Demo = Native.component({
  ...GalleryChoiceGroups.choiceGallerySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryChoiceGroups.choiceGalleryState,
  view: (h, model) => {
    const styles = choice(h.reads.theme);
    const summary = checks(h.reads.theme).summary.text;
    const root = h.view.style({
      ...styles.demo.view,
      ...(h.props.scene === 'radio-group' && styles.demoRadio.view),
    });
    if (h.props.scene === 'radio-group') {
      return root.children(
        ...(['density', 'plan'] as const).map((key) => {
          const plan = key === 'plan';
          return radioGroup(h, {
            key,
            ...(plan
              ? {
                  value: model.plan,
                  onValueChange: (value: string) =>
                    GalleryChoiceGroups.GalleryChoiceMessage.Plan({ value }),
                }
              : { defaultValue: 'comfortable' }),
            label: plan ? 'Plan' : 'Density',
            view: (g) =>
              g
                .root()
                .style(plan ? styles.plans.view : {})
                .children(
                  (plan ? GalleryChoiceGroups.planChoices : GalleryChoiceGroups.densityChoices).map(
                    ([value, id, label]) =>
                      g.item(value, { id, label, disabled: value === 'compact' }),
                  ),
                ),
          });
        }),
        h.text.style(summary).children(`Plan: ${model.plan}`),
      );
    }
    return root.children(
      ...GalleryChoiceGroups.demoToggles(model.range).map(({ labels, ...props }) =>
        toggleGroup(h, {
          ...props,
          view: (g) =>
            g
              .root()
              .style(props.key === 'align' ? {} : styles.fit.view)
              .children(
                labels.map((label) =>
                  g
                    .item(label.toLowerCase(), { label, disabled: label === 'Underline' })
                    .children(label),
                ),
              ),
        }),
      ),
      h.text.style(summary).children(`Range: ${model.range}`),
    );
  },
});
export function galleryChoiceGroups<M>(h: ThemedH<M>) {
  return {
    'radio-group': () => Demo(h, { key: 'gallery-radio', props: { scene: 'radio-group' } }),
    'toggle-group': () => Demo(h, { key: 'gallery-toggles', props: { scene: 'toggle-group' } }),
  };
}
