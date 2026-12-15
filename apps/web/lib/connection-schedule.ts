import { Effect } from 'effect';

/** Start after a browser paint, or after 500 ms when a background tab cannot paint. */
export function afterFirstPaint(start: () => void): () => void {
  let started = false;
  const once = () => {
    if (!started) {
      started = true;
      start();
    }
  };
  if (document.visibilityState === 'hidden') {
    once();
    return () => {
      started = true;
    };
  }
  let task: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => {
    task = setTimeout(once, 0);
  });
  const deadline = setTimeout(once, 500);
  return () => {
    started = true;
    clearTimeout(deadline);
    clearTimeout(task);
    if (typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(frame);
    }
  };
}

export const connectionReady = Effect.callback<null>((resume) => {
  const cancel = afterFirstPaint(() => resume(Effect.succeed(null)));
  return Effect.sync(cancel);
}).pipe(Effect.asVoid);
