import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { radioGroup } from '@repo/design-system/ui/web/radio-group';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  panel: {
    display: 'flex',
    width: 344,
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: 16,
    paddingBlock: 24,
    backgroundColor: 'var(--surface)',
    color: 'var(--fg)',
  },
  column: { display: 'flex', flexDirection: 'column', gap: 8, width: '100%' },
});

// Checkbox Cards: each option is a label card around a real checkbox, so the whole card is the
// hit area and the checkbox keeps its role, Space key and focus ring.
const CheckboxCardsGallery = Html.component({
  name: 'CheckboxCardsGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.class(stylex.props(layout.panel).className).children(
      h.div.class(stylex.props(layout.column).className).children(
        WebCheckbox.checkbox(h, {
          key: 'cc-push',
          id: 'cc-push',
          card: true,
          label: 'Push Notifications',
          description: 'Alerts & updates',
          defaultChecked: true,
        }),
        WebCheckbox.checkbox(h, {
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

// Radio Cards: each option is a bordered card with a radio, a title and a description. The whole
// card selects; arrow keys move and pick inside the group.
const RadioCardsGallery = Html.component({
  name: 'RadioCardsGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.class(stylex.props(layout.panel).className).children(
      radioGroup(h, {
        key: 'payment',
        defaultValue: 'card',
        variant: 'card',
        label: 'Payment method',
        view: (g) =>
          g
            .root({ className: stylex.props(layout.column).className ?? '' })
            .children(
              g.item('card', { label: 'Credit Card', description: 'Visa, Mastercard' }),
              g.item('paypal', { label: 'PayPal', description: 'Secure payment' }),
            ),
      }),
    ),
});

export function galleryChoiceVariants<M>(h: Html.H<M>) {
  return {
    'checkbox-cards': () => CheckboxCardsGallery(h, { key: 'gallery-checkbox-cards' }),
    'radio-cards': () => RadioCardsGallery(h, { key: 'gallery-radio-cards' }),
  };
}
