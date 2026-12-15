/** The sector shapes of `recharts`: angles are degrees, counterclockwise from three o'clock. */
type Point = { readonly x: number; readonly y: number };
type Sector = {
  readonly cx: number;
  readonly cy: number;
  readonly innerRadius: number;
  readonly outerRadius: number;
  readonly startAngle: number;
  readonly endAngle: number;
};

const RADIAN = Math.PI / 180;
const sign = (value: number) => {
  if (value === 0) {
    return 0;
  }
  return value > 0 ? 1 : -1;
};

export function polarPoint(cx: number, cy: number, radius: number, angle: number): Point {
  return {
    x: cx + Math.cos(-RADIAN * angle) * radius,
    y: cy + Math.sin(-RADIAN * angle) * radius,
  };
}

function plainPath({ cx, cy, innerRadius, outerRadius, startAngle, endAngle }: Sector) {
  const turn = sign(endAngle - startAngle) * Math.min(Math.abs(endAngle - startAngle), 359.999);
  // A full turn would start and end at one point, so it stops a hair short.
  const stop = startAngle + turn;
  const large = Number(Math.abs(turn) > 180);
  const from = polarPoint(cx, cy, outerRadius, startAngle);
  const to = polarPoint(cx, cy, outerRadius, stop);
  const outer = `M ${from.x},${from.y} A ${outerRadius},${outerRadius},0,${large},${Number(startAngle > stop)},${to.x},${to.y}`;
  if (innerRadius <= 0) {
    return `${outer} L ${cx},${cy} Z`;
  }
  const innerFrom = polarPoint(cx, cy, innerRadius, startAngle);
  const innerTo = polarPoint(cx, cy, innerRadius, stop);
  return `${outer} L ${innerTo.x},${innerTo.y} A ${innerRadius},${innerRadius},0,${large},${Number(startAngle <= stop)},${innerFrom.x},${innerFrom.y} Z`;
}

type Tangent = {
  readonly circle: Point;
  readonly line: Point;
  readonly theta: number;
};

/** Where a corner circle of `corner` radius meets an arc and a radius line of the sector. */
function tangent(
  { cx, cy }: Sector,
  radius: number,
  angle: number,
  direction: number,
  corner: number,
  inner: boolean,
): Tangent {
  const centerRadius = corner * (inner ? 1 : -1) + radius;
  const theta = Math.asin(corner / centerRadius) / RADIAN;
  const centerAngle = angle + direction * theta;
  return {
    circle: polarPoint(cx, cy, radius, centerAngle),
    line: polarPoint(cx, cy, centerRadius * Math.cos(theta * RADIAN), angle),
    theta,
  };
}

function cornerPath(sector: Sector, corner: number) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle } = sector;
  const direction = sign(endAngle - startAngle);
  const sweep = Number(direction < 0);
  const spread = Math.abs(startAngle - endAngle);
  const start = tangent(sector, outerRadius, startAngle, direction, corner, false);
  const end = tangent(sector, outerRadius, endAngle, -direction, corner, false);
  const outerSpread = spread - start.theta - end.theta;
  if (outerSpread < 0) {
    return plainPath(sector);
  }
  const outer = `M ${start.line.x},${start.line.y} A${corner},${corner},0,0,${sweep},${start.circle.x},${start.circle.y} A${outerRadius},${outerRadius},0,${Number(outerSpread > 180)},${sweep},${end.circle.x},${end.circle.y} A${corner},${corner},0,0,${sweep},${end.line.x},${end.line.y}`;
  if (innerRadius <= 0) {
    return `${outer} L${cx},${cy}Z`;
  }
  const innerStart = tangent(sector, innerRadius, startAngle, direction, corner, true);
  const innerEnd = tangent(sector, innerRadius, endAngle, -direction, corner, true);
  const innerSpread = spread - innerStart.theta - innerEnd.theta;
  return `${outer} L${innerEnd.line.x},${innerEnd.line.y} A${corner},${corner},0,0,${sweep},${innerEnd.circle.x},${innerEnd.circle.y} A${innerRadius},${innerRadius},0,${Number(innerSpread > 180)},${Number(direction > 0)},${innerStart.circle.x},${innerStart.circle.y} A${corner},${corner},0,0,${sweep},${innerStart.line.x},${innerStart.line.y}Z`;
}

/** The path of a sector, or nothing for an empty one. Rounds corners up to half its thickness. */
export function sectorPath(sector: Sector, cornerRadius = 0) {
  const { innerRadius, outerRadius, startAngle, endAngle } = sector;
  if (outerRadius < innerRadius || startAngle === endAngle) {
    return;
  }
  const corner = Math.min(cornerRadius, (outerRadius - innerRadius) / 2);
  if (corner > 0 && Math.abs(startAngle - endAngle) < 360) {
    return cornerPath(sector, corner);
  }
  return plainPath(sector);
}

/** The distance and the angle (0 to 360, counterclockwise) of a point around a center. */
export function angleOf(cx: number, cy: number, x: number, y: number) {
  const radius = Math.hypot(x - cx, y - cy);
  if (radius <= 0) {
    return { radius, angle: 0 };
  }
  let angle = Math.acos((x - cx) / radius);
  if (y > cy) {
    angle = 2 * Math.PI - angle;
  }
  return { radius, angle: angle / RADIAN };
}

/** Whether an angle lies between a sector's start and end angles, whatever turn it is on. */
export function angleWithin(angle: number, startAngle: number, endAngle: number) {
  const turns = Math.min(Math.floor(startAngle / 360), Math.floor(endAngle / 360));
  const low = Math.min(startAngle, endAngle) - turns * 360;
  const high = Math.max(startAngle, endAngle) - turns * 360;
  let turned = angle;
  while (turned > high) {
    turned -= 360;
  }
  while (turned < low) {
    turned += 360;
  }
  return turned >= low && turned <= high;
}
