import type { PopoverPlacement } from '@repo/design-system/ui/popover-options';
import { button } from '@repo/design-system/ui/web/button';
import { hoverCard as uiHoverCard } from '@repo/design-system/ui/web/hover-card';
import { input } from '@repo/design-system/ui/web/input';
import { popover as uiPopover } from '@repo/design-system/ui/web/popover';
import * as WebTooltip from '@repo/design-system/ui/web/tooltip';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const view = stylex.create({
  contents: { display: 'contents' },
  page: { display: 'flex', flexDirection: 'column', gap: 96 },
  row: { display: 'flex', marginLeft: 320, gap: 16 },
  outside: { width: 'fit-content' },
  grid: { display: 'grid', gap: 16 },
  stack: { display: 'grid', gap: 8 },
  heading: { fontWeight: 500, lineHeight: 1 },
  small: { fontSize: 14, lineHeight: '20px' },
  muted: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  line: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    alignItems: 'center',
    gap: 16,
  },
  field: {
    gridColumn: 'span 2 / span 2',
    height: 32,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    backgroundColor: 'var(--press)',
    paddingInline: 12,
    fontSize: 14,
  },
  cards: { marginLeft: 256, display: 'flex', flexDirection: 'column', gap: 128, paddingTop: 128 },
  links: { display: 'flex', gap: 64 },
  link: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 500,
    textDecorationLine: 'underline',
    textUnderlineOffset: 4,
  },
  profile: { display: 'grid', gap: 4 },
  name: { fontSize: 14, lineHeight: '20px', fontWeight: 600 },
  joined: { fontSize: 12, lineHeight: '16px', color: 'var(--fg-muted)' },
  tips: { display: 'flex', flexDirection: 'column', gap: 96, paddingLeft: 128, paddingTop: 96 },
  tipRow: { display: 'flex', marginLeft: 160, gap: 40 },
  tipOpen: { borderColor: 'var(--accent)' },
});

const { props } = stylex;

type Block<M> = ReturnType<Html.H<M>['div']['attr']> | ReturnType<Html.H<M>['p']['attr']>;
type Cards = PopoverPlacement & { readonly openDelay?: number; readonly closeDelay?: number };

function simple<M>(
  h: Html.H<M>,
  key: string,
  label: string,
  text: string,
  position: PopoverPlacement,
  arrow = false,
) {
  return uiPopover(h, {
    key,
    ...position,
    view: (p) =>
      h.div
        .class(props(view.contents).className)
        .children(
          p.trigger(button(h, { variant: 'outline' })).children(label),
          p
            .content({ width: 224, arrow })
            ?.children(h.p.class(props(view.small).className).children(text)),
        ),
  });
}

function popover<M>(h: Html.H<M>) {
  const dimension = (id: string, label: string, value: string) =>
    h.div
      .class(props(view.line).className)
      .children(
        h.label.attr('for', id).class(props(view.small).className).children(label),
        input(h, { size: 'sm' }).attrs({ id, value }).class(props(view.field).className),
      );
  return h.div.class(props(view.page).className).children(
    h.div.class(props(view.row).className).children(
      uiPopover(h, {
        key: 'dimensions',
        view: (p) =>
          h.div
            .class(props(view.contents).className)
            .children(
              p.trigger(button(h, { variant: 'outline' })).children('Open popover'),
              p
                .content()
                ?.children(
                  h.div
                    .class(props(view.grid).className)
                    .children(
                      h.div
                        .class(props(view.stack).className)
                        .children(
                          h.h4.class(props(view.heading).className).children('Dimensions'),
                          h.p
                            .class(props(view.muted).className)
                            .children('Set the dimensions for the layer.'),
                        ),
                      h.div
                        .class(props(view.stack).className)
                        .children(
                          dimension('width', 'Width', '100%'),
                          dimension('height', 'Height', '25px'),
                        ),
                    ),
                ),
            ),
      }),
      simple(h, 'right-end', 'Right end', 'Placed to the right, aligned to the end.', {
        side: 'right',
        align: 'end',
      }),
      simple(h, 'left', 'Left', 'Placed to the left, centered.', { side: 'left' }),
      simple(h, 'top-flips', 'Top flips', 'Wants the top, flips to the bottom.', { side: 'top' }),
    ),
    h.div.class(props(view.row).className).children(
      simple(h, 'top-start', 'Top start', 'Placed on the top, aligned to the start.', {
        side: 'top',
        align: 'start',
      }),
      simple(h, 'bottom-end', 'Bottom end', 'Aligned to the end, 12px away.', {
        align: 'end',
        sideOffset: 12,
      }),
      simple(
        h,
        'arrow',
        'With arrow',
        'Points at its trigger and keeps 8px from the screen edge.',
        { sideOffset: 8, collisionPadding: 8 },
        true,
      ),
    ),
    button(h, { variant: 'secondary' }).class(props(view.outside).className).children('Outside'),
  );
}

function hoverCard<M>(h: Html.H<M>) {
  const card = (key: string, label: string, options: Cards, width: number, body: Block<M>) =>
    uiHoverCard(h, {
      key,
      ...options,
      view: (c) =>
        h.span
          .class(props(view.contents).className)
          .children(
            c
              .trigger(h.a.attrs({ href: `#${key}` }).class(props(view.link).className))
              .children(label),
            c.content({ width })?.children(body),
          ),
    });
  return h.div
    .class(props(view.cards).className)
    .children(
      h.div
        .class(props(view.links).className)
        .children(
          card(
            'nextjs',
            '@nextjs',
            {},
            320,
            h.div
              .class(props(view.profile).className)
              .children(
                h.h4.class(props(view.name).className).children('@nextjs'),
                h.p
                  .class(props(view.small).className)
                  .children('The React Framework, created and maintained by @vercel.'),
                h.div.class(props(view.joined).className).children('Joined December 2021'),
              ),
          ),
          card(
            'right',
            'Right card',
            { side: 'right', align: 'start' },
            224,
            h.p
              .class(props(view.small).className)
              .children('Placed to the right, aligned to the start.'),
          ),
          card(
            'instant',
            'Instant card',
            { side: 'top', openDelay: 0, closeDelay: 0 },
            224,
            h.p.class(props(view.small).className).children('No delays, above the link.'),
          ),
        ),
    );
}

const sides = ['top', 'right', 'bottom', 'left'] as const;
const capitalized = (side: string) => `${side.slice(0, 1).toUpperCase()}${side.slice(1)}`;

function tooltips<M>(h: Html.H<M>) {
  /** The trigger's border shows when the tooltip is open, as Radix's `data-state` styles it. */
  const tip = (
    key: string,
    label: string,
    text: string,
    options: PopoverPlacement & { readonly slow?: boolean },
    marked = false,
  ) =>
    WebTooltip.tooltip(h, {
      key,
      ...options,
      view: (t) =>
        h.span.class(props(view.contents).className).children(
          t
            .trigger(
              button(h, {
                variant: 'outline',
                className:
                  marked && t.state !== 'closed' ? props(view.tipOpen).className : undefined,
              }),
            )
            .children(label),
          t.content({ slow: options.slow }).children(h.p.children(text)),
        ),
    });
  return WebTooltip.tooltipProvider(h, {
    view: () =>
      h.div.class(props(view.tips).className).children(
        h.div
          .class(props(view.tipRow).className)
          .children(
            sides.map((side) =>
              tip(`tip-${side}`, capitalized(side), `Add to library (${side})`, { side }),
            ),
          ),
        h.div.class(props(view.tipRow).className).children(
          tip('tip-start', 'Align start', 'Aligned to the start, 12px away', {
            side: 'bottom',
            align: 'start',
            sideOffset: 12,
          }),
          tip('tip-end', 'Align end', 'Aligned to the end', { side: 'bottom', align: 'end' }),
        ),
        h.div
          .class(props(view.tipRow).className)
          .children(
            tip(
              'tip-slow',
              'Slow exit',
              'Fades out over 500ms',
              { side: 'bottom', slow: true },
              true,
            ),
            tip('tip-state', 'State', 'Trigger border shows the state', { side: 'bottom' }, true),
          ),
      ),
  });
}

export function galleryPopovers<M>(h: Html.H<M>) {
  return {
    popover: () => popover(h),
    'hover-card': () => hoverCard(h),
    tooltip: () => tooltips(h),
  };
}
