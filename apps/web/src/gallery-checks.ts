import * as GalleryChecks from '@repo/application/ui/gallery-checks';
import { checks } from '@repo/design-system/ui/styles/checkbox';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { checkboxGroup } from '@repo/design-system/ui/web/checkbox-group';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Demo = Html.component(GalleryChecks.checksGallerySpec).make({
  ...GalleryChecks.checksGalleryState,
  view: (h, model) => {
    const wrapper = h.div.class(
      stylex.props(checks.demo, h.props.scene === 'checkbox-group' && checks.groupsDemo).className,
    );
    if (h.props.scene === 'checkbox') {
      return wrapper.children(
        GalleryChecks.demoCheckboxes(model).map((row) => WebCheckbox.checkbox(h, row)),
      );
    }
    if (h.props.scene === 'switch') {
      return wrapper.children(
        GalleryChecks.demoSwitches(model).map((row) => switchControl(h, row)),
      );
    }
    const groups = GalleryChecks.demoGroups(model, {
      email: h.span
        .class(stylex.props(checks.channel).className)
        .children(h.span.class(stylex.props(checks.dot).className), 'Email'),
      emailDescription: h.span.children(
        'Sent ',
        h.em.children('daily'),
        ' at ',
        h.strong.children('8am'),
      ),
      push: h.span.children(
        'Push ',
        h.code.class(stylex.props(checks.code).className).children('beta'),
      ),
      pushDescription: h.span
        .class(stylex.props(checks.underline).className)
        .children('Needs the app'),
    });
    return wrapper.children(
      ...groups.map((group) => checkboxGroup(h, group)),
      ...[
        `Selected: ${model.fruit.join(', ') || 'none'}`,
        `Channels: ${model.channels.join(', ') || 'none'}`,
      ].map((text) => h.p.class(stylex.props(checks.summary).className).children(text)),
    );
  },
});
export function galleryChecks<M>(h: Html.H<M>) {
  return {
    checkbox: () => Demo(h, { key: 'gallery-checkbox', props: { scene: 'checkbox' } }),
    switch: () => Demo(h, { key: 'gallery-switch', props: { scene: 'switch' } }),
    'checkbox-group': () =>
      Demo(h, { key: 'gallery-checkbox-group', props: { scene: 'checkbox-group' } }),
  };
}
