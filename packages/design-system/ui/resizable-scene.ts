import * as ResizableLayout from '@repo/design-system/ui/resizable-layout';
import type {
  ResizableHandleOptions,
  ResizablePanelGroupOptions,
  ResizablePanelOptions,
} from '@repo/design-system/ui/resizable-options';
import type {
  ResizableHandleSpec,
  ResizablePanelSpec,
  resizableSpec,
} from '@repo/design-system/ui/resizable-state';

type Props = typeof resizableSpec.props.Type;
type Model = typeof resizableSpec.model.Type;

/**
 * Records the panels and handles a group's view declares, in order, so both hosts build the same
 * props from one pass over the view and find each part's id in the next.
 */
export function resizableRecorder<M>() {
  const panels: ResizablePanelSpec[] = [];
  const handles: ResizableHandleSpec[] = [];
  const panelOptions = new Map<string, ResizablePanelOptions<M>>();
  const handleOptions = new Map<string, ResizableHandleOptions<M>>();
  return {
    panels,
    handles,
    panelOptions,
    handleOptions,
    panel: (options: ResizablePanelOptions<M> = {}) => {
      const id = options.id ?? `panel-${panels.length}`;
      panels.push({
        id,
        given: options.id !== undefined,
        order: options.order ?? null,
        collapsedSize: options.collapsedSize,
        collapsible: options.collapsible,
        defaultSize: options.defaultSize,
        maxSize: options.maxSize,
        minSize: options.minSize,
      });
      panelOptions.set(id, options);
      return id;
    },
    handle: (options: ResizableHandleOptions<M> = {}) => {
      const id = options.id ?? `handle-${handles.length}`;
      handles.push({ id, disabled: options.disabled ?? false });
      handleOptions.set(id, options);
      return id;
    },
  };
}
type Recorder<M> = ReturnType<typeof resizableRecorder<M>>;

/** The component's key, props and event mapping, from a recorded pass over the view. */
export function resizableBindings<M, Parts, Content>(
  options: ResizablePanelGroupOptions<M, Parts, Content>,
  record: Recorder<M>,
) {
  return {
    key: options.key,
    props: {
      direction: options.direction,
      panels: ResizableLayout.sortPanels(record.panels),
      handles: record.handles,
      keyboardResizeBy: options.keyboardResizeBy ?? 10,
      autoSaveId: options.autoSaveId ?? null,
      command: options.command,
    },
    onEmit: {
      Laid: ({ layout }: { readonly layout: ReadonlyArray<number> }) => options.onLayout?.(layout),
      Resized: (e: {
        readonly id: string;
        readonly size: number;
        readonly prev?: number | undefined;
      }) => record.panelOptions.get(e.id)?.onResize?.(e.size, e.prev),
      Collapsed: ({ id }: { readonly id: string }) => record.panelOptions.get(id)?.onCollapse?.(),
      Expanded: ({ id }: { readonly id: string }) => record.panelOptions.get(id)?.onExpand?.(),
      Dragging: (e: { readonly id: string; readonly dragging: boolean }) =>
        record.handleOptions.get(e.id)?.onDragging?.(e.dragging),
    },
  };
}

/** A panel's share of the group as `flex-grow`: its painted size, or its default before a layout. */
export function panelGrow(props: Props, model: Model, id: string) {
  const index = model.panels.findIndex((panel) => panel.id === id);
  const size = model.painted[index];
  if (size === undefined) {
    const panel = props.panels.find((candidate) => candidate.id === id);
    return panel?.defaultSize === undefined ? 1 : Number(panel.defaultSize.toFixed(3));
  }
  // A group of one panel fills the whole space.
  return props.panels.length === 1 ? 1 : Number(size.toFixed(3));
}

/** A handle's ARIA range and the panel it controls, once the group has a layout for its panels. */
export function handleAria(props: Props, model: Model, index: number) {
  const panel = model.panels[index];
  if (
    !ResizableLayout.sameIds(props.panels, model.panels) ||
    panel === undefined ||
    index >= model.panels.length - 1
  ) {
    return null;
  }
  const { valueMax, valueMin, valueNow } = ResizableLayout.ariaValues(
    model.painted,
    model.panels,
    index,
  );
  return {
    controls: panel.id,
    max: Math.round(valueMax),
    min: Math.round(valueMin),
    now: valueNow === undefined ? undefined : Math.round(valueNow),
  };
}
