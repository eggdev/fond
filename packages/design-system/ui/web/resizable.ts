import type {
  ResizableGroupParts,
  ResizablePanelGroupOptions,
} from '@repo/design-system/ui/resizable-options';
import * as ResizableScene from '@repo/design-system/ui/resizable-scene';
import * as ResizableState from '@repo/design-system/ui/resizable-state';
import { resizable as styles } from '@repo/design-system/ui/styles/resizable';
import { icon } from '@repo/design-system/ui/web/icon';
import { ResizablePointer } from '@repo/design-system/ui/web/internal/resizable-pointer';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { GripVertical } from 'lucide';

type Built<M, K extends 'div' | 'section' | 'aside' | 'article' | 'nav' | 'main'> = ReturnType<
  Html.H<M>[K]['attr']
>;
type Box<M> =
  | Built<M, 'div'>
  | Built<M, 'section'>
  | Built<M, 'aside'>
  | Built<M, 'article'>
  | Built<M, 'nav'>
  | Built<M, 'main'>;
type Parts<M> = ResizableGroupParts<M, Box<M>>;
type Tag = ResizablePanelGroupOptions<never, never, never>['tagName'];

const splitterKeys = new Set([
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'End',
  'Home',
  'Enter',
]);

const Control = Html.component(ResizableState.resizableSpec).make({
  ...ResizableState.resizableState,
  parts: (p, model) => ({
    model,
    props: p.props,
    /** A panel's element id: the caller's, or one of this instance's. */
    domId: (id: string) =>
      p.props.panels.find((panel) => panel.id === id)?.given === true ? id : p.id(id),
    groupId: p.id('group'),
    group: p.part((b, args: Parameters<typeof ResizablePointer>[0]) =>
      b.onMount(ResizablePointer(args)),
    ),
    /** The splitter keys on a handle. */
    handle: p.part('div', (b, id: string) =>
      b.on(
        'keydown',
        ({ key, shift }) =>
          splitterKeys.has(key)
            ? ResizableState.ResizableMessage.Key({ handle: id, key, shift })
            : undefined,
        { preventDefault: true },
      ),
    ),
  }),
});

/** The element a panel or group renders as. */
function element<M>(h: Html.H<M>, tag: Tag): Box<M> {
  if (tag === 'section') {
    return h.section;
  }
  if (tag === 'aside') {
    return h.aside;
  }
  if (tag === 'article') {
    return h.article;
  }
  if (tag === 'nav') {
    return h.nav;
  }
  return tag === 'main' ? h.main : h.div;
}

/**
 * `<ResizablePanelGroup>`: panels and the handles between them in a flex row or column. A handle
 * moves by a pointer drag within its hit area, the arrow keys, Home and End (Shift for a whole
 * step), and Enter collapses or expands a collapsible panel before it.
 *
 * ```ts
 * ResizablePanelGroup(h, {
 *   direction: 'horizontal',
 *   view: (g) => [g.panel({ defaultSize: 50 }).children('One'), g.handle(), g.panel().children('Two')],
 * })
 * ```
 */
export function resizablePanelGroup<M>(
  h: Html.H<M>,
  options: ResizablePanelGroupOptions<M, Parts<M>, ReadonlyArray<View.Content<M>>>,
) {
  // One pass over the view records the panels and handles, which the group's state needs first.
  const record = ResizableScene.resizableRecorder<M>();
  options.view({
    panel: (panel) => {
      record.panel(panel);
      return h.div.attr('data-panel', '');
    },
    handle: (handle) => {
      record.handle(handle);
      return h.div.attr('data-resize-handle', '');
    },
  });
  const vertical = options.direction === 'vertical';
  const hitAreas = JSON.stringify(
    record.handles.map((handle) => {
      const margins = record.handleOptions.get(handle.id)?.hitAreaMargins;
      return { ...handle, fine: margins?.fine ?? 5, coarse: margins?.coarse ?? 15 };
    }),
  );
  return Control(h, {
    ...ResizableScene.resizableBindings(options, record),
    view: ({ model, props, domId, groupId, group, handle: keys }) => {
      const id = options.id ?? groupId;
      const dragging = model.drag !== null;
      let panels = 0;
      let handles = 0;
      const parts: Parts<M> = {
        panel: (o = {}) => {
          const panel = o.id ?? `panel-${panels++}`;
          const grow = ResizableScene.panelGrow(props, model, panel);
          return (
            element(h, o.tagName)
              .class(stylex.props(dragging && styles.dragging).className, o.className)
              .attrs({
                id: domId(panel),
                'data-panel-group-id': id,
                'data-panel': '',
                'data-panel-collapsible': o.collapsible ? 'true' : undefined,
                'data-panel-id': domId(panel),
                'data-panel-size': grow.toFixed(1),
              })
              // The library's inline style, which a caller's class does not override.
              .style({
                flexBasis: '0',
                flexGrow: grow.toFixed(3),
                flexShrink: '1',
                overflow: 'hidden',
              })
          );
        },
        handle: (o = {}) => {
          const index = handles++;
          const handle = o.id ?? `handle-${index}`;
          const aria = ResizableScene.handleAria(props, model, index);
          const disabled = o.disabled ?? false;
          return keys(h.div, handle)
            .class(
              stylex.props(styles.handle, vertical && styles.handleVertical).className,
              o.className,
            )
            .attrs({
              id: o.id,
              role: 'separator',
              'aria-label': o.label ?? 'Resize',
              tabindex: '0',
              'aria-controls': aria ? domId(aria.controls) : undefined,
              'aria-valuemax': aria ? String(aria.max) : undefined,
              'aria-valuemin': aria ? String(aria.min) : undefined,
              'aria-valuenow': aria?.now === undefined ? undefined : String(aria.now),
              'data-panel-group-direction': options.direction,
              'data-panel-group-id': id,
              'data-resize-handle': '',
              'data-panel-resize-handle-enabled': disabled ? 'false' : 'true',
              'data-panel-resize-handle-id': handle,
              'data-resize-handle-state': model.drag?.handle === handle ? 'drag' : 'inactive',
              'data-resize-handle-active': model.drag?.handle === handle ? 'pointer' : undefined,
            })
            .children(
              o.withHandle &&
                h.div
                  .class(stylex.props(styles.grip, vertical && styles.gripVertical).className)
                  .children(icon(h, { icon: GripVertical, size: 10 })),
            );
        },
      };
      return group(element(h, options.tagName), { group: id, vertical, handles: hitAreas })
        .class(options.className)
        .attrs({
          id: options.id,
          'data-panel-group': '',
          'data-panel-group-direction': options.direction,
          'data-panel-group-id': id,
        })
        .style({
          display: 'flex',
          flexDirection: vertical ? 'column' : 'row',
          height: '100%',
          overflow: 'hidden',
          width: '100%',
        })
        .children(...options.view(parts));
    },
  });
}
