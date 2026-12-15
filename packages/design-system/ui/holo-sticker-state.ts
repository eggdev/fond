import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The sticker turns at most this many degrees toward the pointer. */
export const HOLO_MAX_TILT = 16;
/** The foil's glare slides this many percent from the middle at full tilt. */
export const HOLO_GLARE_REACH = 38;

export const holoStickerMessage = UiSchema.TaggedEnum({
  /** The pointer is at `x`, `y` over the sticker, each from -1 (left, top) to 1 (right, bottom). */
  Aimed: { x: Schema.Number, y: Schema.Number },
  /** The pointer left or the touch ended. */
  Rested: {},
});

export const holoStickerSpec = {
  name: 'HoloSticker',
  props: Schema.Struct({ still: Schema.Boolean }),
  model: Schema.Struct({ x: Schema.Number, y: Schema.Number, engaged: Schema.Boolean }),
  message: holoStickerMessage,
} as const;

export type HoloStickerProps = typeof holoStickerSpec.props.Type;
export type HoloStickerModel = typeof holoStickerSpec.model.Type;

export const holoStickerInit = (): HoloStickerModel => ({ x: 0, y: 0, engaged: false });

const clamp = (value: number) => Math.max(-1, Math.min(1, value));
/** Two decimals keep a pointer that barely moves from drawing the sticker again. */
const snap = (value: number) => Math.round(clamp(value) * 50) / 50;

export function aimHoloSticker(model: HoloStickerModel, x: number, y: number): HoloStickerModel {
  const next = { x: snap(x), y: snap(y), engaged: true };
  return next.x === model.x && next.y === model.y && model.engaged ? model : next;
}

/** Where a point is over a box, as -1..1 on each axis. A box with no size reads as the middle. */
export function holoPointerAim(
  point: { readonly x: number; readonly y: number },
  box: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  },
): { readonly x: number; readonly y: number } {
  return {
    x: box.width > 0 ? clamp(((point.x - box.left) / box.width - 0.5) * 2) : 0,
    y: box.height > 0 ? clamp(((point.y - box.top) / box.height - 0.5) * 2) : 0,
  };
}

/** Rounds to `places`, and turns a -0 into 0 so no style reads `-0deg`. */
const round = (value: number, places: number) => Math.round(value * places) / places + 0;

/** The tilt, the glare place and the sheen place of the sticker for one aim. A still sticker stays flat. */
export function deriveHoloSticker(props: HoloStickerProps, model: HoloStickerModel) {
  const x = props.still ? 0 : model.x;
  const y = props.still ? 0 : model.y;
  return {
    engaged: model.engaged && !props.still,
    rotateX: round(-y * HOLO_MAX_TILT, 100),
    rotateY: round(x * HOLO_MAX_TILT, 100),
    glareX: round(50 + x * HOLO_GLARE_REACH, 10),
    glareY: round(50 + y * HOLO_GLARE_REACH, 10),
  };
}

/** A dot of the "BD" mark: its column and row, and whether it is lit. */
export type HoloDot = { readonly col: number; readonly row: number; readonly on: boolean };

const GLYPHS: Readonly<globalThis.Record<'B' | 'D', ReadonlyArray<string>>> = {
  B: ['11110', '10001', '11110', '10001', '10001', '10001', '11110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
};

/** The dot matrix of the sticker's mark: two glyphs, five columns each, seven rows. */
export const HOLO_DOTS: ReadonlyArray<HoloDot> = (['B', 'D'] as const).flatMap((letter, index) =>
  GLYPHS[letter].flatMap((line, row) =>
    globalThis.Array.from(line, (cell, column) => ({
      col: index * 6 + column,
      row,
      on: cell === '1',
    })),
  ),
);
/** The matrix is eleven columns wide and seven rows tall. */
export const HOLO_COLUMNS = 11;
export const HOLO_ROWS = 7;
