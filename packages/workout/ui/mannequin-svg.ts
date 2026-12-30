import type {
  MannequinDrawFrame,
  SeamOp,
  SvgPrimitive,
} from '@repo/workout/types/mannequin-render';
import { Match } from 'effect';

function fmt(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

const XML_ESCAPES: globalThis.Record<string, string> = {
  '&': '&amp;',
  '"': '&quot;',
  '<': '&lt;',
  '>': '&gt;',
};

function escapeXml(value: string): string {
  let out = '';
  for (const ch of value) {
    out += XML_ESCAPES[ch] ?? ch;
  }
  return out;
}

function seamToSvgPrimitive(op: SeamOp): SvgPrimitive {
  const { a, b, width } = op.otherCapsule;
  const distA = Math.hypot(a[0] - op.joint[0], a[1] - op.joint[1]);
  const distB = Math.hypot(b[0] - op.joint[0], b[1] - op.joint[1]);
  const far = distA <= distB ? b : a;
  const dx = far[0] - op.joint[0];
  const dy = far[1] - op.joint[1];
  const len = Math.hypot(dx, dy);
  const cover = Math.max(0, Math.min(len, op.clipCircle.radius - width / 2));
  if (len <= 1e-6 || cover <= 1e-3) {
    return { tag: 'circle', cx: op.joint[0], cy: op.joint[1], r: width / 2, fill: op.color };
  }
  return {
    tag: 'line',
    x1: op.joint[0],
    y1: op.joint[1],
    x2: op.joint[0] + (dx / len) * cover,
    y2: op.joint[1] + (dy / len) * cover,
    stroke: op.color,
    strokeWidth: width,
    strokeLinecap: 'round',
  };
}

export function renderFrameToSvgPrimitives(frame: MannequinDrawFrame): SvgPrimitive[] {
  const out: SvgPrimitive[] = [];
  for (const op of frame.ops) {
    Match.value(op).pipe(
      Match.discriminatorsExhaustive('kind')({
        floorLines: (item) => {
          for (const [a, b] of item.segments) {
            out.push({
              tag: 'line',
              x1: a[0],
              y1: a[1],
              x2: b[0],
              y2: b[1],
              stroke: item.stroke,
              strokeWidth: item.strokeWidth,
              strokeLinecap: 'round',
            });
          }
        },
        shadow: (item) => {
          const [a, b, c, d, e, f] = item.matrix;
          out.push({
            tag: 'circle',
            cx: 0,
            cy: 0,
            r: 1,
            fill: item.color,
            opacity: item.opacity * 0.55,
            transform: `matrix(${fmt(a)} ${fmt(b)} ${fmt(c)} ${fmt(d)} ${fmt(e)} ${fmt(f)})`,
          });
        },
        line: (item) => {
          out.push({
            tag: 'line',
            x1: item.from[0],
            y1: item.from[1],
            x2: item.to[0],
            y2: item.to[1],
            stroke: item.stroke,
            strokeWidth: item.strokeWidth,
            strokeLinecap: item.lineCap,
            opacity: item.opacity,
          });
        },
        circle: (item) => {
          out.push({
            tag: 'circle',
            cx: item.center[0],
            cy: item.center[1],
            r: item.radius,
            fill: item.fill,
            opacity: item.opacity,
          });
        },
        polygon: (item) => {
          if (item.points.length === 0) {
            return;
          }
          if (item.closed) {
            out.push({
              tag: 'polygon',
              points: item.points.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' '),
              fill: item.fill ?? 'none',
              stroke: item.stroke ?? 'none',
              strokeWidth: item.strokeWidth,
              strokeLinejoin: item.lineJoin,
              strokeLinecap: item.lineCap,
              fillOpacity: item.fillOpacity,
              strokeOpacity: item.strokeOpacity,
            });
          } else {
            const d = item.points
              .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${fmt(x)} ${fmt(y)}`)
              .join(' ');
            out.push({
              tag: 'path',
              d,
              fill: item.fill ?? 'none',
              stroke: item.stroke ?? 'none',
              strokeWidth: item.strokeWidth,
              strokeLinejoin: item.lineJoin,
              strokeLinecap: item.lineCap,
              fillOpacity: item.fillOpacity,
              strokeOpacity: item.strokeOpacity,
            });
          }
        },
        seam: (item) => {
          out.push(seamToSvgPrimitive(item));
        },
      }),
    );
  }
  return out;
}

export function renderFrameToSvgString(frame: MannequinDrawFrame): string {
  const shadowOp = frame.ops.find((op) => op.kind === 'shadow');
  const primitives = renderFrameToSvgPrimitives(frame);
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(frame.width)} ${fmt(frame.height)}" width="${fmt(frame.width)}" height="${fmt(frame.height)}">`,
  ];
  if (shadowOp) {
    parts.push(
      `<defs><radialGradient id="mannequin-shadow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${escapeXml(shadowOp.color)}"/><stop offset="100%" stop-color="rgba(0,0,0,0)"/></radialGradient></defs>`,
    );
  }

  for (const prim of primitives) {
    Match.value(prim).pipe(
      Match.discriminatorsExhaustive('tag')({
        line: (item) => {
          const attrs = [
            `x1="${fmt(item.x1)}"`,
            `y1="${fmt(item.y1)}"`,
            `x2="${fmt(item.x2)}"`,
            `y2="${fmt(item.y2)}"`,
            `stroke="${escapeXml(item.stroke)}"`,
            `stroke-width="${fmt(item.strokeWidth)}"`,
            `stroke-linecap="${item.strokeLinecap}"`,
          ];
          if (item.opacity !== undefined) {
            attrs.push(`opacity="${fmt(item.opacity)}"`);
          }
          parts.push(`<line ${attrs.join(' ')}/>`);
        },
        circle: (item) => {
          const isShadow = item.transform !== undefined && shadowOp !== undefined;
          const fill = isShadow ? 'url(#mannequin-shadow)' : item.fill;
          const opacity = isShadow ? shadowOp.opacity : item.opacity;
          const attrs = [
            `cx="${fmt(item.cx)}"`,
            `cy="${fmt(item.cy)}"`,
            `r="${fmt(item.r)}"`,
            `fill="${escapeXml(fill)}"`,
          ];
          if (opacity !== undefined) {
            attrs.push(`opacity="${fmt(opacity)}"`);
          }
          if (item.transform !== undefined) {
            attrs.push(`transform="${escapeXml(item.transform)}"`);
          }
          parts.push(`<circle ${attrs.join(' ')}/>`);
        },
        polygon: (item) => {
          const attrs = [
            `points="${escapeXml(item.points)}"`,
            `fill="${escapeXml(item.fill)}"`,
            `stroke="${escapeXml(item.stroke)}"`,
          ];
          if (item.strokeWidth !== undefined) {
            attrs.push(`stroke-width="${fmt(item.strokeWidth)}"`);
          }
          if (item.strokeLinejoin !== undefined) {
            attrs.push(`stroke-linejoin="${item.strokeLinejoin}"`);
          }
          if (item.strokeLinecap !== undefined) {
            attrs.push(`stroke-linecap="${item.strokeLinecap}"`);
          }
          if (item.fillOpacity !== undefined) {
            attrs.push(`fill-opacity="${fmt(item.fillOpacity)}"`);
          }
          if (item.strokeOpacity !== undefined) {
            attrs.push(`stroke-opacity="${fmt(item.strokeOpacity)}"`);
          }
          parts.push(`<polygon ${attrs.join(' ')}/>`);
        },
        path: (item) => {
          const attrs = [
            `d="${escapeXml(item.d)}"`,
            `fill="${escapeXml(item.fill)}"`,
            `stroke="${escapeXml(item.stroke)}"`,
          ];
          if (item.strokeWidth !== undefined) {
            attrs.push(`stroke-width="${fmt(item.strokeWidth)}"`);
          }
          if (item.strokeLinejoin !== undefined) {
            attrs.push(`stroke-linejoin="${item.strokeLinejoin}"`);
          }
          if (item.strokeLinecap !== undefined) {
            attrs.push(`stroke-linecap="${item.strokeLinecap}"`);
          }
          if (item.fillOpacity !== undefined) {
            attrs.push(`fill-opacity="${fmt(item.fillOpacity)}"`);
          }
          if (item.strokeOpacity !== undefined) {
            attrs.push(`stroke-opacity="${fmt(item.strokeOpacity)}"`);
          }
          parts.push(`<path ${attrs.join(' ')}/>`);
        },
      }),
    );
  }

  parts.push('</svg>');
  return parts.join('');
}
