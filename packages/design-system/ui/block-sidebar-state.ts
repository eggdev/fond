import * as BlockSidebarContentData from '@repo/design-system/ui/block-sidebar-content-data';
import * as BlockSidebarData from '@repo/design-system/ui/block-sidebar-data';
import type { SidebarLayout } from '@repo/design-system/ui/block-sidebar-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockSidebarMessage = UiSchema.TaggedEnum({
  SetLayout: { layout: Schema.String },
  Picked: { id: Schema.String },
  ToggledGroup: { id: Schema.String },
  PickedClinic: { id: Schema.String },
  ToggledFold: {},
  ToggledSheet: {},
  ClosedSheet: {},
  PickedMail: { id: Schema.String },
  Acted: { text: Schema.String },
  PickedHeading: { id: Schema.String },
});

export const blockSidebarSpec = {
  name: 'DesignSystemBlockSidebar',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    layout: Schema.String,
    folded: Schema.Boolean,
    sheet: Schema.Boolean,
    clinic: Schema.String,
    current: Schema.Struct({
      rail: Schema.String,
      workspace: Schema.String,
      inbox: Schema.String,
      docs: Schema.String,
    }),
    open: Schema.Array(Schema.String),
    mail: Schema.String,
    unread: Schema.Array(Schema.String),
    heading: Schema.String,
    status: Schema.String,
  }),
  message: BlockSidebarMessage,
} as const;

const definition = Component.define(blockSidebarSpec);
const Message = BlockSidebarMessage;

export const toSidebarLayout = (value: string): SidebarLayout => {
  if (value === 'workspace' || value === 'inbox' || value === 'docs') {
    return value;
  }
  return 'rail';
};

const state = {
  init: definition.init(() => ({
    layout: 'rail',
    folded: false,
    sheet: false,
    clinic: 'harbour',
    current: { rail: 'harbour', workspace: 'overview', inbox: 'inbox', docs: 'set-up' },
    open: ['clinics', 'rooms', 'getting-started', 'bookings'],
    mail: 'm1',
    unread: BlockSidebarContentData.UNREAD0,
    heading: '',
    status: '',
  })),
  update: definition.update({
    SetLayout: ($, { layout }) => $.evolve({ layout, sheet: false, status: '' }),
    Picked: ($, { id }) => {
      const layout = toSidebarLayout($.model.layout);
      const base = {
        current: { ...$.model.current, [layout]: id },
        sheet: false,
        status: '',
        heading: '',
      };
      if (layout === 'inbox') {
        const first = BlockSidebarContentData.inFolder(id)[0];
        return $.evolve({
          ...base,
          mail: first?.id ?? '',
          unread: first ? $.model.unread.filter((u) => u !== first.id) : $.model.unread,
        });
      }
      return $.evolve(base);
    },
    ToggledGroup: ($, { id }) =>
      $.model.folded
        ? $.evolve({
            folded: false,
            open: $.model.open.includes(id) ? $.model.open : [...$.model.open, id],
          })
        : $.evolve({
            open: $.model.open.includes(id)
              ? $.model.open.filter((o) => o !== id)
              : [...$.model.open, id],
          }),
    PickedClinic: ($, { id }) => $.evolve({ clinic: id }),
    ToggledFold: ($) => $.evolve({ folded: !$.model.folded }),
    ToggledSheet: ($) => $.evolve({ sheet: !$.model.sheet }),
    ClosedSheet: ($) => ($.model.sheet ? $.evolve({ sheet: false }) : $.model),
    PickedMail: ($, { id }) =>
      $.evolve({ mail: id, unread: $.model.unread.filter((u) => u !== id), status: '' }),
    Acted: ($, { text }) => $.evolve({ status: text }),
    PickedHeading: ($, { id }) => $.evolve({ heading: id }),
  }),
};

export type BlockSidebarModel = typeof blockSidebarSpec.model.Type;
type Update = Component.Update<
  BlockSidebarModel,
  typeof Message.Type,
  never,
  typeof blockSidebarSpec.props.Type
>;

const blockSidebarStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockSidebarView(model: BlockSidebarModel) {
  const layout = toSidebarLayout(model.layout);
  const meta = BlockSidebarData.LAYOUTS.find((l) => l.id === layout) ?? BlockSidebarData.LAYOUTS[0];
  const sections = BlockSidebarData.NAV[layout];
  const current = model.current[layout];
  const clinic =
    BlockSidebarData.CLINICS.find((c) => c.id === model.clinic) ?? BlockSidebarData.CLINICS[0];
  const parent = BlockSidebarData.parentOf(sections, current);
  const currentLabel = BlockSidebarData.labelOf(sections, current);
  let crumbs: ReadonlyArray<string>;
  if (layout === 'rail') {
    crumbs = ['Fernhill', ...(parent ? [parent.label] : []), currentLabel];
  } else if (layout === 'workspace') {
    crumbs = [clinic?.name ?? 'Harbour Street', currentLabel];
  } else if (layout === 'inbox') {
    crumbs = ['Messages', currentLabel];
  } else {
    crumbs = ['Help centre', ...(parent ? [parent.label] : []), currentLabel];
  }
  const brandTitle =
    layout === 'workspace' ? (clinic?.name ?? 'Harbour Street') : BlockSidebarData.BRAND[layout];
  return { layout, meta, sections, current, clinic, crumbs, brandTitle };
}

type BlockSidebarStateUpdate = Component.Update<
  typeof blockSidebarSpec.model.Type,
  typeof blockSidebarSpec.message.Type,
  never,
  typeof blockSidebarSpec.props.Type
>;

export const blockSidebarState = {
  ...blockSidebarStateRaw,
  update: ($: BlockSidebarStateUpdate, message: typeof blockSidebarSpec.message.Type) =>
    blockSidebarStateRaw.update($, message),
};
