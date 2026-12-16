// `autoSaveId` persistence, in react-resizable-panels' key and value format. Only the sync engine
// writes device storage (docs/principles/local-first.md), so a group keeps its saved layouts for the
// life of the page or app, which is long enough for a group that unmounts and comes back.

type ResizableSaved = {
  readonly expandToSizes: Readonly<globalThis.Record<string, number>>;
  readonly layout: ReadonlyArray<number>;
};

const saved = new Map<string, Map<string, ResizableSaved>>();

const groupKey = (autoSaveId: string) => `react-resizable-panels:${autoSaveId}`;

/** The layout saved for this set of panels, if any. */
export function loadLayout(autoSaveId: string, panelKey: string): ResizableSaved | null {
  return saved.get(groupKey(autoSaveId))?.get(panelKey) ?? null;
}

/** Saves a layout for this set of panels, next to the layouts saved for other sets. */
export function saveLayout(autoSaveId: string, panelKey: string, layout: ResizableSaved) {
  const key = groupKey(autoSaveId);
  const group = saved.get(key) ?? new Map<string, ResizableSaved>();
  group.set(panelKey, { expandToSizes: { ...layout.expandToSizes }, layout: [...layout.layout] });
  saved.set(key, group);
}
