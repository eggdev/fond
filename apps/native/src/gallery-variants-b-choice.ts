import * as Native from '@effect/ui-native/Native';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { radioGroup } from '@repo/design-system/ui/native/radio-group';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';

const panel = (surface: string) => ({
  width: 344,
  paddingHorizontal: 16,
  paddingVertical: 24,
  justifyContent: 'center' as const,
  backgroundColor: surface,
});

// Checkbox Cards: each option is a card with a checkbox, a title and a description. A press on
// the card toggles its checkbox.
const CheckboxCardsGallery = Native.component({
  name: 'CheckboxCardsGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.style(panel(h.reads.theme.surface)).children(
      h.view.style({ gap: 8 }).children(
        NativeCheckbox.checkbox(h, {
          key: 'cc-push',
          id: 'cc-push',
          card: true,
          label: 'Push Notifications',
          description: 'Alerts & updates',
          defaultChecked: true,
        }),
        NativeCheckbox.checkbox(h, {
          key: 'cc-email',
          id: 'cc-email',
          card: true,
          label: 'Email Digest',
          description: 'Weekly summary',
          defaultChecked: false,
        }),
      ),
    ),
});

// Radio Cards: each option is a card with a radio, a title and a description. A press on the card
// selects it, and the group keeps one card selected.
const RadioCardsGallery = Native.component({
  name: 'RadioCardsGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.style(panel(h.reads.theme.surface)).children(
      radioGroup(h, {
        key: 'payment',
        defaultValue: 'card',
        variant: 'card',
        label: 'Payment method',
        view: (g) =>
          g
            .root()
            .children(
              g.item('card', { label: 'Credit Card', description: 'Visa, Mastercard' }),
              g.item('paypal', { label: 'PayPal', description: 'Secure payment' }),
            ),
      }),
    ),
});

export function galleryChoiceVariants<M>(h: ThemedH<M>) {
  return {
    'checkbox-cards': () => CheckboxCardsGallery(h, { key: 'gallery-checkbox-cards' }),
    'radio-cards': () => RadioCardsGallery(h, { key: 'gallery-radio-cards' }),
  };
}
