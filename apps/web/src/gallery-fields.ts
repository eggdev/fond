import * as GalleryFields from '@repo/application/ui/gallery-fields';
import { button } from '@repo/design-system/ui/styles/button';
import { field } from '@repo/design-system/ui/web/field';
import { form } from '@repo/design-system/ui/web/form';
import { input } from '@repo/design-system/ui/web/input';
import * as LabelSample from '@repo/design-system/ui/web/internal/label-sample';
import { label as uiLabel } from '@repo/design-system/ui/web/label';
import { textarea } from '@repo/design-system/ui/web/textarea';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  form: { display: 'flex', flexDirection: 'column', width: 360, maxWidth: '100%', gap: 16 },
  group: { display: 'flex', flexDirection: 'column', gap: 24 },
  field: { width: 360, maxWidth: '100%' },
  labels: { display: 'flex', flexDirection: 'column', gap: 16 },
  stack: { display: 'flex', flexDirection: 'column', gap: 8 },
  row: { display: 'flex', alignItems: 'center', gap: 8 },
  status: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
});
const Profile = Html.component(GalleryFields.profileSpec).make({
  ...GalleryFields.profileState,
  view: (h, { status }) =>
    h.div.class(stylex.props(layout.form).className).children(
      form(h, {
        key: 'profile',
        defaultValues: GalleryFields.profileDefaults,
        resolver: GalleryFields.profileErrors,
        onSubmit: GalleryFields.profileSubmit,
        onInvalid: () => GalleryFields.profileMessage.Failed(),
        view: (f) =>
          f
            .root()
            .class(stylex.props(layout.group).className)
            .children(
              GalleryFields.profileFields.map(({ name, label, placeholder, description }) => {
                const part = f.field(name);
                return part.item().children(
                  part.label().children(label),
                  name === 'bio'
                    ? part.control(textarea(h).attr('placeholder', placeholder), {
                        as: 'textarea',
                      })
                    : part.control(input(h).attr('placeholder', placeholder)),
                  part.description().children(description),
                  part.message(),
                );
              }),
              h.div.class(stylex.props(layout.row).className).children(
                f
                  .submitButton()
                  .class(stylex.props(button.base, button.primary, button.regular).className)
                  .children('Submit'),
                f
                  .resetButton()
                  .class(stylex.props(button.base, button.outline, button.regular).className)
                  .children('Reset'),
              ),
            ),
      }),
      h.p.attr('role', 'status').class(stylex.props(layout.status).className).children(status),
    ),
});
export function galleryFields<M>(h: Html.H<M>) {
  return {
    label: () =>
      h.div
        .class(stylex.props(layout.labels).className)
        .children(
          h.div
            .class(stylex.props(layout.stack).className)
            .children(
              uiLabel(h, { htmlFor: 'label-demo-email' }).children('Email'),
              LabelSample.labelSampleInput(h, 'label-demo-email'),
            ),
          h.div
            .class(stylex.props(layout.row).className)
            .children(
              LabelSample.labelSampleCheckbox(h, 'label-demo-off'),
              uiLabel(h, { htmlFor: 'label-demo-off', disabled: true }).children(
                'Disabled checkbox',
              ),
            ),
        ),
    field: () =>
      h.div.class(stylex.props(layout.group, layout.field).className).children(
        GalleryFields.exampleFields.map((spec) =>
          field(h, {
            ...spec,
            children: input(h).attrs({
              type: spec.label === 'Email' ? 'email' : 'text',
              placeholder: 'placeholder' in spec ? spec.placeholder : undefined,
              value: 'value' in spec ? spec.value : undefined,
            }),
          }),
        ),
      ),
    form: () => Profile(h, {}),
  };
}
