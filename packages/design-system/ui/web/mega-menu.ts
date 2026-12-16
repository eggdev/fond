import type { MegaMenuOptions } from '@repo/design-system/ui/mega-menu-options';
import * as MegaMenuState from '@repo/design-system/ui/mega-menu-state';
import { closeMegaMenuOutside } from '@repo/design-system/ui/web/internal/mega-menu-dismiss';
import * as MegaMenuMotion from '@repo/design-system/ui/web/internal/mega-menu-motion';
import { megaMenuStyle } from '@repo/design-system/ui/web/internal/mega-menu.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StaticStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const Control = Html.component(MegaMenuState.megaMenuSpec).make({
  ...MegaMenuState.megaMenuState,
  parts: (p, model) => ({
    ...model,
    items: p.props.items,
    root: p.part('div', (b) =>
      b
        .on('pointerleave', MegaMenuState.megaMenuMessage.Close())
        .on('keydown', ({ key }) =>
          key === 'Escape' ? MegaMenuState.megaMenuMessage.Close() : undefined,
        )
        .onMount(closeMegaMenuOutside({})),
    ),
    trigger: p.part('button', (b, id: string) =>
      b
        .on('pointerenter', MegaMenuState.megaMenuMessage.Open({ id }))
        .on('click', MegaMenuState.megaMenuMessage.Open({ id })),
    ),
    entry: p.part('button', (b) => b.on('click', MegaMenuState.megaMenuMessage.Close())),
    indicator: p.part('div', (b, active: string) =>
      b.onMount(MegaMenuMotion.megaMenuIndicator({ active })),
    ),
    chevron: p.part('span', (b, open: boolean) =>
      b.onMount(MegaMenuMotion.megaMenuChevron({ open })),
    ),
    panel: p.part('div', (b, closing: boolean) =>
      b.onMount(MegaMenuMotion.megaMenuPanel({ closing })),
    ),
    layer: p.part('div', (b, id: string, present: boolean, direction: number, entered: number) =>
      b.onMount(MegaMenuMotion.megaMenuLayer({ id, present, direction, entered })),
    ),
    column: p.part('div', (b, index: number, rise: number) =>
      b.onMount(MegaMenuMotion.megaMenuColumn({ index, rise })),
    ),
  }),
});

const view = <M>(h: Html.H<M>, options: MegaMenuOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: MegaMenuState.megaMenuProps(options.items),
    view: (parts) => {
      const { items, active, layers, shown, direction } = parts;
      const open = active !== null;

      const chevron = (isOpen: boolean) =>
        parts.chevron(h.span.class(cls(megaMenuStyle.chevron)), isOpen).children(
          h.svg
            .attrs({
              width: '10',
              height: '6',
              viewBox: '0 0 10 6',
              fill: 'none',
              'aria-hidden': 'true',
            })
            .children(
              h.path.attrs({
                d: 'M1 1l4 4 4-4',
                stroke: 'currentColor',
                'stroke-width': '1.5',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
              }),
            ),
        );

      const trigger = (item: (typeof items)[number]) => {
        const isOpen = active === item.id;
        return parts
          .trigger(
            h.button
              .key(item.id)
              .attr('type', 'button')
              .attr('aria-expanded', isOpen ? 'true' : 'false')
              .attr('aria-controls', isOpen ? `mega-menu-${item.id}` : undefined)
              .attr('data-mega-trigger', item.id)
              .class(cls(megaMenuStyle.trigger, isOpen && megaMenuStyle.active)),
            item.id,
          )
          .children(h.span.class(cls(megaMenuStyle.label)).children(item.label, chevron(isOpen)));
      };

      const layer = (id: string, entered: number) => {
        const item = items.find((candidate) => candidate.id === id);
        if (item === undefined) {
          return null;
        }
        const present = shown === id;
        // The first paint of the layer is where it enters from.
        const hidden = `opacity:0;transform:translateX(${entered * MegaMenuMotion.contentOffsetX}px)`;
        return parts
          .layer(
            h.div
              .key(id)
              .attr('style', hidden)
              .class(cls(megaMenuStyle.layer, !present && megaMenuStyle.layerOut)),
            id,
            present,
            direction,
            entered,
          )
          .children(
            ...item.columns.map((column, index) => {
              const rise = entered === 0 ? MegaMenuMotion.columnOffsetY : 0;
              return parts
                .column(
                  h.div
                    .key(column.title)
                    .attr('style', `opacity:0;transform:translateY(${rise}px)`)
                    .class(cls(megaMenuStyle.column)),
                  index,
                  rise,
                )
                .children(
                  h.div.class(cls(megaMenuStyle.title)).children(column.title),
                  ...column.items.map((entry) =>
                    parts
                      .entry(
                        h.button.key(entry).attr('type', 'button').class(cls(megaMenuStyle.link)),
                      )
                      .children(entry),
                  ),
                );
            }),
          );
      };

      const panel =
        shown === null
          ? null
          : parts
              .panel(
                h.div
                  .key('panel')
                  .attr('role', 'group')
                  .attr('aria-label', items.find((item) => item.id === shown)?.label)
                  .attr('id', `mega-menu-${shown}`)
                  .attr(
                    'style',
                    `opacity:0;transform:translateY(${MegaMenuMotion.panelHidden.y}px)`,
                  )
                  .class(cls(megaMenuStyle.panel)),
                !open,
              )
              .children(
                ...layers.flatMap((entry) => {
                  const built = layer(entry.id, entry.direction);
                  return built === null ? [] : [built];
                }),
              );

      return h.div.class(cls(megaMenuStyle.frame)).children(
        parts.root(h.div.class(cls(megaMenuStyle.root))).children(
          h.nav
            .attr('aria-label', options.label ?? 'Main menu')
            .class(cls(megaMenuStyle.bar))
            .children(
              active === null
                ? ''
                : parts.indicator(
                    h.div
                      .key('indicator')
                      .attr('aria-hidden', 'true')
                      .class(cls(megaMenuStyle.indicator)),
                    active,
                  ),
              ...items.map(trigger),
            ),
          panel ?? '',
        ),
      );
    },
  });

/**
 * A bar of triggers. Hovering one (or pressing it) opens its panel of columns;
 * the pill under the trigger slides to the next one, and the content slides in
 * from the side the new trigger is on. Escape or leaving the menu closes it.
 */
export function megaMenu<M>(h: Html.H<M>, options: MegaMenuOptions) {
  return view(h, options);
}
