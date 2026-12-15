import { button as uiButton } from '@repo/design-system/ui/native/button';
import { hoverCard } from '@repo/design-system/ui/native/hover-card';
import { input } from '@repo/design-system/ui/native/input';
import { popover } from '@repo/design-system/ui/native/popover';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as NativeTooltip from '@repo/design-system/ui/native/tooltip';
import type { PopoverPlacement } from '@repo/design-system/ui/popover-options';

type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
type Body<M> = Box<M> | ReturnType<ThemedH<M>['text']['attr']>;
const sides = ['top', 'right', 'bottom', 'left'] as const;
const capitalized = (side: string) => `${side.slice(0, 1).toUpperCase()}${side.slice(1)}`;

export function galleryPopovers<M>(h: ThemedH<M>) {
  const { fg, fgMuted } = h.reads.theme;
  const buttons = button(h.reads.theme);
  const small = { color: fg, fontSize: 14, lineHeight: 20 } as const;
  const muted = { color: fgMuted, fontSize: 14, lineHeight: 20 } as const;
  const row = () => h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16 });
  /** A trigger drawn as the outline button, since the popup parts own its press. */
  const outline = (control: Box<M>, label: string, hint?: string) =>
    control
      .prop('accessibilityLabel', label)
      .prop('accessibilityHint', hint)
      .style({ ...buttons.base.view, ...buttons.outline.view, ...buttons.regular.view })
      .children(
        h.text
          .style({ ...buttons.base.text, ...buttons.outline.text, ...buttons.regular.text })
          .children(label),
      );
  const simple = (key: string, label: string, text: string, position: PopoverPlacement) =>
    popover(h, {
      key,
      ...position,
      view: (p) =>
        h.view.children(
          outline(p.trigger(), label),
          p.content()?.children(h.text.style(small).children(text)),
        ),
    });
  const dimension = (id: string, label: string, value: string) =>
    h.view
      .style({ flexDirection: 'row', alignItems: 'center', gap: 16 })
      .children(
        h.text.style({ ...small, flex: 1 }).children(label),
        input(h, { size: 'sm' })
          .prop('nativeID', id)
          .prop('accessibilityLabel', label)
          .value(value)
          .style({ flex: 2, width: 'auto' }),
      );
  const link = (control: Box<M>, label: string) =>
    control
      .prop('accessibilityLabel', label)
      .prop('accessibilityRole', 'link')
      .prop('accessibilityHint', 'Long press to preview')
      .children(
        h.text
          .style({ ...small, fontWeight: '500', textDecorationLine: 'underline' })
          .children(label),
      );
  const card = (
    key: string,
    label: string,
    position: PopoverPlacement & { readonly openDelay?: number; readonly closeDelay?: number },
    body: Body<M>,
  ) =>
    hoverCard(h, {
      key,
      ...position,
      view: (c) => h.view.children(link(c.trigger(), label), c.content()?.children(body)),
    });
  const tip = (
    key: string,
    label: string,
    text: string,
    position: PopoverPlacement & { readonly slow?: boolean },
  ) =>
    NativeTooltip.tooltip(h, {
      key,
      ...position,
      view: (t) =>
        h.view.children(
          outline(t.trigger(), label, 'Long press to show the tooltip'),
          t.content({ slow: position.slow })?.children(h.text.style(small).children(text)),
        ),
    });
  return {
    popover: () =>
      h.view.style({ gap: 24 }).children(
        row().children(
          popover(h, {
            key: 'dimensions',
            view: (p) =>
              h.view.children(
                outline(p.trigger(), 'Open popover'),
                p
                  .content()
                  ?.children(
                    h.view
                      .style({ gap: 16 })
                      .children(
                        h.view
                          .style({ gap: 8 })
                          .children(
                            h.text
                              .style({ color: fg, fontSize: 16, lineHeight: 16, fontWeight: '500' })
                              .children('Dimensions'),
                            h.text.style(muted).children('Set the dimensions for the layer.'),
                          ),
                        h.view
                          .style({ gap: 8 })
                          .children(
                            dimension('width', 'Width', '100%'),
                            dimension('height', 'Height', '25px'),
                          ),
                      ),
                  ),
              ),
          }),
          simple('right-end', 'Right end', 'Placed to the right, aligned to the end.', {
            side: 'right',
            align: 'end',
          }),
          simple('left', 'Left', 'Placed to the left, centered.', { side: 'left' }),
          simple('top-flips', 'Top flips', 'Wants the top, flips to the bottom.', { side: 'top' }),
        ),
        row().children(
          simple('top-start', 'Top start', 'Placed on the top, aligned to the start.', {
            side: 'top',
            align: 'start',
          }),
          simple('bottom-end', 'Bottom end', 'Aligned to the end, 12px away.', {
            align: 'end',
            sideOffset: 12,
          }),
        ),
        uiButton(h, { label: 'Outside', variant: 'secondary' }).style({ alignSelf: 'flex-start' }),
      ),
    'hover-card': () =>
      h.view.style({ gap: 32 }).children(
        row()
          .style({ gap: 32 })
          .children(
            card(
              'nextjs',
              '@nextjs',
              {},
              h.view
                .style({ gap: 4 })
                .children(
                  h.text.style({ ...small, fontWeight: '600' }).children('@nextjs'),
                  h.text
                    .style(small)
                    .children('The React Framework, created and maintained by @vercel.'),
                  h.text
                    .style({ color: fgMuted, fontSize: 12, lineHeight: 16 })
                    .children('Joined December 2021'),
                ),
            ),
            card(
              'right',
              'Right card',
              { side: 'right', align: 'start' },
              h.text.style(small).children('Placed to the right, aligned to the start.'),
            ),
            card(
              'instant',
              'Instant card',
              { side: 'top', openDelay: 0, closeDelay: 0 },
              h.text.style(small).children('No delays, above the link.'),
            ),
          ),
      ),
    tooltip: () =>
      NativeTooltip.tooltipProvider(h, {
        view: () =>
          h.view.style({ gap: 24 }).children(
            row().children(
              sides.map((side) =>
                tip(`tip-${side}`, capitalized(side), `Add to library (${side})`, { side }),
              ),
            ),
            row().children(
              tip('tip-start', 'Align start', 'Aligned to the start, 12px away', {
                side: 'bottom',
                align: 'start',
                sideOffset: 12,
              }),
              tip('tip-end', 'Align end', 'Aligned to the end', { side: 'bottom', align: 'end' }),
            ),
            row().children(
              tip('tip-slow', 'Slow exit', 'Fades out over 500ms', { side: 'bottom', slow: true }),
              tip('tip-state', 'State', 'Trigger border shows the state', { side: 'bottom' }),
            ),
          ),
      }),
  };
}
