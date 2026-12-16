import type { IxPresencePerson } from '@repo/design-system/ui/ix-presence-avatars-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixPresencePersonSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  src: Schema.optional(Schema.String),
});

export const ixPresenceAvatarsMessage = UiSchema.TaggedEnum({
  Loaded: { id: Schema.String },
  Failed: { id: Schema.String },
  PressedOverflow: {},
});

export const ixPresenceAvatarsEvents = UiSchema.TaggedEnum({
  OverflowSelect: { ids: Schema.Array(Schema.String) },
});

export const ixPresenceAvatarsSpec = {
  name: 'IxPresenceAvatars',
  props: Schema.Struct({
    people: Schema.Array(ixPresencePersonSchema),
    max: Schema.Number,
    size: Schema.Number,
    overlap: Schema.Number,
    label: Schema.String,
    selectable: Schema.Boolean,
  }),
  model: Schema.Struct({
    loaded: Schema.Array(Schema.String),
    failed: Schema.Array(Schema.String),
  }),
  message: ixPresenceAvatarsMessage,
  events: ixPresenceAvatarsEvents,
} as const;

export type IxPresenceLayout = {
  readonly ordered: ReadonlyArray<IxPresencePerson>;
  readonly visible: ReadonlyArray<IxPresencePerson>;
  readonly hidden: ReadonlyArray<IxPresencePerson>;
  readonly overflow: number;
  readonly overflowText: string;
  readonly step: number;
  readonly chipWidth: number;
  readonly railWidth: number;
  readonly slots: number;
  readonly summary: string;
};

export function presenceInitials(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  if (words.length === 0) {
    return '?';
  }
  const first = [...(words[0] ?? '')][0] ?? '';
  const last = words.length > 1 ? ([...(words.at(-1) ?? '')][0] ?? '') : '';
  return (first + last).toUpperCase();
}

export function describePresence(names: ReadonlyArray<string>): string {
  if (names.length === 0) {
    return 'Nobody here';
  }
  if (names.length === 1) {
    return `${names[0]} is here`;
  }
  if (names.length === 2) {
    return `${names[0]} and ${names[1]} are here`;
  }
  const rest = names.length - 2;
  return `${names[0]}, ${names[1]} and ${rest} ${rest === 1 ? 'other' : 'others'} are here`;
}

export function computePresenceLayout(options: {
  readonly people: ReadonlyArray<IxPresencePerson>;
  readonly max: number;
  readonly size: number;
  readonly overlap: number;
}): IxPresenceLayout {
  const slots = Math.max(1, options.max);
  const ordered = options.people;
  const visible = ordered.slice(0, slots);
  const hidden = ordered.slice(slots);
  const overflow = hidden.length;
  const step = Math.max(1, options.size - options.overlap);
  const chipWidth = options.size + 8;
  let railWidth = 0;
  if (visible.length > 0) {
    railWidth =
      overflow > 0 ? visible.length * step + chipWidth : (visible.length - 1) * step + options.size;
  }
  return {
    ordered,
    visible,
    hidden,
    overflow,
    overflowText: `+${Math.min(overflow, 99)}`,
    step,
    chipWidth,
    railWidth,
    slots,
    summary: describePresence(ordered.map((person) => person.name)),
  };
}
