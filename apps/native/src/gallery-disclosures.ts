import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { accordion } from '@repo/design-system/ui/native/accordion';
import { collapsible } from '@repo/design-system/ui/native/collapsible';
import { icon } from '@repo/design-system/ui/native/icon';
import { button } from '@repo/design-system/ui/native/styles/button';
import { disclosure } from '@repo/design-system/ui/native/styles/disclosure';
import { text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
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

export function galleryDisclosures<M>(h: ThemedH<M>) {
  const t = h.reads.theme;
  const styles = disclosure(t);
  const buttons = button(t);
  const repo = (name: string) =>
    h.view
      .style({
        borderWidth: 1,
        borderColor: t.line,
        borderRadius: NativeTokens.nativeMetrics.radiusControl,
        paddingHorizontal: 16,
        paddingVertical: 12,
      })
      .children(
        h.text
          .style({
            color: t.fg,
            fontFamily: NativeTokens.nativeMetrics.monoFamily,
            fontSize: 14,
            lineHeight: 20,
          })
          .children(name),
      );
  return {
    accordion: () =>
      h.view.style({ width: '100%', maxWidth: 480, gap: 40 }).children(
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
                      h.view.children(
                        i
                          .trigger()
                          .prop('accessibilityLabel', title)
                          .children(h.text.style(styles.trigger.text).children(title)),
                        i.content().children(h.text.style(styles.body.text).children(body)),
                      ),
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
                    h.view.children(
                      i
                        .trigger({ meta })
                        .prop('accessibilityLabel', title)
                        .children(text(h).children(title)),
                      i.content().children(text(h).children(body)),
                    ),
                }),
              ),
            ),
        }),
      ),
    collapsible: () =>
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 48 })
        .children(
          sections.map((section) =>
            collapsible(h, {
              key: section.key,
              defaultOpen: section.key === 'open',
              disabled: section.key === 'disabled',
              view: (c) =>
                c
                  .root()
                  .style({ width: 350, maxWidth: '100%', gap: 8 })
                  .children(
                    h.view
                      .style({
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 16,
                        paddingHorizontal: 16,
                      })
                      .children(
                        h.text
                          .prop('accessibilityRole', 'header')
                          .style({
                            color: t.fg,
                            fontSize: 14,
                            lineHeight: 20,
                            fontWeight: '600',
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          })
                          .children(section.title),
                        c
                          .trigger()
                          .prop('accessibilityLabel', section.toggle)
                          .style({
                            ...buttons.base.view,
                            ...buttons.ghost.view,
                            ...buttons.sm.view,
                            ...(c.disabled && buttons.disabled.view),
                            width: 36,
                            paddingHorizontal: 0,
                          })
                          .children(icon(h, { icon: ChevronsUpDown, size: 16 })),
                      ),
                    'visible' in section && repo(section.visible),
                    c.content().style({ gap: 8 }).children(section.items.map(repo)),
                  ),
            }),
          ),
        ),
  };
}
