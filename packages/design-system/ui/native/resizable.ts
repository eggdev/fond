import { Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { resizable } from '@repo/design-system/ui/native/styles/resizable';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import type {
  ResizableGroupParts,
  ResizablePanelGroupOptions,
} from '@repo/design-system/ui/resizable-options';
import * as ResizableScene from '@repo/design-system/ui/resizable-scene';
import * as ResizableState from '@repo/design-system/ui/resizable-state';
import { GripVertical } from 'lucide';

/** A drag distance as a share of the group's extent, in percent. */
const shareOf = (extent: number, distance: number) => (extent > 0 ? (distance / extent) * 100 : 0);

type Box<M, R = never> = Native.ViewElement<M, R, Native.ViewEvents, 'view'>;
type Parts<M, R = never> = ResizableGroupParts<M, Box<M, R>>;

/** The splitter key a screen reader's adjust action stands for. */
function actionKey(action: string, vertical: boolean) {
  if (action === 'increment') {
    return vertical ? 'ArrowDown' : 'ArrowRight';
  }
  if (action === 'decrement') {
    return vertical ? 'ArrowUp' : 'ArrowLeft';
  }
  return action === 'activate' ? 'Enter' : null;
}

const Control = Native.component({
  ...ResizableState.resizableSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...ResizableState.resizableState,
  parts: (p, model) => {
    const vertical = p.props.direction === 'vertical';
    return {
      model,
      props: p.props,
      group: p.part('view', (b) =>
        b.on('layout', ({ layout }) =>
          ResizableState.ResizableMessage.Measured({
            extent: vertical ? layout.height : layout.width,
          }),
        ),
      ),
      /** A drag through Pan events: the distance moved, as a share of the group. */
      handle: p.part('view', (b, id: string, disabled: boolean) => {
        const accessible = b.on('accessibilityAction', ({ actionName }) => {
          const key = actionKey(actionName, vertical);
          return key === null
            ? undefined
            : ResizableState.ResizableMessage.Key({ handle: id, key, shift: false });
        });
        if (disabled) {
          return accessible;
        }
        return Pan(
          { view: accessible },
          {
            props: { threshold: 0, capture: true },
            onStart: () => ResizableState.ResizableMessage.DragStart({ handle: id }),
            onMove: (g) =>
              ResizableState.ResizableMessage.Drag({
                handle: id,
                delta: shareOf(model.extent, vertical ? g.dy : g.dx),
              }),
            onEnd: () => ResizableState.ResizableMessage.DragEnd({ handle: id }),
            onCancel: () => ResizableState.ResizableMessage.DragEnd({ handle: id }),
          },
        );
      }),
    };
  },
});

/**
 * `<ResizablePanelGroup>`: panels and the handles between them in a row or column. A handle moves
 * with a drag, and a screen reader's adjust actions step it; activating it collapses or expands a
 * collapsible panel before it.
 */
export function resizablePanelGroup<M, R = never>(
  h: ThemedH<M>,
  options: ResizablePanelGroupOptions<M, Parts<M, R>, ReadonlyArray<Native.NoTextInput<M, R>>>,
) {
  const styles = resizable(h.reads.theme);
  // One pass over the view records the panels and handles, which the group's state needs first.
  const record = ResizableScene.resizableRecorder<M>();
  options.view({
    panel: (panel) => {
      record.panel(panel);
      return h.view.prop('accessible', false);
    },
    handle: (handle) => {
      record.handle(handle);
      return h.view.prop('accessible', false);
    },
  });
  const vertical = options.direction === 'vertical';
  // The handle's touch area reaches two spacing units past its line on each side.
  const reach = NativeTokens.nativeMetrics.spacing * 2;
  return Control(h, {
    ...ResizableScene.resizableBindings(options, record),
    view: ({ model, props, group, handle }) => {
      const dragging = model.drag !== null;
      let panels = 0;
      let handles = 0;
      const parts: Parts<M> = {
        panel: (o = {}) => {
          const id = o.id ?? `panel-${panels++}`;
          return h.view
            .prop('nativeID', o.id)
            .prop('pointerEvents', dragging ? 'none' : 'auto')
            .style({ ...styles.panel.view, flexGrow: ResizableScene.panelGrow(props, model, id) });
        },
        handle: (o = {}) => {
          const index = handles++;
          const id = o.id ?? `handle-${index}`;
          const aria = ResizableScene.handleAria(props, model, index);
          const disabled = o.disabled ?? false;
          const panel = props.panels[index];
          const line = vertical
            ? {
                ...styles.handle.view,
                ...styles.handleVertical.view,
                position: 'absolute' as const,
              }
            : { ...styles.handle.view, position: 'absolute' as const, top: 0, bottom: 0 };
          return handle(h.view, id, disabled)
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', o.label ?? 'Resize')
            .prop('accessibilityState', { disabled })
            .prop(
              'accessibilityValue',
              aria ? { min: aria.min, max: aria.max, now: aria.now } : undefined,
            )
            .prop(
              'accessibilityActions',
              disabled
                ? []
                : [
                    { name: 'increment' },
                    { name: 'decrement' },
                    ...(panel?.collapsible ? [{ name: 'activate' }] : []),
                  ],
            )
            .style({
              zIndex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              ...(vertical
                ? {
                    height: 2 * reach + NativeTokens.nativeMetrics.hairline,
                    marginVertical: -reach,
                  }
                : {
                    width: 2 * reach + NativeTokens.nativeMetrics.hairline,
                    marginHorizontal: -reach,
                  }),
            })
            .children(
              h.view.prop('pointerEvents', 'none').style(line),
              o.withHandle &&
                h.view
                  .prop('pointerEvents', 'none')
                  .style({
                    ...styles.grip.view,
                    borderRadius: NativeTokens.nativeMetrics.radiusControl / 2,
                    ...(vertical && { transform: [{ rotate: '90deg' }] }),
                  })
                  .children(
                    icon(h, { icon: GripVertical, size: 10, color: h.reads.theme.fgMuted }),
                  ),
            );
        },
      };
      return group(h.view)
        .prop('nativeID', options.id)
        .style({ ...styles.group.view, ...(vertical && styles.groupVertical.view) })
        .children(...options.view(parts));
    },
  });
}
