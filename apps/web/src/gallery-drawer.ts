import * as GalleryDrawer from '@repo/application/ui/gallery-drawer';
import type { DrawerSnapPoint } from '@repo/design-system/ui/disclosure-options';
import { button } from '@repo/design-system/ui/web/button';
import * as WebDrawer from '@repo/design-system/ui/web/drawer';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  handle: { marginTop: 12, marginBottom: 8 },
  row: {
    display: 'flex',
    minHeight: 600,
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    gap: 16,
    backgroundColor: 'var(--background)',
    padding: 24,
  },
  flow: { display: 'contents' },
  panel: { marginTop: 0, height: '100%', maxHeight: '97%' },
  snapActions: { display: 'flex', gap: 8, paddingInline: 24 },
  list: { flex: 1, overflowY: 'auto', paddingInline: 24, fontSize: 14, lineHeight: '20px' },
  item: {
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--line)',
    paddingBlock: 12,
  },
  snapList: { paddingTop: 16 },
  goal: { padding: 16, paddingBottom: 0, textAlign: 'center' },
  number: { fontSize: 72, fontWeight: '700', letterSpacing: '-0.05em', lineHeight: 1 },
  unit: { fontSize: 11.2, textTransform: 'uppercase', color: 'var(--fg-muted)' },
  centered: { width: '100%', maxWidth: 384, marginInline: 'auto' },
});
const rows = globalThis.Array.from({ length: 12 }, (_, i) => `Activity ${i + 1}`);

function renderDrawer<M>(
  h: Html.H<M>,
  snap: DrawerSnapPoint | null,
  onSnapPointChange: (value: DrawerSnapPoint | null) => M | undefined,
) {
  const buttonControl = (label: string, small = false, onPress?: M, primary = false) =>
    button(h, {
      label,
      variant: primary ? 'primary' : 'outline',
      size: small ? 'sm' : 'default',
      onPress,
    });
  const rowsView = (padded = false) =>
    h.div
      .class(stylex.props(styles.list, padded && styles.snapList).className)
      .children(rows.map((row) => h.div.class(stylex.props(styles.item).className).children(row)));
  const flow = (children: View.Input<M>[]) =>
    h.span.style({ display: 'contents' }).children(...children);

  return {
    drawer: () =>
      h.div
        .attr('data-vaul-drawer-wrapper', '')
        .class(stylex.props(styles.row).className)
        .children(
          WebDrawer.drawer(h, {
            key: 'goal',
            view: (d) =>
              flow([
                d.trigger(buttonControl('Open Drawer')),
                d
                  .content()
                  ?.children(
                    h.div
                      .class(stylex.props(styles.centered).className)
                      .children(
                        WebDrawer.drawerHeader(h).children(
                          d.title().children('Move Goal'),
                          d.description().children('Set your daily activity goal.'),
                        ),
                        h.div
                          .class(stylex.props(styles.goal).className)
                          .children(
                            h.div.class(stylex.props(styles.number).className).children('350'),
                            h.div
                              .class(stylex.props(styles.unit).className)
                              .children('Calories/day'),
                          ),
                        WebDrawer.drawerFooter(h).children(
                          buttonControl('Submit', false, undefined, true),
                          d.close(buttonControl('Cancel')),
                        ),
                      ),
                  ),
              ]),
          }),
          WebDrawer.drawer(h, {
            key: 'right',
            direction: 'right',
            view: (d) =>
              flow([
                d.trigger(buttonControl('Open right')),
                d
                  .content({
                    className:
                      'inset-y-0 right-0 left-auto bottom-auto mt-0 h-full w-80 rounded-none rounded-l-[1.25rem] border-l border-t-0',
                  })
                  ?.children(
                    WebDrawer.drawerHeader(h).children(
                      d.title().children('Activity'),
                      d.description().children('Everything from this week.'),
                    ),
                    rowsView(),
                    WebDrawer.drawerFooter(h).children(d.close(buttonControl('Close'))),
                  ),
              ]),
          }),
          WebDrawer.drawer(h, {
            key: 'snap',
            handleOnly: true,
            snapPoints: ['200px', 0.6, 1],
            activeSnapPoint: snap,
            onSnapPointChange,
            view: (d) =>
              flow([
                d.trigger(buttonControl('Open snap points')),
                d
                  .content({ className: stylex.props(styles.panel).className })
                  ?.children(
                    d.handle({ className: stylex.props(styles.handle).className }),
                    WebDrawer.drawerHeader(h).children(
                      d.title().children('Snap points'),
                      d.description().children(`Snap: ${String(snap)}`),
                    ),
                    h.div
                      .class(stylex.props(styles.snapActions).className)
                      .children(
                        buttonControl('Half', true, onSnapPointChange?.(0.6)),
                        buttonControl('Full', true, onSnapPointChange?.(1)),
                        d.close(buttonControl('Close', true)),
                      ),
                    rowsView(true),
                  ),
              ]),
          }),
          WebDrawer.drawer(h, {
            key: 'parent',
            view: (d) =>
              flow([
                d.trigger(buttonControl('Open parent')),
                d.content()?.children(
                  h.div.class(stylex.props(styles.centered).className).children(
                    WebDrawer.drawerHeader(h).children(
                      d.title().children('Parent drawer'),
                      d.description().children('Open the nested drawer from here.'),
                    ),
                    WebDrawer.drawerFooter(h).children(
                      d.nested({
                        key: 'nested',
                        view: (n) =>
                          flow([
                            n.trigger(buttonControl('Open nested', false, undefined, true)),
                            n
                              .content({ className: 'mt-24 h-[40%]' })
                              ?.children(
                                h.div
                                  .class(stylex.props(styles.centered).className)
                                  .children(
                                    WebDrawer.drawerHeader(h).children(
                                      n.title().children('Nested drawer'),
                                      n.description().children('Drag it away or close it.'),
                                    ),
                                    WebDrawer.drawerFooter(h).children(
                                      n.close(buttonControl('Done')),
                                    ),
                                  ),
                              ),
                          ]),
                      }),
                      d.close(buttonControl('Close parent')),
                    ),
                  ),
                ),
              ]),
          }),
          WebDrawer.drawer(h, {
            key: 'handle-only',
            handleOnly: true,
            view: (d) =>
              flow([
                d.trigger(buttonControl('Open handle only')),
                d
                  .content()
                  ?.children(
                    d.handle({ className: stylex.props(styles.handle).className }),
                    h.div
                      .class(stylex.props(styles.centered).className)
                      .children(
                        WebDrawer.drawerHeader(h).children(
                          d.title().children('Handle only'),
                          d.description().children('Only the handle drags this drawer.'),
                        ),
                        WebDrawer.drawerFooter(h).children(d.close(buttonControl('Close'))),
                      ),
                  ),
              ]),
          }),
        ),
  };
}

const Demo = Html.component(GalleryDrawer.galleryDrawerSpec).make({
  init: (): { snap: DrawerSnapPoint | null } => ({ snap: '200px' }),
  update: { Snapped: ($, { snap }) => $.evolve({ snap }) },
  view: (h, model) =>
    renderDrawer(h, model.snap, (snap) =>
      GalleryDrawer.galleryDrawerMessage.Snapped({ snap }),
    ).drawer(),
});
export function galleryDrawer<M>(h: Html.H<M>) {
  return { drawer: () => Demo(h, {}) };
}
