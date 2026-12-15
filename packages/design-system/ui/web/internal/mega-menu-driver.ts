import * as MegaMenuSpring from '@repo/design-system/ui/web/internal/mega-menu-spring';
import type { MotionSpec } from '@repo/design-system/ui/web/internal/mega-menu-spring';

/** What a driven element shows: the properties motion's `animate` moves in the mega menu. */
export type Pose = {
  readonly opacity: number;
  readonly x: number;
  readonly y: number;
  readonly rotate: number;
};

export const rest: Pose = { opacity: 1, x: 0, y: 0, rotate: 0 };

const keys = ['opacity', 'x', 'y', 'rotate'] as const;

/**
 * Moves an element between poses with a spring or a tween, a step per frame.
 * The frames write the style themselves, so the element is a step of the
 * motion at any moment, not only at its ends, as motion's own are. At rest it
 * carries no transform. Under reduced motion it jumps.
 */
export function drive(node: HTMLElement, start: Partial<Pose>) {
  let current: Pose = { ...rest, ...start };
  let frame = 0;
  let run = 0;
  const write = () => {
    node.style.opacity = String(current.opacity);
    const still = current.x === 0 && current.y === 0 && current.rotate === 0;
    node.style.transform = still
      ? 'none'
      : `translate(${current.x}px, ${current.y}px) rotate(${current.rotate}deg)`;
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    run += 1;
  };
  const jump = (pose: Partial<Pose>) => {
    stop();
    current = { ...current, ...pose };
    write();
  };
  const to = (target: Partial<Pose>, spec: MotionSpec, delay = 0, done?: () => void) => {
    stop();
    const id = run;
    const from = current;
    const goal = { ...current, ...target };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current = goal;
      write();
      done?.();
      return;
    }
    let began: number | undefined;
    const step = (now: number) => {
      if (id !== run) {
        return;
      }
      began ??= now;
      const { value, finished } = MegaMenuSpring.motionValue(spec, (now - began) / 1000 - delay);
      const next = { ...current };
      for (const key of keys) {
        next[key] = finished ? goal[key] : from[key] + (goal[key] - from[key]) * value;
      }
      current = next;
      write();
      if (finished) {
        done?.();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  write();
  return { to, jump, stop, pose: () => current };
}
