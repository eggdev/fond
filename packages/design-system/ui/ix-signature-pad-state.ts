import type {
  SignaturePadColorPreset,
  SignaturePadPoint,
  SignaturePadStroke,
  SignaturePadWidthPreset,
} from '@repo/design-system/ui/ix-signature-pad-options';
import * as IxSignaturePadPaths from '@repo/design-system/ui/ix-signature-pad-paths';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const HISTORY_LIMIT = 100;

export const SIGNATURE_PAD_COLORS: ReadonlyArray<SignaturePadColorPreset> = [
  { label: 'Ink white', value: '#f7f8f8' },
  { label: 'Indigo ink', value: '#7380e4' },
  { label: 'Emerald ink', value: '#83efc3' },
  { label: 'Amber ink', value: '#ffc7b5' },
];

export const SIGNATURE_PAD_WIDTHS: ReadonlyArray<SignaturePadWidthPreset> = [
  { label: 'Fine', minWidth: 0.8, maxWidth: 2.2 },
  { label: 'Medium', minWidth: 1.4, maxWidth: 3.6 },
  { label: 'Bold', minWidth: 2.4, maxWidth: 5.4 },
];

export const SignaturePadPointSchema = Schema.Tuple([Schema.Number, Schema.Number, Schema.Number]);

export const SignaturePadStrokeSchema = Schema.Struct({
  points: Schema.Array(SignaturePadPointSchema),
  color: Schema.optional(Schema.String),
});

export const SignaturePadStrokesSchema = Schema.Array(SignaturePadStrokeSchema);

export const roundCoord = IxSignaturePadPaths.round2;

export function getSignaturePadStrokePath(stroke: SignaturePadStroke): string {
  const { points } = stroke;
  if (points.length === 0) {
    return '';
  }
  let d = '';
  let start = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const cur = points[i];
    const next = points[i + 1];
    if (prev && cur && next && IxSignaturePadPaths.isCorner(prev, cur, next)) {
      d += IxSignaturePadPaths.outlinePath(points, start, i);
      start = i;
    }
  }
  return d + IxSignaturePadPaths.outlinePath(points, start, points.length - 1);
}

export function getSignaturePadBounds(strokes: ReadonlyArray<SignaturePadStroke>) {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const stroke of strokes) {
    for (const [x, y, size] of stroke.points) {
      const r = size / 2;
      minX = Math.min(minX, x - r);
      minY = Math.min(minY, y - r);
      maxX = Math.max(maxX, x + r);
      maxY = Math.max(maxY, y + r);
    }
  }
  return Number.isFinite(minX)
    ? { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
    : null;
}

export function resolveSignaturePadFrame(strokes: ReadonlyArray<SignaturePadStroke>, padding = 8) {
  const bounds = getSignaturePadBounds(strokes);
  if (!bounds) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  const x = Math.floor(bounds.x - padding);
  const y = Math.floor(bounds.y - padding);
  return {
    x,
    y,
    width: Math.max(1, Math.ceil(bounds.x + bounds.width + padding) - x),
    height: Math.max(1, Math.ceil(bounds.y + bounds.height + padding) - y),
  };
}

export function sameSignatureStrokes(
  a: ReadonlyArray<SignaturePadStroke>,
  b: ReadonlyArray<SignaturePadStroke>,
): boolean {
  if (a === b) {
    return true;
  }
  if (a.length !== b.length) {
    return false;
  }
  return a.every((stroke, index) => {
    const other = b[index];
    if (!other) {
      return false;
    }
    if (stroke === other) {
      return true;
    }
    const last = stroke.points.length - 1;
    const aFirst = stroke.points[0];
    const bFirst = other.points[0];
    const aLast = stroke.points[last];
    const bLast = other.points[last];
    return (
      stroke.color === other.color &&
      stroke.points.length === other.points.length &&
      (last < 0 ||
        (aFirst !== undefined &&
          bFirst !== undefined &&
          aLast !== undefined &&
          bLast !== undefined &&
          aFirst.join(',') === bFirst.join(',') &&
          aLast.join(',') === bLast.join(',')))
    );
  });
}

function appendSample(
  points: ReadonlyArray<SignaturePadPoint>,
  x: number,
  y: number,
  minWidth: number,
  maxWidth: number,
  smoothing: number,
): ReadonlyArray<SignaturePadPoint> {
  const prev = points.at(-1);
  if (!prev) {
    const initialSize = minWidth + (maxWidth - minWidth) * 0.8;
    return [[roundCoord(x), roundCoord(y), roundCoord(initialSize)]];
  }
  const follow = 1 - Math.min(Math.max(smoothing, 0), 1) * 0.65;
  const sx = prev[0] + (x - prev[0]) * follow;
  const sy = prev[1] + (y - prev[1]) * follow;
  const distance = Math.hypot(sx - prev[0], sy - prev[1]);
  if (distance < 0.75) {
    return points;
  }
  const wanted = Math.max(maxWidth / (distance * 0.08 + 1), minWidth);
  const size = prev[2] + (wanted - prev[2]) * 0.35;
  return [...points, [roundCoord(sx), roundCoord(sy), roundCoord(size)]];
}

export const ixSignaturePadMessage = UiSchema.TaggedEnum({
  StrokeStarted: { x: Schema.Number, y: Schema.Number, pointerType: Schema.String },
  StrokeMoved: { x: Schema.Number, y: Schema.Number },
  StrokeEnded: {},
  StrokeDiscarded: {},
  Cleared: {},
  Undone: {},
  Redone: {},
  ColorSelected: { color: Schema.String },
  WidthSelected: { index: Schema.Number },
  LayoutMeasured: { width: Schema.Number, height: Schema.Number },
});

export const ixSignaturePadEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: SignaturePadStrokesSchema },
  StrokeStarted: { pointerType: Schema.String },
  StrokeEnded: { stroke: SignaturePadStrokeSchema },
});

export const ixSignaturePadSpec = {
  name: 'IxSignaturePad',
  props: Schema.Struct({
    value: Schema.optional(SignaturePadStrokesSchema),
    defaultValue: Schema.optional(SignaturePadStrokesSchema),
    color: Schema.optional(Schema.String),
    minWidth: Schema.Number,
    maxWidth: Schema.Number,
    smoothing: Schema.Number,
    disabled: Schema.Boolean,
    readOnly: Schema.Boolean,
  }),
  model: Schema.Struct({
    strokes: SignaturePadStrokesSchema,
    livePoints: Schema.Array(SignaturePadPointSchema),
    past: Schema.Array(SignaturePadStrokesSchema),
    future: Schema.Array(SignaturePadStrokesSchema),
    present: SignaturePadStrokesSchema,
    drawing: Schema.Boolean,
    selectedColor: Schema.String,
    selectedWidthIndex: Schema.Number,
    canvasWidth: Schema.Number,
    canvasHeight: Schema.Number,
  }),
  message: ixSignaturePadMessage,
  events: ixSignaturePadEvents,
} as const;

export type IxSignaturePadProps = typeof ixSignaturePadSpec.props.Type;
export type IxSignaturePadModel = typeof ixSignaturePadSpec.model.Type;

export function ixSignaturePadInit(props: IxSignaturePadProps): IxSignaturePadModel {
  const initial = props.defaultValue ?? [];
  return {
    strokes: initial,
    livePoints: [],
    past: [],
    future: [],
    present: props.value ?? initial,
    drawing: false,
    selectedColor: props.color ?? SIGNATURE_PAD_COLORS[0]?.value ?? '#f7f8f8',
    selectedWidthIndex: 1,
    canvasWidth: 320,
    canvasHeight: 160,
  };
}

export function deriveIxSignaturePad(props: IxSignaturePadProps, model: IxSignaturePadModel) {
  const strokes = props.value ?? model.strokes;
  const synced = sameSignatureStrokes(model.present, strokes);
  const past = synced ? model.past : [];
  const future = synced ? model.future : [];
  return {
    strokes,
    liveStroke:
      model.drawing && model.livePoints.length > 0
        ? { points: model.livePoints, color: model.selectedColor }
        : null,
    isEmpty: strokes.length === 0,
    isDrawing: model.drawing,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    interactive: !props.disabled && !props.readOnly,
    disabled: props.disabled,
    readOnly: props.readOnly,
    selectedColor: model.selectedColor,
    selectedWidthIndex: model.selectedWidthIndex,
  };
}

export function appendLiveSignaturePoint(
  props: IxSignaturePadProps,
  model: IxSignaturePadModel,
  x: number,
  y: number,
): ReadonlyArray<SignaturePadPoint> {
  const preset = SIGNATURE_PAD_WIDTHS[model.selectedWidthIndex];
  const minWidth = preset ? preset.minWidth : props.minWidth;
  const maxWidth = Math.max(minWidth, preset ? preset.maxWidth : props.maxWidth);
  return appendSample(model.livePoints, x, y, minWidth, maxWidth, props.smoothing);
}

export function commitSignaturePadStroke(props: IxSignaturePadProps, model: IxSignaturePadModel) {
  if (!model.drawing || model.livePoints.length === 0) {
    return {
      nextModel: { ...model, drawing: false, livePoints: [] },
      stroke: null,
      nextStrokes: null,
    };
  }
  const stroke: SignaturePadStroke = { points: model.livePoints, color: model.selectedColor };
  const strokes = props.value ?? model.strokes;
  const past = sameSignatureStrokes(model.present, strokes) ? model.past : [];
  const nextStrokes = [...strokes, stroke];
  return {
    stroke,
    nextStrokes,
    nextModel: {
      ...model,
      drawing: false,
      livePoints: [],
      strokes: props.value === undefined ? nextStrokes : model.strokes,
      past: [...past, strokes].slice(-HISTORY_LIMIT),
      future: [],
      present: nextStrokes,
    },
  };
}

export function undoSignaturePad(props: IxSignaturePadProps, model: IxSignaturePadModel) {
  const strokes = props.value ?? model.strokes;
  const synced = sameSignatureStrokes(model.present, strokes);
  const past = synced ? model.past : [];
  const future = synced ? model.future : [];
  const previous = past.at(-1);
  return previous
    ? {
        nextStrokes: previous,
        nextModel: {
          ...model,
          strokes: props.value === undefined ? previous : model.strokes,
          past: past.slice(0, -1),
          future: [strokes, ...future],
          present: previous,
        },
      }
    : null;
}

export function redoSignaturePad(props: IxSignaturePadProps, model: IxSignaturePadModel) {
  const strokes = props.value ?? model.strokes;
  const synced = sameSignatureStrokes(model.present, strokes);
  const past = synced ? model.past : [];
  const future = synced ? model.future : [];
  const next = future[0];
  return next
    ? {
        nextStrokes: next,
        nextModel: {
          ...model,
          strokes: props.value === undefined ? next : model.strokes,
          past: [...past, strokes],
          future: future.slice(1),
          present: next,
        },
      }
    : null;
}

export function clearSignaturePad(props: IxSignaturePadProps, model: IxSignaturePadModel) {
  const strokes = props.value ?? model.strokes;
  if (strokes.length === 0) {
    return null;
  }
  const past = sameSignatureStrokes(model.present, strokes) ? model.past : [];
  return {
    nextModel: {
      ...model,
      strokes: props.value === undefined ? [] : model.strokes,
      past: [...past, strokes].slice(-HISTORY_LIMIT),
      future: [],
      present: [],
      livePoints: [],
      drawing: false,
    },
  };
}
