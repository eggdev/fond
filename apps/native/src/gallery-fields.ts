import * as Native from '@effect/ui-native/Native';
import * as GalleryFields from '@repo/application/ui/gallery-fields';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { field } from '@repo/design-system/ui/native/field';
import { form } from '@repo/design-system/ui/native/form';
import { input as uiInput } from '@repo/design-system/ui/native/input';
import { label as uiLabel } from '@repo/design-system/ui/native/label';
import { button } from '@repo/design-system/ui/native/styles/button';
import { textarea } from '@repo/design-system/ui/native/textarea';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Profile = Native.component({
  ...GalleryFields.profileSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryFields.profileState,
  view: (h, { status }) => {
    const { theme } = h.reads;
    const buttons = button(theme);
    return h.view.style({ width: 360, maxWidth: '100%', gap: 16 }).children(
      form(h, {
        key: 'profile',
        defaultValues: GalleryFields.profileDefaults,
        resolver: GalleryFields.profileErrors,
        onSubmit: GalleryFields.profileSubmit,
        onInvalid: () => GalleryFields.profileMessage.Failed(),
        view: (f) =>
          f
            .root()
            .style({ gap: 24 })
            .children(
              GalleryFields.profileFields.map(({ name, label, placeholder, description }) => {
                const part = f.field(name);
                const input = name === 'bio' ? textarea(h) : uiInput(h);
                return part.item().children(
                  part.label().children(label),
                  part
                    .control(input.placeholder(placeholder))
                    .prop('accessibilityLabel', label)
                    .prop(
                      'accessibilityHint',
                      part.error ? `${description} ${part.error}` : description,
                    )
                    .prop('keyboardType', name === 'email' ? 'email-address' : 'default'),
                  part.description().children(description),
                  part.message(),
                );
              }),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                f
                  .submitButton()
                  .prop('accessibilityLabel', 'Submit')
                  .style({ ...buttons.base.view, ...buttons.primary.view, ...buttons.regular.view })
                  .children(
                    h.text
                      .style({
                        ...buttons.base.text,
                        ...buttons.primary.text,
                        ...buttons.regular.text,
                      })
                      .children('Submit'),
                  ),
                f
                  .resetButton()
                  .prop('accessibilityLabel', 'Reset')
                  .style({ ...buttons.base.view, ...buttons.outline.view, ...buttons.regular.view })
                  .children(
                    h.text
                      .style({
                        ...buttons.base.text,
                        ...buttons.outline.text,
                        ...buttons.regular.text,
                      })
                      .children('Reset'),
                  ),
              ),
            ),
      }),
      h.text
        .prop('accessibilityLiveRegion', 'polite')
        .style({
          color: theme.fgMuted,
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 14,
          lineHeight: 20,
        })
        .children(status),
    );
  },
});
export function galleryFields<M>(h: ThemedH<M>) {
  const { theme } = h.reads;
  return {
    label: () =>
      h.view.style({ gap: 16 }).children(
        h.view.style({ gap: 8 }).children(
          uiLabel(h, { htmlFor: 'label-demo-email' }).children('Email'),
          uiInput(h)
            .placeholder('you@example.com')
            .prop('nativeID', 'label-demo-email')
            .prop('accessibilityLabel', 'Email')
            .prop('accessibilityLabelledBy', 'label-demo-email-label')
            .prop('keyboardType', 'email-address')
            .style({
              width: 256,
              maxWidth: '100%',
              backgroundColor: 'transparent',
              borderColor: theme.press,
            }),
        ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
          NativeCheckbox.checkbox(h, {
            id: 'label-demo-off',
            disabled: true,
            attrs: { 'aria-label': 'Disabled checkbox' },
          }),
          uiLabel(h, { htmlFor: 'label-demo-off', disabled: true }).children('Disabled checkbox'),
        ),
      ),
    field: () =>
      h.view.style({ width: 360, maxWidth: '100%', gap: 24 }).children(
        GalleryFields.exampleFields.map((spec) =>
          field(h, {
            ...spec,
            children: uiInput(h)
              .prop('keyboardType', spec.label === 'Email' ? 'email-address' : 'default')
              .prop('defaultValue', 'value' in spec ? spec.value : undefined)
              .prop('placeholder', 'placeholder' in spec ? spec.placeholder : undefined),
          }),
        ),
      ),
    form: () => Profile(h, {}),
  };
}
