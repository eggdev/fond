import type { DrawerOptions, OverlayParts } from '@repo/design-system/ui/disclosure-options';
import * as DrawerState from '@repo/design-system/ui/drawer-state';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import { drawer as drawerStyles } from '@repo/design-system/ui/styles/drawer';
import { overlay } from '@repo/design-system/ui/styles/overlay';
import { drawerInteraction } from '@repo/design-system/ui/web/internal/drawer-interaction';
import * as stylex from '@stylexjs/stylex';
import { constUndefined } from 'effect/Function';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Dialog as KitDialog } from 'effect/ui/kit';

type El<M, K extends 'div' | 'h2' | 'p' | 'button'> = ReturnType<Html.H<M>[K]['attr']>;
type Parts<M, R> = OverlayParts<El<M, 'div'>, El<M, 'button'>, El<M, 'h2'>, El<M, 'p'>> & {
  readonly handle: (o?: SurfacePartOptions & { readonly preventCycle?: boolean }) => El<M, 'div'>;
  readonly nested: (
    options: DrawerOptions<M, Parts<M, R>, View.Content<M, R>>,
  ) => View.Content<M, R>;
};
const Control = Html.component(DrawerState.drawerSpec).make({
  ...DrawerState.drawerBehavior,
  parts: (p, model) => {
    const scene = DrawerState.drawerPresentation(p.props, model);
    const host = p.part('div', (b, args: Parameters<typeof drawerInteraction>[0]) =>
      b.onMount(drawerInteraction(args)),
    );
    return p.child(KitDialog, {
      props: {
        open: scene.open,
        modal: p.props.modal,
        disablePointerDismissal: !p.props.dismissible,
        forceRenderBackdrop: true,
      },
      onEmit: {
        RequestedOpen: () => DrawerState.DrawerMessage.Open({ open: true }),
        RequestedClose: () => DrawerState.DrawerMessage.Open({ open: false }),
        Settled: constUndefined,
      },
      parts: (kit) => ({ kit, host, scene }),
    });
  },
});
function renderDrawer<M, R = never>(
  h: Html.H<M>,
  options: DrawerOptions<M, Parts<M, R>, View.Content<M, R>>,
  parent = '',
): View.Content<M, R> {
  const uid = h.id('drawer', options.key ?? '');
  const side = options.direction ?? 'bottom';
  return Control(h, {
    ...DrawerState.drawerBindings(options, uid),
    view: ({ kit, host, scene }) =>
      options.view({
        open: kit.open,
        trigger: (b = h.button) => kit.trigger(b).attr('type', 'button'),
        close: (b = h.button) => kit.close(b).attr('type', 'button'),
        title: (o = {}) =>
          kit.title(h.h2.class(stylex.props(overlay.title).className, o.className)),
        description: (o = {}) =>
          kit.description(h.p.class(stylex.props(overlay.description).className, o.className)),
        action: () => kit.close(h.button).attr('type', 'button'),
        cancel: () => kit.close(h.button).attr('type', 'button'),
        nested: (o) => renderDrawer(h, o, uid),
        handle: (o = {}) =>
          h.div
            .class(stylex.props(drawerStyles.handle).className, o.className)
            .attrs({
              'aria-hidden': 'true',
              'data-vaul-handle': '',
              'data-vaul-prevent-cycle': o.preventCycle ? '' : undefined,
            })
            .children(h.span.class(stylex.props(drawerStyles.hitArea).className)),
        content: (o = {}) => {
          const portal = kit.portal(
            host(h.div, {
              direction: side,
              handleOnly: options.handleOnly ?? false,
              touchGripOnly: options.handleOnly !== false,
              uid,
              parent,
              scale: options.shouldScaleBackground ?? true,
              background: options.setBackgroundColorOnScale ?? true,
              body: !options.noBodyStyles,
              lock: options.scrollLockTimeout ?? 100,
            }),
          );
          if (!portal) {
            return;
          }
          const state = kit.open ? 'open' : 'closed';
          const box = kit
            .popup(
              h.div.class(
                stylex.props(
                  overlay.panel,
                  drawerStyles.panel,
                  drawerStyles[side],
                  options.handleOnly === false && drawerStyles.dragPanel,
                ).className,
                o.className,
              ),
            )
            .attrs({
              'data-vaul-uid': uid,
              'data-state': state,
              'data-vaul-drawer': '',
              'data-vaul-drawer-direction': side,
              'data-vaul-snap-points': String(Boolean(options.snapPoints?.length)),
            })
            .style({
              transform: scene.vertical
                ? `translateY(${scene.offset}px)`
                : `translateX(${scene.offset}px)`,
              transitionDuration: scene.dragging ? '0s' : undefined,
              ...(options.snapPoints?.length &&
                (scene.vertical ? { height: '97%' } : { width: '97%' })),
            })
            .children(
              !options.handleOnly &&
                h.div
                  .class(stylex.props(drawerStyles.grip).className)
                  .attrs({ 'aria-hidden': 'true', 'data-vaul-grip': '' })
                  .children(h.span.class(stylex.props(drawerStyles.hitArea).className)),
            );
          return box.forward((node) =>
            portal.children(
              options.modal !== false &&
                kit.backdrop(
                  h.div
                    .class(stylex.props(overlay.backdrop, drawerStyles.backdrop).className)
                    .attr('data-vaul-overlay', '')
                    .style({ opacity: String(scene.opacity) }),
                ),
              kit.viewport(h.div.class(stylex.props(overlay.viewport).className)).children(node),
            ),
          );
        },
      }),
  });
}
export function drawer<M, R = never>(
  h: Html.H<M>,
  options: DrawerOptions<M, Parts<M, R>, View.Content<M, R>>,
) {
  return renderDrawer(h, options);
}
export function drawerHeader<M>(h: Html.H<M>, o: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(drawerStyles.header).className, o.className);
}
export function drawerFooter<M>(h: Html.H<M>, o: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(drawerStyles.footer).className, o.className);
}
