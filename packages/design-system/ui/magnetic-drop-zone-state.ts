import * as FileInputState from '@repo/design-system/ui/file-input-state';
import type {
  MagneticDropFile,
  MagneticDropZoneOptions,
} from '@repo/design-system/ui/magnetic-drop-zone-options';
import { Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

/** How far from the middle (in points) a dragged file still pulls the panel. */
const DROP_REACH = 180;
const PULL = 0.04;
const SWELL = 0.018;
const MB = 1024 * 1024;

const droppedFile = Schema.declare(
  (value): value is MagneticDropFile =>
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'size' in value &&
    typeof value.size === 'number',
);
const devicePicker = Schema.declare(
  (value): value is () => Promise<ReadonlyArray<MagneticDropFile>> => typeof value === 'function',
);
const Lean = Schema.Struct({ x: Schema.Number, y: Schema.Number, scale: Schema.Number });
export const restingLean = { x: 0, y: 0, scale: 1 } as const;

/** State and messages shared by the web and native drop zones. */
export const DropMessage = UiSchema.TaggedEnum({
  DraggedOver: {},
  /** The pointer of a dragged file, in the zone's box from its top left corner. */
  DragMoved: {
    x: Schema.Number,
    y: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
  },
  DragLeft: {},
  /** The zone was clicked, tapped or keyed: the picker opens. */
  Pressed: {},
  Dropped: { files: Schema.Array(droppedFile) },
  Removed: { index: Schema.Number },
});
const DropEvents = UiSchema.TaggedEnum({ Changed: { files: Schema.Array(droppedFile) } });
export const magneticDropZoneSpec = {
  name: 'MagneticDropZone',
  props: Schema.Struct({
    accept: Schema.String,
    /** In bytes. */
    maxSize: Schema.Number,
    multiple: Schema.Boolean,
    disabled: Schema.Boolean,
    title: Schema.String,
    hint: Schema.String,
    className: Schema.optional(Schema.String),
    pickFiles: Schema.optional(devicePicker),
  }),
  model: Schema.Struct({
    dragging: Schema.Boolean,
    files: Schema.Array(droppedFile),
    error: Schema.String,
    lean: Lean,
  }),
  message: DropMessage,
  events: DropEvents,
} as const;
type Props = typeof magneticDropZoneSpec.props.Type;
type Model = typeof magneticDropZoneSpec.model.Type;
type Message = typeof DropMessage.Type;
type Update = Component.Update<Model, Message, typeof DropEvents.Type, Props>;

/** A size the way the panel prints it: `812 B`, `2.0 KB`, `21 MB`. */
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 || value >= 10 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** The props both hosts give the component, from its options and the defaults. */
export function magneticDropZoneProps<M, F extends MagneticDropFile>(
  options: MagneticDropZoneOptions<M, F>,
): Props {
  const maxSize = options.maxSize ?? 20 * MB;
  return {
    accept: options.accept ?? 'image/*,.pdf,.zip',
    maxSize,
    multiple: options.multiple ?? true,
    disabled: options.disabled === true,
    title: options.title ?? 'Drop files here',
    hint: options.hint ?? `or choose from your device · up to ${formatBytes(maxSize)}`,
    ...(options.className === undefined ? {} : { className: options.className }),
    ...(options.pickFiles === undefined ? {} : { pickFiles: options.pickFiles }),
  };
}

/** The entries of an `accept` string (`image/*,.pdf`), lowercased. */
export const acceptTokens = (accept: string) =>
  accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token !== '');

/** An `accept` string against a file. An empty list accepts everything. */
function fileAccepted(file: MagneticDropFile, accept: string): boolean {
  const tokens = acceptTokens(accept);
  if (tokens.length === 0) {
    return true;
  }
  const name = file.name.toLowerCase();
  const type = (file.type ?? '').toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith('.')) {
      return name.endsWith(token);
    }
    return token.endsWith('/*') ? type.startsWith(token.slice(0, -1)) : type === token;
  });
}

/** The badge of a file row: `IMG`, or the extension in capitals. */
export function fileKind(file: MagneticDropFile): string {
  if ((file.type ?? '').startsWith('image/')) {
    return 'IMG';
  }
  const dot = file.name.lastIndexOf('.');
  return dot === -1 ? 'FILE' : file.name.slice(dot + 1, dot + 5).toUpperCase();
}

/** The first problem with the files, or the files to keep. A bad batch changes nothing. */
function checkFiles(
  files: ReadonlyArray<MagneticDropFile>,
  rules: { readonly accept: string; readonly maxSize: number; readonly multiple: boolean },
): { readonly files: ReadonlyArray<MagneticDropFile> } | { readonly error: string } {
  const picked = rules.multiple ? files : files.slice(0, 1);
  const bad = picked.find((file) => !fileAccepted(file, rules.accept));
  if (bad !== undefined) {
    return { error: `${bad.name} is not an accepted file type. Choose ${rules.accept}.` };
  }
  const big = picked.find((file) => file.size > rules.maxSize);
  return big === undefined
    ? { files: picked }
    : {
        error: `${big.name} is ${formatBytes(big.size)}. Choose a file under ${formatBytes(rules.maxSize)}.`,
      };
}

const round = (value: number) => Math.round(value * 10) / 10;

/** How far the panel leans toward a dragged file at (x, y) in a box: a pull toward it and a swell near the middle. */
export function leanToward(x: number, y: number, width: number, height: number) {
  const dx = x - width / 2;
  const dy = y - height / 2;
  const distance = Math.hypot(dx, dy);
  if (distance > DROP_REACH) {
    return restingLean;
  }
  return {
    x: round(dx * PULL),
    y: round(dy * PULL),
    scale: Math.round((1 + SWELL * (1 - distance / DROP_REACH)) * 1000) / 1000,
  };
}

/** Opens the device's picker (`pickFiles`, or the application's `DeviceFilePicker`) on native. */
export const pickDeviceFiles = Command.make(
  'PickDroppedFiles',
  { args: { pick: Schema.optional(devicePicker) } },
  ({ pick }) =>
    FileInputState.DeviceFilePicker.pipe(
      Effect.flatMap((device) => Effect.tryPromise(() => (pick ?? device)())),
      Effect.match({
        onFailure: () => DropMessage.Dropped({ files: [] }),
        onSuccess: (files) => DropMessage.Dropped({ files }),
      }),
    ),
);

type Of<T extends Message['_tag']> = Extract<Message, { readonly _tag: T }>;

export const magneticDropZoneState = {
  init: (): Model => ({ dragging: false, files: [], error: '', lean: restingLean }),
  /** Every handler but the picker's: `Pressed` is answered by each host with its own. */
  update: {
    DraggedOver: ($: Update) => ($.model.dragging ? $.model : $.evolve({ dragging: true })),
    DragMoved: ($: Update, m: Of<'DragMoved'>) =>
      $.props.disabled
        ? $.model
        : $.evolve({ dragging: true, lean: leanToward(m.x, m.y, m.width, m.height) }),
    DragLeft: ($: Update) => $.evolve({ dragging: false, lean: restingLean }),
    Pressed: ($: Update) => $.model,
    Removed: ($: Update, m: Of<'Removed'>) => {
      const files = $.model.files.filter((_, index) => index !== m.index);
      return $.evolve({ files, error: '' }).emit(DropEvents.Changed({ files }));
    },
    Dropped: ($: Update, m: Of<'Dropped'>) => {
      const settled = { dragging: false, lean: restingLean };
      if ($.props.disabled || m.files.length === 0) {
        return $.evolve(settled);
      }
      const checked = checkFiles(m.files, $.props);
      if ('error' in checked) {
        return $.evolve({ ...settled, error: checked.error });
      }
      const files = $.props.multiple ? [...$.model.files, ...checked.files] : checked.files;
      return $.evolve({ ...settled, files, error: '' }).emit(DropEvents.Changed({ files }));
    },
  },
};
