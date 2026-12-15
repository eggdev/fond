import * as GalleryChoiceGroups from '@repo/application/ui/gallery-choice-groups';
import { checks } from '@repo/design-system/ui/styles/checkbox';
import { choice } from '@repo/design-system/ui/styles/choice-group';
import { radioGroup } from '@repo/design-system/ui/web/radio-group';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Demo = Html.component(GalleryChoiceGroups.choiceGallerySpec).make({
  ...GalleryChoiceGroups.choiceGalleryState,
  view: (h, model) => {
    const root = h.div.class(
      stylex.props(choice.demo, h.props.scene === 'radio-group' && choice.demoRadio).className,
    );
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
                .class(plan ? stylex.props(choice.plans).className : undefined)
                .children(
                  (plan ? GalleryChoiceGroups.planChoices : GalleryChoiceGroups.densityChoices).map(
                    ([value, id, label]) =>
                      h.div
                        .class(stylex.props(checks.row).className)
                        .children(
                          g.item(value, { id, disabled: value === 'compact' }),
                          h.label.attr('for', id).children(label),
                        ),
                  ),
                ),
          });
        }),
        h.p.class(stylex.props(checks.summary).className).children(`Plan: ${model.plan}`),
      );
    }
    return root.children(
      ...GalleryChoiceGroups.demoToggles(model.range).map(({ labels, ...props }) =>
        toggleGroup(h, {
          ...props,
          view: (g) =>
            g
              .root()
              .class(props.key === 'align' ? undefined : stylex.props(choice.fit).className)
              .children(
                labels.map((label) =>
                  g.item(label.toLowerCase(), { disabled: label === 'Underline' }).children(label),
                ),
              ),
        }),
      ),
      h.p.class(stylex.props(checks.summary).className).children(`Range: ${model.range}`),
    );
  },
});
export function galleryChoiceGroups<M>(h: Html.H<M>) {
  return {
    'radio-group': () => Demo(h, { key: 'gallery-radio', props: { scene: 'radio-group' } }),
    'toggle-group': () => Demo(h, { key: 'gallery-toggles', props: { scene: 'toggle-group' } }),
  };
}
