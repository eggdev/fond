import { Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';
import { MenuProps } from 'effect/ui/kit';

/** How long a closing dropdown stays drawn: the fade-out speed token, in milliseconds. */
const menuExitMs = 150;

export const menuMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
  Exited: {},
});
export const menuEvent = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Boolean },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
});

const { open: _open, ...kitFields } = MenuProps.fields;

/**
 * A menu over the kit's `Menu` with Radix's controllable `open`: `open` or
 * `defaultOpen`, `OpenChanged` and `Picked` out, and with `exitMotion` the
 * popup stays drawn for `menuExitMs` after it closes, so its content can fade.
 */
export const menuSpec = {
  name: 'DesignSystemMenu',
  props: Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    exitMotion: Schema.optional(Schema.Boolean),
    ...kitFields,
  }),
  model: Schema.Struct({ open: Schema.Boolean, held: Schema.Boolean }),
  message: menuMessage,
  events: menuEvent,
} as const;

/** Ends a closing dropdown's hold once its content has faded. */
export const menuReleaseExit = Command.make('DesignSystemMenuRelease', {}, () =>
  Effect.sleep(menuExitMs).pipe(Effect.as(menuMessage.Exited())),
);
