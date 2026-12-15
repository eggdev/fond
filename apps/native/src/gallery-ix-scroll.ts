import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { ixHideOnScroll } from '@repo/design-system/ui/native/ix-hide-on-scroll';
import { ixScrollSpy } from '@repo/design-system/ui/native/ix-scroll-spy';
import { ixStickyHeader } from '@repo/design-system/ui/native/ix-sticky-header';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const spySections = [
  { id: 'spy-overview', label: 'Overview' },
  { id: 'spy-features', label: 'Features' },
  { id: 'spy-pricing', label: 'Pricing' },
  { id: 'spy-reviews', label: 'Reviews' },
  { id: 'spy-faq', label: 'FAQ' },
] as const;

const spyCopy =
  'Each section is tall enough that the strip above has to follow the scroll position. The line that picks the active section moves down the container as it scrolls, so the last section can become active even when it is shorter than the container.';

const stickyRows = globalThis.Array.from(
  { length: 24 },
  (_, index) => `Unit ${100 + index} walkthrough completed with no open items.`,
);

const hideRows = globalThis.Array.from(
  { length: 24 },
  (_, index) => `Inspection note ${index + 1}: unit ${100 + index} walkthrough completed.`,
);

const SpyDemoMessage = UiSchema.TaggedEnum({
  Changed: { id: Schema.String },
});

const NativeScrollSpyDemo = Native.component({
  name: 'NativeGalleryIxScrollSpyDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ active: Schema.String }),
  message: SpyDemoMessage,
}).make({
  init: () => ({ active: spySections[0].id }),
  update: {
    Changed: ($, { id }) => $.evolve({ active: id }),
  },
  view: (h, model) =>
    h.view.style({ gap: 16 }).children(
      ixScrollSpy(h, {
        key: 'spy',
        sections: spySections,
        activeId: model.active,
        offset: 24,
        onChange: (id) => SpyDemoMessage.Changed({ id }),
      }),
      h.scroll
        .prop('accessibilityLabel', 'Document sections')
        .style({
          height: 240,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: h.reads.theme.line,
          backgroundColor: h.reads.theme.surface,
          padding: 16,
        })
        .children(
          ...spySections.map((section) =>
            h.view
              .key(section.id)
              .style({ marginBottom: 24, minHeight: 140 })
              .children(
                h.text
                  .style({
                    color: h.reads.theme.fg,
                    fontSize: 16,
                    fontWeight: '500',
                    marginBottom: 8,
                  })
                  .children(section.label),
                h.text.style({ color: h.reads.theme.fgMuted, fontSize: 14 }).children(spyCopy),
              ),
          ),
        ),
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 14 })
        .children(`Active: ${model.active}`),
    ),
});

export function galleryIxScroll<M>(h: ThemedH<M>) {
  return {
    'ix-scroll-spy': () => NativeScrollSpyDemo(h, { key: 'native-gallery-ix-scroll-spy' }),
    'ix-sticky-header': () =>
      ixStickyHeader(h, {
        key: 'notes',
        title: 'Inspection notes',
        subtitle: 'Building A, level 3',
        maxHeight: 260,
        children: h.view
          .style({ gap: 8, paddingHorizontal: 16, paddingBottom: 16 })
          .children(
            ...stickyRows.map((textValue, index) =>
              h.text
                .key(String(index))
                .style({ color: h.reads.theme.fgMuted, fontSize: 14 })
                .children(textValue),
            ),
          ),
      }),
    'ix-hide-on-scroll': () =>
      ixHideOnScroll(h, {
        key: 'notes',
        maxHeight: 240,
        label: 'Inspection notes',
        bar: h.view
          .style({
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          })
          .children(
            h.text
              .style({ color: h.reads.theme.fg, fontSize: 14, fontWeight: '500' })
              .children('Inspections'),
            button(h, { variant: 'outline', size: 'sm', label: 'Filter' }),
          ),
        children: h.view
          .style({ gap: 8, paddingHorizontal: 12, paddingBottom: 12 })
          .children(
            ...hideRows.map((textValue, index) =>
              h.text
                .key(String(index))
                .style({ color: h.reads.theme.fgMuted, fontSize: 14 })
                .children(textValue),
            ),
          ),
      }),
  };
}
