type GradientGeometry =
  | {
      readonly kind: 'linear';
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
    }
  | {
      readonly kind: 'radial';
      readonly fx: number;
      readonly fy: number;
      readonly cx: number;
      readonly cy: number;
      readonly rx: number;
      readonly ry: number;
    };

export class StageGradient {
  readonly stops: (readonly [number, string])[] = [];

  readonly geometry: GradientGeometry;
  private readonly innerRadius: number;

  constructor(geometry: GradientGeometry, innerRadius = 0) {
    this.geometry = geometry;
    this.innerRadius = innerRadius;
  }

  addColorStop(offset: number, color: string) {
    this.stops.push([this.innerRadius + offset * (1 - this.innerRadius), color]);
  }
}
