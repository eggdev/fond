import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { ixHideOnScroll } from '@repo/design-system/ui/web/ix-hide-on-scroll';
import { ixScrollSpy } from '@repo/design-system/ui/web/ix-scroll-spy';
import { ixStickyHeader } from '@repo/design-system/ui/web/ix-sticky-header';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  spyColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    width: 'calc(var(--spacing) * 140)',
  },
  spyContainer: {
    height: 'calc(var(--spacing) * 75)',
    overflowY: 'auto',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    padding: space[4],
  },
  spySection: {
    marginBottom: space[6],
    height: 'calc(var(--spacing) * 50)',
    outlineStyle: 'none',
  },
  spyHeading: {
    margin: 0,
    marginBottom: space[2],
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.title,
    fontWeight: weight.medium,
  },
  mutedText: {
    margin: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.body,
    lineHeight: space[5],
  },
  cardColumn: {
    width: 'calc(var(--spacing) * 105)',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    margin: 0,
    paddingInline: space[4],
    paddingBottom: space[4],
    listStyleType: 'none',
  },
  hideList: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    margin: 0,
    paddingInline: space[3],
    paddingBottom: space[3],
    listStyleType: 'none',
  },
  barTitle: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.body,
    fontWeight: weight.medium,
  },
  barAction: {
    marginLeft: 'auto',
  },
  barRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    width: '100%',
  },
});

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

const ScrollSpyDemo = Html.component({
  name: 'GalleryIxScrollSpyDemo',
  model: Schema.Struct({ active: Schema.String }),
  message: SpyDemoMessage,
}).make({
  init: () => ({ active: spySections[0].id }),
  update: {
    Changed: ($, { id }) => $.evolve({ active: id }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.spyColumn).className).children(
      ixScrollSpy(h, {
        key: 'spy',
        sections: spySections,
        rootId: 'spy-root',
        offset: 24,
        onChange: (id) => SpyDemoMessage.Changed({ id }),
      }),
      h.div
        .attrs({ id: 'spy-root', tabindex: '0', role: 'region', 'aria-label': 'Document sections' })
        .class(stylex.props(layout.spyContainer).className)
        .children(
          spySections.map((section) =>
            h.section
              .key(section.id)
              .attr('id', section.id)
              .class(stylex.props(layout.spySection).className)
              .children(
                h.h2.class(stylex.props(layout.spyHeading).className).children(section.label),
                h.p.class(stylex.props(layout.mutedText).className).children(spyCopy),
              ),
          ),
        ),
      h.p.class(stylex.props(layout.mutedText).className).children(`Active: ${model.active}`),
    ),
});

function stickyHeaderDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.cardColumn).className).children(
    ixStickyHeader(h, {
      key: 'notes',
      title: 'Inspection notes',
      subtitle: 'Building A, level 3',
      maxHeight: 260,
      children: h.ul
        .class(stylex.props(layout.list).className)
        .children(
          stickyRows.map((textValue, index) =>
            h.li
              .key(String(index))
              .class(stylex.props(layout.mutedText).className)
              .children(textValue),
          ),
        ),
    }),
  );
}

function hideOnScrollDemo<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.cardColumn).className).children(
    ixHideOnScroll(h, {
      key: 'notes',
      maxHeight: 240,
      label: 'Inspection notes',
      bar: h.div.class(stylex.props(layout.barRow).className).children(
        h.span.key('title').class(stylex.props(layout.barTitle).className).children('Inspections'),
        h.div
          .key('filter')
          .class(stylex.props(layout.barAction).className)
          .children(button(h, { variant: 'outline', size: 'sm', label: 'Filter' })),
      ),
      children: h.ul
        .class(stylex.props(layout.hideList).className)
        .children(
          hideRows.map((textValue, index) =>
            h.li
              .key(String(index))
              .class(stylex.props(layout.mutedText).className)
              .children(textValue),
          ),
        ),
    }),
  );
}

export function galleryIxScroll<M>(h: Html.H<M>) {
  return {
    'ix-scroll-spy': () => ScrollSpyDemo(h, { key: 'gallery-ix-scroll-spy' }),
    'ix-sticky-header': () => stickyHeaderDemo(h),
    'ix-hide-on-scroll': () => hideOnScrollDemo(h),
  };
}
