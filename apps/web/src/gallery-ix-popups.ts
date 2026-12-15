import { color, leading, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { ixDropdown } from '@repo/design-system/ui/web/ix-dropdown';
import { ixPopover } from '@repo/design-system/ui/web/ix-popover';
import * as IxTooltipGroup from '@repo/design-system/ui/web/ix-tooltip-group';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: space[6] },
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space[3] },
  cardBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    maxWidth: 'calc(var(--spacing) * 56)',
  },
  title: {
    margin: 0,
    fontSize: text.caption,
    lineHeight: leading.caption,
    fontWeight: weight.medium,
    color: color.fg,
  },
  muted: {
    margin: 0,
    fontSize: text.caption,
    lineHeight: leading.caption,
    color: color.fgMuted,
  },
});

const plans = [
  { value: 'studio', label: 'Studio', hint: '450 sq ft' },
  { value: 'one', label: 'One bedroom', hint: '640 sq ft' },
  { value: 'two', label: 'Two bedroom', hint: '940 sq ft' },
  { value: 'three', label: 'Three bedroom', hint: '1,210 sq ft', disabled: true },
  { value: 'loft', label: 'Loft', hint: '780 sq ft' },
];

const parking = [
  { value: 'none', label: 'No parking' },
  { value: 'covered', label: 'Covered space' },
  { value: 'garage', label: 'Garage' },
];

const TooltipDemoMessage = UiSchema.TaggedEnum({
  WarmChanged: { warm: Schema.Boolean },
});

const TooltipGroupDemo = Html.component({
  name: 'IxTooltipGroupGalleryDemo',
  model: Schema.Struct({ warm: Schema.Boolean }),
  message: TooltipDemoMessage,
}).make({
  init: () => ({ warm: false }),
  update: {
    WarmChanged: ($, { warm }) => $.evolve({ warm }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stack).className).children(
      IxTooltipGroup.ixTooltipGroup(h, {
        key: 'group',
        onWarmChange: (warm) => TooltipDemoMessage.WarmChanged({ warm }),
        children: (tip) =>
          h.div.class(stylex.props(layout.row).className).children(
            tip({
              key: 'bold',
              label: 'Bold',
              children: button(h, { label: 'Bold', variant: 'outline' }),
            }),
            tip({
              key: 'italic',
              label: 'Italic text style',
              children: button(h, { label: 'Italic', variant: 'outline' }),
            }),
            tip({
              key: 'underline',
              label: 'Underline',
              children: button(h, { label: 'Underline', variant: 'outline' }),
            }),
            tip({
              key: 'strike',
              label: 'Strikethrough with a longer label',
              children: button(h, { label: 'Strike', variant: 'outline' }),
            }),
          ),
      }),
      h.p.class(stylex.props(layout.muted).className).children(`warm ${model.warm}`),
      IxTooltipGroup.ixTooltip(h, {
        key: 'solo',
        label: 'Below the trigger',
        side: 'bottom',
        children: button(h, { label: 'Solo', variant: 'outline' }),
      }),
    ),
});

const DropdownDemoMessage = UiSchema.TaggedEnum({
  PlanChanged: { value: Schema.String },
  ParkingChanged: { value: Schema.String },
});

const DropdownDemo = Html.component({
  name: 'IxDropdownGalleryDemo',
  model: Schema.Struct({ plan: Schema.String, parking: Schema.String }),
  message: DropdownDemoMessage,
}).make({
  init: () => ({ plan: 'one', parking: 'none' }),
  update: {
    PlanChanged: ($, { value }) => $.evolve({ plan: value }),
    ParkingChanged: ($, { value }) => $.evolve({ parking: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stack).className).children(
      h.div.class(stylex.props(layout.row).className).children(
        ixDropdown(h, {
          key: 'plan',
          label: 'Floor plan',
          items: plans,
          value: model.plan,
          onChange: (value) => DropdownDemoMessage.PlanChanged({ value }),
        }),
        ixDropdown(h, {
          key: 'parking',
          label: 'Parking',
          items: parking,
          defaultValue: 'covered',
          onChange: (value) => DropdownDemoMessage.ParkingChanged({ value }),
        }),
        ixDropdown(h, { key: 'pets', label: 'Pets', items: parking, disabled: true }),
      ),
      h.p
        .class(stylex.props(layout.muted).className)
        .children(`plan ${model.plan}, parking ${model.parking}`),
      ixDropdown(h, {
        key: 'amenities',
        label: 'Amenities',
        items: [],
        emptyLabel: 'No amenities listed',
      }),
    ),
});

export function galleryIxPopups<M>(h: Html.H<M>) {
  return {
    'ix-popover': () =>
      h.div.class(stylex.props(layout.stack).className).children(
        h.div.class(stylex.props(layout.row).className).children(
          ixPopover(h, {
            key: 'unit',
            label: 'Unit details',
            trigger: h.text('Unit 204'),
            children: h.div
              .class(stylex.props(layout.cardBody).className)
              .children(
                h.p.class(stylex.props(layout.title).className).children('Unit 204'),
                h.p
                  .class(stylex.props(layout.muted).className)
                  .children('Two bedrooms, 940 sq ft, available August 1.'),
                button(h, { label: 'Save to shortlist', variant: 'outline', size: 'sm' }),
              ),
          }),
          ixPopover(h, {
            key: 'parking',
            label: 'Parking',
            side: 'top',
            align: 'start',
            trigger: h.text('Parking flips below'),
            children: h.p
              .class(stylex.props(layout.muted).className)
              .children(
                'This opens above its trigger when there is room, and below when there is not.',
              ),
          }),
          ixPopover(h, {
            key: 'pets',
            label: 'Pets',
            side: 'right',
            align: 'start',
            trigger: h.text('Pets (right)'),
            children: h.p
              .class(stylex.props(layout.muted).className)
              .children('Cats and dogs under 50 lbs are welcome.'),
          }),
          ixPopover(h, {
            key: 'hours',
            label: 'Hours',
            side: 'left',
            align: 'end',
            trigger: h.text('Hours (left)'),
            defaultOpen: true,
            children: h.p
              .class(stylex.props(layout.muted).className)
              .children('Open daily, 10am to 5pm.'),
          }),
        ),
        h.p
          .class(stylex.props(layout.muted).className)
          .children('Press Escape or click away to dismiss a popover.'),
      ),
    'ix-tooltip-group': () => TooltipGroupDemo(h, {}),
    'ix-dropdown': () => DropdownDemo(h, {}),
  };
}
