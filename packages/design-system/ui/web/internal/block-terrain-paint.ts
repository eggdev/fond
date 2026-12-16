import type { Scene } from '@repo/design-system/ui/block-terrain-scene';
import * as BlockTerrainScene from '@repo/design-system/ui/block-terrain-scene';

export type TerrainInk = {
  readonly fg: string;
  readonly muted: string;
  readonly font: string;
  readonly dim: boolean;
};

const trace = (g: CanvasRenderingContext2D, poly: ReadonlyArray<readonly [number, number]>) => {
  g.beginPath();
  for (const [index, [x, y]] of poly.entries()) {
    if (index === 0) {
      g.moveTo(x, y);
    } else {
      g.lineTo(x, y);
    }
  }
  g.closePath();
};

/** Draws a scene: the columns far to near, the outline of the highlighted hour, then the axis labels. */
export function paintTerrain(g: CanvasRenderingContext2D, scene: Scene, ink: TerrainInk) {
  g.lineJoin = 'round';
  for (const face of scene.faces) {
    trace(g, face.poly);
    g.fillStyle = BlockTerrainScene.rgba(face.color);
    g.fill();
  }
  g.strokeStyle = ink.fg;
  for (const { poly, bold } of scene.outlines) {
    g.lineWidth = bold ? 2 : 1.5;
    trace(g, poly);
    g.stroke();
  }
  g.font = ink.font;
  g.fillStyle = ink.muted;
  g.globalAlpha = ink.dim ? 0.4 : 1;
  g.textBaseline = 'middle';
  for (const label of scene.labels) {
    g.textAlign = label.anchor === 'end' ? 'right' : 'center';
    g.fillText(label.text, label.x, label.y);
  }
  g.globalAlpha = 1;
}

/** Resolves a theme color (`var(--fg)`) to a string the canvas accepts. The probe is a detached span. */
export function cssColor(host: Element, value: string): string {
  const probe = document.createElement('span');
  probe.style.color = value;
  probe.style.display = 'none';
  host.append(probe);
  const out = getComputedStyle(probe).color;
  probe.remove();
  return out;
}
