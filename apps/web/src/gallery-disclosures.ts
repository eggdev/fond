import { button } from '@repo/design-system/ui/styles/button';
import { accordion } from '@repo/design-system/ui/web/accordion';
import { collapsible } from '@repo/design-system/ui/web/collapsible';
import { icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ChevronsUpDown } from 'lucide';

const accordions = [
  {
    key: 'single',
    type: 'single',
    collapsible: true,
    defaultValue: 'item-1',
    items: [
      ['item-1', 'Is it accessible?', 'Yes. It adheres to the WAI-ARIA design pattern.'],
      [
        'item-2',
        'Is it styled?',
        'Yes. It comes with default styles that match the other components.',
      ],
      [
        'item-3',
        'Is it animated?',
        'Yes. It is animated by default, but you can disable it if you prefer.',
      ],
    ],
  },
  {
    key: 'multiple',
    type: 'multiple',
    items: [
      ['a', 'Multiple one', 'Several items can be open at once.'],
      ['b', 'Multiple two', 'This one stays open beside the first.'],
    ],
  },
  {
    key: 'locked',
    type: 'single',
    defaultValue: 'x',
    items: [
      ['x', 'Not collapsible', 'The open item cannot be closed by pressing it.'],
      ['y', 'Disabled item', 'Never shown.'],
      ['z', 'Last item', 'Opening it closes the first.'],
    ],
  },
] as const;

/** The accordion under a page title: level-2 headings and a count at the end of each row. */
const files = [
  ['src', 'Source', '12 files', 'The components and their options.'],
  ['docs', 'Docs', '3 files', 'The design rules and the component chooser.'],
] as const;

const sections = [
  {
    key: 'repos',
    title: '@peduarte starred 3 repositories',
    toggle: 'Toggle',
    visible: '@radix-ui/primitives',
    items: ['@radix-ui/colors', '@stitches/react'],
  },
  {
    key: 'open',
    title: 'Open on first render',
    toggle: 'Toggle open',
    items: ['@radix-ui/themes', '@radix-ui/icons'],
  },
  { key: 'disabled', title: 'Disabled', toggle: 'Toggle disabled', items: ['never shown'] },
] as const;

const layout = stylex.create({
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
  accordion: { display: 'flex', flexDirection: 'column', width: 480, maxWidth: '100%', gap: 40 },
  flow: { display: 'contents' },
  wrap: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 48 },
  section: { display: 'flex', flexDirection: 'column', width: 350, maxWidth: '100%', gap: 8 },
  heading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingInline: 16,
  },
  title: { fontSize: 14, lineHeight: '20px', fontWeight: 600 },
  square: { width: 36, paddingInline: 0 },
  list: { display: 'flex', flexDirection: 'column', gap: 8 },
  repo: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderRadius: 'var(--radius-control)',
    paddingInline: 16,
    paddingBlock: 12,
    fontFamily: 'var(--font-mono)',
    fontSize: 14,
    lineHeight: '20px',
  },
});

export function galleryDisclosures<M>(h: Html.H<M>) {
  const repo = (name: string) => h.div.class(stylex.props(layout.repo).className).children(name);
  return {
    accordion: () =>
      h.div.class(stylex.props(layout.accordion).className).children(
        accordions.map((group) =>
          accordion(h, {
            ...group,
            view: (a) =>
              a.root().children(
                group.items.map(([value, title, body]) =>
                  a.item({
                    value,
                    disabled: value === 'y',
                    view: (i) =>
                      h.div
                        .class(stylex.props(layout.flow).className)
                        .children(i.trigger().children(title), i.content().children(body)),
                  }),
                ),
              ),
          }),
        ),
        accordion(h, {
          key: 'files',
          type: 'multiple',
          headingLevel: 2,
          view: (a) =>
            a.root().children(
              files.map(([value, title, meta, body]) =>
                a.item({
                  value,
                  view: (i) =>
                    h.div
                      .class(stylex.props(layout.flow).className)
                      .children(i.trigger({ meta }).children(title), i.content().children(body)),
                }),
              ),
            ),
        }),
      ),
    collapsible: () =>
      h.div.class(stylex.props(layout.wrap).className).children(
        sections.map((section) =>
          collapsible(h, {
            key: section.key,
            defaultOpen: section.key === 'open',
            disabled: section.key === 'disabled',
            view: (c) =>
              c
                .root()
                .class(stylex.props(layout.section).className)
                .children(
                  h.div.class(stylex.props(layout.heading).className).children(
                    h.h4.class(stylex.props(layout.title).className).children(section.title),
                    c
                      .trigger()
                      .attr('aria-label', section.toggle)
                      .class(
                        stylex.props(
                          button.base,
                          button.ghost,
                          button.sm,
                          layout.square,
                          c.disabled && button.disabled,
                        ).className,
                      )
                      .children(
                        icon(h, { icon: ChevronsUpDown, size: 16 }),
                        h.span
                          .class(stylex.props(layout.srOnly).className)
                          .children(section.toggle),
                      ),
                  ),
                  'visible' in section && repo(section.visible),
                  c
                    .content()
                    .class(stylex.props(layout.list).className)
                    .children(section.items.map(repo)),
                ),
          }),
        ),
      ),
  };
}
