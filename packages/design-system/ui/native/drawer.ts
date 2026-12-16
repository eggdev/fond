import { AccessibilityInfo, Modal, Pan, Pressable, SafeArea } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DrawerOptions, OverlayParts } from '@repo/design-system/ui/disclosure-options';
import * as DrawerState from '@repo/design-system/ui/drawer-state';
import { drawer as drawerStyles } from '@repo/design-system/ui/native/styles/drawer';
import { overlay } from '@repo/design-system/ui/native/styles/overlay';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import { Effect, Schema } from 'effect';
import { constUndefined } from 'effect/Function';
import { Command, Component } from 'effect/ui';
import type { View } from 'effect/ui';

type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
type Text<M> = ReturnType<ThemedH<M>['text']['attr']>;
type Parts<M, R> = OverlayParts<Box<M>, Box<M>, Text<M>, Text<M>> & {
  readonly handle: (options?: SurfacePartOptions & { readonly preventCycle?: boolean }) => Box<M>;
  readonly nested: (options: DrawerOptions<M, Parts<M, R>, View.Content<M, R>>) => View.Child<M, R>;
};
const focus = Command.make('DrawerFocus', { args: { id: Schema.String } }, ({ id }) =>
  AccessibilityInfo.focus(Native.ref(id)).pipe(Effect.as(Component.noop)),
);
const def = Native.component(DrawerState.drawerSpec);
const Control = def.make({
  init: DrawerState.drawerBehavior.init,
  update: def.update(($, m) => {
    if (m._tag === 'Shown') {
      return $.run(focus.make({ id: `${$.props.uid}-title` }));
    }
    const action = DrawerState.drawerBehavior.update($, m);
    return m._tag === 'Open' && !m.open && $.props.dismissible && 'run' in action
      ? action.run(focus.make({ id: `${$.props.uid}-trigger` }))
      : action;
  }),
  parts: (p, model) => {
    const scene = DrawerState.drawerPresentation(p.props, model);
    const id = `${p.props.uid}-title`;
    const { handleOnly } = p.props;
    return {
      ...scene,
      id,
      press: p.part('view', (b, open: boolean) => {
        const press = Pressable(
          { view: b },
          { onPress: DrawerState.DrawerMessage.Open({ open }) },
        ).prop('accessibilityRole', 'button');
        return open
          ? press
              .ref(Native.ref(`${p.props.uid}-trigger`))
              .prop('accessibilityState', { expanded: scene.open })
          : press;
      }),
      portal: p.part((b) =>
        b
          .on('requestClose', DrawerState.DrawerMessage.Open({ open: false }))
          .on('show', DrawerState.DrawerMessage.Shown()),
      ),
      viewport: p.part('view', (b) =>
        b.on('layout', ({ layout }) =>
          DrawerState.DrawerMessage.Viewport({ width: layout.width, height: layout.height }),
        ),
      ),
      panel: p.part('view', (b) =>
        b.on('layout', ({ layout }) =>
          DrawerState.DrawerMessage.Panel({
            extent: scene.vertical ? layout.height : layout.width,
          }),
        ),
      ),
      gesture: p.part('view', (b, isHandle: boolean) => {
        if (handleOnly && !isHandle) {
          return b;
        }
        return Pan(
          { view: b },
          {
            props: { axis: scene.vertical ? 'y' : 'x', threshold: 5, capture: false },
            onMove: (g) => DrawerState.DrawerMessage.Move({ delta: scene.vertical ? g.dy : g.dx }),
            onEnd: (g) =>
              DrawerState.DrawerMessage.Release({
                delta: scene.vertical ? g.dy : g.dx,
                velocity: scene.vertical ? g.vy : g.vx,
              }),
            onCancel: () => DrawerState.DrawerMessage.Cancel(),
          },
        );
      }),
      handle: p.part('view', (b, cycle: boolean) => {
        const handle = Pressable(
          { view: b },
          { onPress: cycle ? DrawerState.DrawerMessage.Cycle() : undefined },
        );
        return handle
          .prop('accessibilityRole', 'adjustable')
          .prop('accessibilityLabel', 'Drawer handle')
          .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
          .on('accessibilityAction', ({ actionName }) =>
            actionName === 'increment'
              ? DrawerState.DrawerMessage.Cycle()
              : DrawerState.DrawerMessage.Previous(),
          );
      }),
    };
  },
});
export function drawer<M, R = never>(
  h: ThemedH<M>,
  options: DrawerOptions<M, Parts<M, R>, View.Content<M, R>>,
): View.Child<M, R> {
  const styles = drawerStyles(h.reads.theme);
  const surface = overlay(h.reads.theme);
  const side = options.direction ?? 'bottom';
  return Control(h, {
    ...DrawerState.drawerBindings(options, h.id('drawer', options.key ?? '')),
    view: (p) =>
      options.view({
        open: p.open,
        trigger: (b = h.view) => p.press(b, true),
        close: (b = h.view) => p.press(b, false),
        action: () => p.press(h.view, false),
        cancel: () => p.press(h.view, false),
        title: () =>
          h.text
            .ref(Native.ref(p.id))
            .prop('nativeID', p.id)
            .prop('accessibilityRole', 'header')
            .style({ ...styles.header.text, ...surface.title.text }),
        description: () => h.text.style(surface.description.text),
        handle: (o = {}) =>
          p
            .gesture(
              p.handle(
                h.view.style({
                  alignSelf: 'center',
                  justifyContent: 'center',
                  width: styles.hitArea.view.width,
                  height: styles.hitArea.view.height,
                }),
                !o.preventCycle,
              ),
              true,
            )
            .children(h.view.style(styles.handle.view)),
        nested: (o) => drawer(h, o),
        content: () => {
          if (!p.open) {
            return;
          }
          const panel = h.view.prop('accessibilityLabelledBy', p.id).style({
            ...surface.panel.view,
            ...styles.panel.view,
            ...styles[side].view,
            ...(options.snapPoints?.length &&
              (p.vertical ? ({ height: '97%' } as const) : ({ width: '97%' } as const))),
            transform: [p.vertical ? { translateY: p.offset } : { translateX: p.offset }],
          });
          return p.gesture(p.panel(panel), false).forward((node) =>
            p
              .portal(
                Modal(h, {
                  transparent: true,
                  onRequestClose: constUndefined,
                  animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
                }),
              )
              .children(
                h.view
                  .style({ flex: 1 })
                  .prop('accessibilityViewIsModal', options.modal !== false)
                  .children(
                    options.modal !== false &&
                      p
                        .press(
                          h.view.style({
                            ...surface.backdrop.view,
                            ...styles.backdrop.view,
                            opacity: p.opacity,
                          }),
                          false,
                        )
                        .prop('accessible', false),
                    SafeArea(h)
                      .style({ flex: 1 })
                      .prop('pointerEvents', 'box-none')
                      .children(
                        p
                          .viewport(h.view.style({ flex: 1 }))
                          .prop('pointerEvents', 'box-none')
                          .children(
                            node.children(
                              !options.handleOnly &&
                                h.view.prop('accessible', false).style(styles.grip.view),
                            ),
                          ),
                      ),
                  ),
              ),
          );
        },
      }),
  });
}
export function drawerHeader<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.style(drawerStyles(h.reads.theme).header.view);
}
export function drawerFooter<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.style(drawerStyles(h.reads.theme).footer.view);
}
