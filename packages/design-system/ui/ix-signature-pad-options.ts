export type SignaturePadPoint = readonly [x: number, y: number, size: number];

export type SignaturePadStroke = {
  readonly points: ReadonlyArray<SignaturePadPoint>;
  readonly color?: string | undefined;
};

export type SignaturePadColorPreset = {
  readonly label: string;
  readonly value: string;
};

export type SignaturePadWidthPreset = {
  readonly label: string;
  readonly minWidth: number;
  readonly maxWidth: number;
};

export type IxSignaturePadOptions<M> = {
  readonly key: string;
  readonly value?: ReadonlyArray<SignaturePadStroke> | undefined;
  readonly defaultValue?: ReadonlyArray<SignaturePadStroke> | undefined;
  readonly onValueChange?:
    | ((value: ReadonlyArray<SignaturePadStroke>) => M | undefined)
    | undefined;
  readonly onStrokeStart?:
    | ((details: { readonly pointerType: string }) => M | undefined)
    | undefined;
  readonly onStrokeEnd?: ((stroke: SignaturePadStroke) => M | undefined) | undefined;
  readonly onSave?: ((strokes: ReadonlyArray<SignaturePadStroke>) => M | undefined) | undefined;
  readonly color?: string | undefined;
  readonly colors?: ReadonlyArray<SignaturePadColorPreset> | undefined;
  readonly minWidth?: number | undefined;
  readonly maxWidth?: number | undefined;
  readonly widths?: ReadonlyArray<SignaturePadWidthPreset> | undefined;
  readonly smoothing?: number | undefined;
  readonly placeholder?: string | undefined;
  readonly label?: string | undefined;
  readonly showControls?: boolean | undefined;
  readonly showGuide?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly height?: number | undefined;
  readonly className?: string | undefined;
};

export type IxSignaturePadPreviewOptions = {
  readonly strokes: ReadonlyArray<SignaturePadStroke>;
  readonly padding?: number | undefined;
  readonly color?: string | undefined;
  readonly label?: string | undefined;
  readonly height?: number | undefined;
  readonly className?: string | undefined;
};
