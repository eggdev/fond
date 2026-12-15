import type {
  SidebarNavOptions,
  SidebarNavSection,
} from '@repo/design-system/ui/sidebar-nav-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

const sections = Schema.declare((input: unknown): input is ReadonlyArray<SidebarNavSection> =>
  globalThis.Array.isArray(input),
);

export const sidebarNavMessage = UiSchema.TaggedEnum({
  /** The pointer entered an item, or focus moved to it; `null` once it left. */
  Hovered: { key: Schema.NullOr(Schema.String) },
  Chose: { key: Schema.String },
  Typed: { query: Schema.String },
  Added: { key: Schema.String },
  PressedWorkspace: {},
  PressedAction: {},
});
export const sidebarNavEvents = UiSchema.TaggedEnum({
  Navigated: { key: Schema.String },
  Searched: { query: Schema.String },
  Added: { key: Schema.String },
  PressedWorkspace: {},
  PressedAction: {},
});
export const sidebarNavSpec = {
  name: 'DesignSystemSidebarNav',
  props: Schema.Struct({
    sections,
    active: Schema.optional(Schema.String),
    defaultActive: Schema.optional(Schema.String),
    workspace: Schema.String,
    detail: Schema.String,
    /** The workspace header is a switcher only when the caller answers it. */
    switchable: Schema.Boolean,
    query: Schema.optional(Schema.String),
    searchLabel: Schema.String,
    navLabel: Schema.String,
    actionLabel: Schema.optional(Schema.String),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    active: Schema.String,
    hovered: Schema.NullOr(Schema.String),
    query: Schema.String,
  }),
  message: sidebarNavMessage,
  events: sidebarNavEvents,
} as const;
type Props = typeof sidebarNavSpec.props.Type;
type Model = typeof sidebarNavSpec.model.Type;

/** The current destination and the search text: the controlled ones, or the ones the nav keeps. */
export const sidebarNavCurrent = (props: Props, model: Model) => ({
  active: props.active ?? model.active,
  query: props.query ?? model.query,
});

export const sidebarNavState = {
  init: ($: { readonly props: Props }) => ({
    active: $.props.defaultActive ?? $.props.sections[0]?.items[0]?.key ?? '',
    hovered: null,
    query: '',
  }),
  update: (
    $: Component.Update<Model, typeof sidebarNavMessage.Type, typeof sidebarNavEvents.Type, Props>,
    m: typeof sidebarNavMessage.Type,
  ) => {
    if (m._tag === 'Hovered') {
      return $.evolve({ hovered: m.key });
    }
    if (m._tag === 'Chose') {
      return ($.props.active === undefined ? $.evolve({ active: m.key }) : $).emit(
        sidebarNavEvents.Navigated({ key: m.key }),
      );
    }
    if (m._tag === 'Typed') {
      return ($.props.query === undefined ? $.evolve({ query: m.query }) : $).emit(
        sidebarNavEvents.Searched({ query: m.query }),
      );
    }
    if (m._tag === 'Added') {
      return $.emit(sidebarNavEvents.Added({ key: m.key }));
    }
    if (m._tag === 'PressedAction') {
      return $.emit(sidebarNavEvents.PressedAction());
    }
    return $.emit(sidebarNavEvents.PressedWorkspace());
  },
};

/** The props and events a nav binds from its options, with the generic words' defaults. */
export function sidebarNavBindings<M>(options: SidebarNavOptions<M>) {
  return {
    key: options.key,
    props: {
      sections: options.sections,
      active: options.active,
      defaultActive: options.defaultActive,
      workspace: options.workspace.name,
      detail: options.workspace.detail ?? '',
      switchable: options.onWorkspace !== undefined,
      query: options.query,
      searchLabel: options.labels?.search ?? 'Quick search',
      navLabel: options.labels?.nav ?? 'Workspace navigation',
      actionLabel: options.action?.label,
      className: options.className,
    },
    onEmit: {
      Navigated: ({ key }: { readonly key: string }) => options.onNavigate?.(key),
      Searched: ({ query }: { readonly query: string }) => options.onSearch?.(query),
      Added: ({ key }: { readonly key: string }) => options.onAdd?.(key),
      PressedWorkspace: () => options.onWorkspace?.(),
      PressedAction: () => options.action?.onPress,
    },
  };
}
