import * as Native from '@effect/ui-native/Native';
import * as GalleryDrawer from '@repo/application/ui/gallery-drawer';
import type { DrawerSnapPoint } from '@repo/design-system/ui/disclosure-options';
import { button as uiButton } from '@repo/design-system/ui/native/button';
import * as NativeDrawer from '@repo/design-system/ui/native/drawer';
import { button } from '@repo/design-system/ui/native/styles/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const rows = globalThis.Array.from({ length: 12 }, (_, i) => `Activity ${i + 1}`);

function renderDrawer<M>(
  h: ThemedH<M>,
  snap: DrawerSnapPoint | null,
  onSnapPointChange: (value: DrawerSnapPoint | null) => M | undefined,
) {
  const buttonControl = (label: string, small = false, onPress?: M, primary = false) =>
    uiButton(h, {
      label,
      variant: primary ? 'primary' : 'outline',
      size: small ? 'sm' : 'default',
      onPress,
    });
  const surface = button(h.reads.theme);
  const drawerButton = (label: string, small = false, primary = false) => {
    const size = small ? surface.sm : surface.regular;
    const look = primary ? surface.primary : surface.outline;
    return h.view
      .prop('accessibilityLabel', label)
      .style({ ...surface.base.view, ...look.view, ...size.view })
      .children(h.text.style({ ...surface.base.text, ...look.text, ...size.text }).children(label));
  };
  const flow = (children: Native.NoTextInput<M>[]) => h.view.children(...children);
  const centered = { width: '100%' as const, maxWidth: 384, alignSelf: 'center' as const };
  const rowsView = () =>
    h.scroll
      .prop('nestedScrollEnabled', true)
      .style({
        flex: 1,
        paddingHorizontal: 24,
      })
      .children(
        rows.map((row) =>
          h.text
            .style({
              borderBottomWidth: 1,
              borderBottomColor: h.reads.theme.line,
              paddingVertical: 12,
            })
            .children(row),
        ),
      );

  return {
    drawer: () =>
      h.view
        .style({
          minHeight: 600,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignContent: 'flex-start',
          gap: 16,
          padding: 24,
          backgroundColor: h.reads.theme.bg,
        })
        .children(
          NativeDrawer.drawer(h, {
            key: 'goal',
            view: (d) =>
              flow([
                d.trigger(drawerButton('Open Drawer')),
                d.content()?.children(
                  h.view.style(centered).children(
                    NativeDrawer.drawerHeader(h).children(
                      d.title().children('Move Goal'),
                      d.description().children('Set your daily activity goal.'),
                    ),
                    h.view.style({ padding: 16, paddingBottom: 0, alignItems: 'center' }).children(
                      h.text
                        .style({
                          fontSize: 72,
                          fontWeight: '700',
                          letterSpacing: -2,
                          lineHeight: 52,
                          color: h.reads.theme.fg,
                        })
                        .children('350'),
                      h.text
                        .style({
                          fontSize: 11.2,
                          textTransform: 'uppercase',
                          color: h.reads.theme.fgMuted,
                        })
                        .children('Calories/day'),
                    ),
                    NativeDrawer.drawerFooter(h).children(
                      buttonControl('Submit', false, undefined, true),
                      d.close(drawerButton('Cancel')),
                    ),
                  ),
                ),
              ]),
          }),
          NativeDrawer.drawer(h, {
            key: 'right',
            handleOnly: true,
            direction: 'right',
            view: (d) =>
              flow([
                d.trigger(drawerButton('Open right')),
                d
                  .content()
                  ?.children(
                    d.handle({ preventCycle: true }),
                    NativeDrawer.drawerHeader(h).children(
                      d.title().children('Activity'),
                      d.description().children('Everything from this week.'),
                    ),
                    rowsView(),
                    NativeDrawer.drawerFooter(h).children(d.close(drawerButton('Close'))),
                  ),
              ]),
          }),
          NativeDrawer.drawer(h, {
            key: 'snap',
            handleOnly: true,
            snapPoints: ['200px', 0.6, 1],
            activeSnapPoint: snap,
            onSnapPointChange,
            view: (d) =>
              flow([
                d.trigger(drawerButton('Open snap points')),
                d
                  .content()
                  ?.children(
                    d.handle(),
                    NativeDrawer.drawerHeader(h).children(
                      d.title().children('Snap points'),
                      d.description().children(`Snap: ${String(snap)}`),
                    ),
                    h.view
                      .style({ flexDirection: 'row', gap: 8, paddingHorizontal: 24 })
                      .children(
                        buttonControl('Half', true, onSnapPointChange?.(0.6)),
                        buttonControl('Full', true, onSnapPointChange?.(1)),
                        d.close(drawerButton('Close', true)),
                      ),
                    rowsView(),
                  ),
              ]),
          }),
          NativeDrawer.drawer(h, {
            key: 'parent',
            view: (d) =>
              flow([
                d.trigger(drawerButton('Open parent')),
                d.content()?.children(
                  h.view.style(centered).children(
                    NativeDrawer.drawerHeader(h).children(
                      d.title().children('Parent drawer'),
                      d.description().children('Open the nested drawer from here.'),
                    ),
                    NativeDrawer.drawerFooter(h).children(
                      d.nested({
                        key: 'nested',
                        view: (n) =>
                          flow([
                            n.trigger(drawerButton('Open nested', false, true)),
                            n
                              .content()
                              ?.children(
                                h.view
                                  .style({ ...centered, marginTop: 96, height: '40%' })
                                  .children(
                                    NativeDrawer.drawerHeader(h).children(
                                      n.title().children('Nested drawer'),
                                      n.description().children('Drag it away or close it.'),
                                    ),
                                    NativeDrawer.drawerFooter(h).children(
                                      n.close(drawerButton('Done')),
                                    ),
                                  ),
                              ),
                          ]),
                      }),
                      d.close(drawerButton('Close parent')),
                    ),
                  ),
                ),
              ]),
          }),
          NativeDrawer.drawer(h, {
            key: 'handle-only',
            handleOnly: true,
            view: (d) =>
              flow([
                d.trigger(drawerButton('Open handle only')),
                d
                  .content()
                  ?.children(
                    d.handle(),
                    h.view
                      .style(centered)
                      .children(
                        NativeDrawer.drawerHeader(h).children(
                          d.title().children('Handle only'),
                          d.description().children('Only the handle drags this drawer.'),
                        ),
                        NativeDrawer.drawerFooter(h).children(d.close(drawerButton('Close'))),
                      ),
                  ),
              ]),
          }),
        ),
  };
}

const Demo = Native.component({
  ...GalleryDrawer.galleryDrawerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: (): { snap: DrawerSnapPoint | null } => ({ snap: '200px' }),
  update: { Snapped: ($, { snap }) => $.evolve({ snap }) },
  view: (h, model) =>
    renderDrawer(h, model.snap, (snap) =>
      GalleryDrawer.galleryDrawerMessage.Snapped({ snap }),
    ).drawer(),
});
export function galleryDrawer<M>(h: ThemedH<M>) {
  return { drawer: () => Demo(h, {}) };
}
