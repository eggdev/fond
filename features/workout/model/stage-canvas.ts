import type { MotionClip } from '@repo/workout/types/mannequin-core';
import type { ScreenCalloutLeader } from '@repo/workout/ui/art-stage-mesh-props';
import type { MovementPhaseSnapshot } from '@repo/workout/ui/art-stage-motion';
import type { Effect } from 'effect';
import { Stream } from 'effect';

export function formReadout(
  clip: Pick<MotionClip, 'playback' | 'ride'>,
  phase: MovementPhaseSnapshot | null,
  { paused, reduced }: { readonly paused: boolean; readonly reduced: boolean },
) {
  if (!phase) {
    return { text: 'Changing movement…', progress: 0 };
  }
  const hold = clip.playback === 'hold';
  let cue = `${phase.phaseLabel} · ${phase.breathCue}`;
  if (paused) {
    cue = 'Paused';
  } else if (reduced) {
    cue = 'Still form';
  } else if (hold) {
    cue = 'Settle into pose · Breathe steadily';
  } else if (clip.ride) {
    cue = 'Pedal cycle · Breathe steadily';
  }
  const { feelLabel } = phase.muscles;
  const feel = feelLabel === 'Feel: Postural brace' ? 'No muscle cue' : feelLabel;
  return { text: `${feel} · ${cue}`, progress: reduced ? 0 : phase.repProgress };
}

/** Each new selection interrupts the previous load, including any outstanding retry. */
export function followSelection<A, R>(
  retry: EventTarget | null | undefined,
  changes: Stream.Stream<A>,
  load: (selection: A) => Effect.Effect<void, never, R>,
) {
  const requests = retry
    ? Stream.fromEventListener(retry, 'click').pipe(Stream.prepend([null]))
    : Stream.make(null);
  return changes.pipe(
    Stream.switchMap((selection) => requests.pipe(Stream.mapEffect(() => load(selection)))),
    Stream.runDrain,
  );
}

export function show(node: HTMLCanvasElement, state: 'loading' | 'ready' | 'error') {
  const root = node.closest('[data-art-stage-root]') ?? node.parentElement;
  node.style.visibility = state === 'ready' ? '' : 'hidden';
  root?.querySelector('[data-stage-spinner]')?.toggleAttribute('hidden', state !== 'loading');
  root?.querySelector('[data-stage-error]')?.toggleAttribute('hidden', state !== 'error');
  if (state !== 'ready') {
    root?.querySelector('[data-stage-fallback]')?.setAttribute('hidden', '');
    const label = root?.querySelector('[data-stage-telemetry-line]');
    if (label) {
      label.textContent = '';
    }
    const fill = root?.querySelector<HTMLElement>('[data-stage-phase-fill]');
    if (fill) {
      fill.style.transform = 'scaleX(0)';
    }
    delete node.dataset['stageRenderer'];
  }
}

export function resize(node: HTMLCanvasElement, dpr: number) {
  const rect = node.getBoundingClientRect();
  const width = Math.max(240, Math.round(rect.width || 360));
  const height = Math.max(200, Math.round(rect.height || 300));
  const pixelW = Math.round(width * dpr);
  const pixelH = Math.round(height * dpr);
  if (node.width !== pixelW || node.height !== pixelH) {
    node.width = pixelW;
    node.height = pixelH;
  }
  return { width, height };
}

export function isReducedMotion(win: Window | null | undefined): boolean {
  return win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

export function observe(
  node: HTMLCanvasElement,
  {
    onChange,
    rotate,
  }: {
    onChange: (state: { visible: boolean; reduced: boolean }) => void;
    rotate: (degrees: number) => void;
  },
) {
  const doc = node.ownerDocument;
  const reduced = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
  let inView = true;
  const restart = () =>
    onChange({ visible: inView && !doc.hidden, reduced: reduced?.matches === true });
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      rotate(event.key === 'ArrowLeft' ? -15 : 15);
    }
  };
  const visibility =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          if (entry && entry.isIntersecting !== inView) {
            inView = entry.isIntersecting;
            restart();
          }
        })
      : null;
  const size = typeof ResizeObserver === 'function' ? new ResizeObserver(restart) : null;
  size?.observe(node);
  // A phone can still show the cues after the canvas itself scrolls offscreen.
  visibility?.observe(node.closest('[data-art-stage-root]') ?? node);
  node.addEventListener('keydown', onKeyDown);
  doc.addEventListener('visibilitychange', restart);
  reduced?.addEventListener('change', restart);

  restart();
  return () => {
    visibility?.disconnect();
    size?.disconnect();
    node.removeEventListener('keydown', onKeyDown);
    doc.removeEventListener('visibilitychange', restart);
    reduced?.removeEventListener('change', restart);
  };
}

export function syncCalloutLeader(
  stageRoot: Element | null | undefined,
  leader: ScreenCalloutLeader | null,
) {
  const wrap = stageRoot?.querySelector<HTMLElement>('[data-stage-callout-wrap]');
  const line = stageRoot?.querySelector<SVGPathElement>('[data-stage-callout-line]');
  const dot = stageRoot?.querySelector<SVGCircleElement>('[data-stage-callout-dot]');
  const label = stageRoot?.querySelector<HTMLElement>('[data-stage-callout-label]');
  if (!wrap || !line || !dot || !label) {
    return;
  }
  if (!leader) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  const ax = leader.anchorX.toFixed(1);
  const ay = leader.anchorY.toFixed(1);
  const ex = leader.elbowX.toFixed(1);
  const ey = leader.elbowY.toFixed(1);
  const endX = leader.endX.toFixed(1);
  line.setAttribute('d', `M ${ax} ${ay} L ${ex} ${ey} L ${endX} ${ey}`);
  dot.setAttribute('cx', ax);
  dot.setAttribute('cy', ay);
  if (label.textContent !== leader.label) {
    label.textContent = leader.label;
  }
  label.style.transform = `translate3d(${leader.labelX.toFixed(1)}px, ${leader.labelY.toFixed(1)}px, 0)`;
}
