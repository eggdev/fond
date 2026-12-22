import { StageGradient } from '@features/workout/model/mannequin-svg-gradient';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';

export type StagePath = {
  readonly d: string;
  readonly paint: string | StageGradient;
  readonly strokeWidth: number | null;
  readonly opacity: number;
  readonly lineCap: CanvasLineCap;
  readonly lineJoin: CanvasLineJoin;
};

type Style = Pick<
  StageDrawingContext,
  'fillStyle' | 'strokeStyle' | 'globalAlpha' | 'lineWidth' | 'lineCap' | 'lineJoin'
>;
type State = {
  readonly style: Style;
  readonly transform: readonly [number, number, number, number];
};

function coordinate(value: number) {
  return String(Math.round(value * 100) / 100);
}

/** Records the shared painter's paths. Only axis-aligned transforms are used by the studio. */
export class MannequinSvgContext implements StageDrawingContext {
  readonly paths: StagePath[] = [];
  fillStyle: Style['fillStyle'] = '#000';
  strokeStyle: Style['strokeStyle'] = '#000';
  globalAlpha = 1;
  lineWidth = 1;
  lineCap: CanvasLineCap = 'butt';
  lineJoin: CanvasLineJoin = 'miter';
  private transform: State['transform'] = [1, 1, 0, 0];
  private readonly stack: State[] = [];
  private path = '';

  private point(x: number, y: number) {
    const [sx, sy, tx, ty] = this.transform;
    return [x * sx + tx, y * sy + ty] as const;
  }

  private xy(x: number, y: number) {
    return this.point(x, y).map(coordinate).join(' ');
  }

  beginPath() {
    this.path = '';
  }
  closePath() {
    this.path += ' Z';
  }
  moveTo(x: number, y: number) {
    this.path += ` M ${this.xy(x, y)}`;
  }
  lineTo(x: number, y: number) {
    this.path += ` L ${this.xy(x, y)}`;
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    this.path += ` Q ${this.xy(cx, cy)} ${this.xy(x, y)}`;
  }

  arc(x: number, y: number, radius: number, start: number, end: number, counterclockwise = false) {
    const tau = Math.PI * 2;
    const raw = end - start;
    const direction = counterclockwise ? -1 : 1;
    const wrapped = (((raw * direction) % tau) + tau) % tau;
    const sweep = direction * (Math.abs(raw) >= tau ? tau : wrapped);
    const point = (angle: number) =>
      this.xy(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
    this.path += ` ${this.path ? 'L' : 'M'} ${point(start)}`;
    const count = Math.ceil(Math.abs(sweep) / Math.PI);
    const [sx, sy] = this.transform;
    for (let index = 1; index <= count; index += 1) {
      this.path += ` A ${coordinate(radius * sx)} ${coordinate(radius * sy)} 0 0 ${counterclockwise ? 0 : 1} ${point(start + (sweep * index) / count)}`;
    }
  }

  private record(d: string, paint: Style['fillStyle'], strokeWidth: number | null) {
    if (d && (typeof paint === 'string' || paint instanceof StageGradient)) {
      this.paths.push({
        d,
        paint,
        strokeWidth,
        opacity: this.globalAlpha,
        lineCap: this.lineCap,
        lineJoin: this.lineJoin,
      });
    }
  }

  fill() {
    this.record(this.path, this.fillStyle, null);
  }
  stroke() {
    this.record(this.path, this.strokeStyle, this.lineWidth);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.record(
      `M ${this.xy(x, y)} L ${this.xy(x + w, y)} L ${this.xy(x + w, y + h)} L ${this.xy(x, y + h)} Z`,
      this.fillStyle,
      null,
    );
  }

  createLinearGradient(x1: number, y1: number, x2: number, y2: number) {
    const [ax, ay] = this.point(x1, y1);
    const [bx, by] = this.point(x2, y2);
    return new StageGradient({ kind: 'linear', x1: ax, y1: ay, x2: bx, y2: by });
  }

  createRadialGradient(
    fx: number,
    fy: number,
    inner: number,
    cx: number,
    cy: number,
    outer: number,
  ) {
    const [focusX, focusY] = this.point(fx, fy);
    const [centerX, centerY] = this.point(cx, cy);
    const [sx, sy] = this.transform;
    return new StageGradient(
      {
        kind: 'radial',
        fx: focusX,
        fy: focusY,
        cx: centerX,
        cy: centerY,
        rx: outer * sx,
        ry: outer * sy,
      },
      inner / outer,
    );
  }

  translate(x: number, y: number) {
    const [sx, sy] = this.transform;
    const [tx, ty] = this.point(x, y);
    this.transform = [sx, sy, tx, ty];
  }

  scale(x: number, y: number) {
    const [sx, sy, tx, ty] = this.transform;
    this.transform = [sx * x, sy * y, tx, ty];
  }

  save() {
    const { fillStyle, strokeStyle, globalAlpha, lineWidth, lineCap, lineJoin } = this;
    this.stack.push({
      style: { fillStyle, strokeStyle, globalAlpha, lineWidth, lineCap, lineJoin },
      transform: this.transform,
    });
  }

  restore() {
    const state = this.stack.pop();
    if (state) {
      Object.assign(this, state.style);
      this.transform = state.transform;
    }
  }
}
