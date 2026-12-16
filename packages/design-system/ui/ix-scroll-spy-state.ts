import type { IxScrollSpySection } from '@repo/design-system/ui/ix-scroll-spy-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const IX_SCROLL_SPY_SETTLE_MS = 420;
export const IX_SCROLL_SPY_RELEASE_MS = 900;

export const ixScrollSpySectionSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
});

export const ixScrollSpyMessage = UiSchema.TaggedEnum({
  Started: {},
  Selected: { id: Schema.String },
  Active: { id: Schema.String },
  Announced: { token: Schema.String },
});

export const ixScrollSpyEvents = UiSchema.TaggedEnum({
  Changed: { id: Schema.String },
});

export const ixScrollSpySpec = {
  name: 'IxScrollSpy',
  props: Schema.Struct({
    sections: Schema.Array(ixScrollSpySectionSchema),
    activeId: Schema.optional(Schema.String),
    offset: Schema.Number,
    rootId: Schema.String,
    label: Schema.String,
  }),
  model: Schema.Struct({
    activeId: Schema.String,
    announce: Schema.String,
    seq: Schema.Number,
  }),
  message: ixScrollSpyMessage,
  events: ixScrollSpyEvents,
} as const;

export type IxScrollSpyProps = typeof ixScrollSpySpec.props.Type;
export type IxScrollSpyModel = typeof ixScrollSpySpec.model.Type;

export function currentIxScrollSpyActiveId(
  props: IxScrollSpyProps,
  model: IxScrollSpyModel,
): string {
  return props.activeId ?? model.activeId;
}

export function findIxScrollSpyLabel(
  sections: ReadonlyArray<IxScrollSpySection>,
  id: string,
): string {
  return sections.find((section) => section.id === id)?.label ?? '';
}

export function ixScrollSpyReadingLine(
  containerTop: number,
  viewport: number,
  scrollTop: number,
  maxScroll: number,
  offset: number,
): number {
  const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 1;
  return containerTop + offset + ratio * Math.max(0, viewport - offset - 1);
}

export function ixScrollSpyActiveSection(
  entries: ReadonlyArray<{ readonly id: string; readonly top: number }>,
  line: number,
  atEnd: boolean,
): string {
  let current = '';
  let last = '';
  for (const entry of entries) {
    last = entry.id;
    if (current === '') {
      current = entry.id;
    }
    if (entry.top <= line + 1) {
      current = entry.id;
    }
  }
  return atEnd && last !== '' ? last : current;
}

export function ixScrollSpyScrollTarget(
  sectionOffsetTop: number,
  viewport: number,
  maxScroll: number,
  offset: number,
): number {
  if (maxScroll <= 0) {
    return 0;
  }
  const usable = Math.max(0, viewport - offset - 1);
  return Math.min(maxScroll, Math.max(0, (sectionOffsetTop - offset) / (1 + usable / maxScroll)));
}
