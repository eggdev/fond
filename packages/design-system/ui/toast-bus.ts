/**
 * The channel between plain `toast(...)` calls and the Toaster that draws them.
 * A call has no component to send to, so it publishes an event here and each
 * mounted Toaster follows the channel through a Subscription. The state of the
 * toasts lives in the Toaster's model, not here. Events published while no
 * Toaster is mounted wait, so a toast raised before the first render shows.
 */
export type ToastBus<E> = {
  readonly publish: (event: E) => void;
  readonly subscribe: (listener: (event: E) => void) => () => void;
};

const MAX_WAITING = 100;

export function makeToastBus<E>(): ToastBus<E> {
  const listeners = new Set<(event: E) => void>();
  let waiting: ReadonlyArray<E> = [];
  return {
    publish: (event) => {
      if (listeners.size === 0) {
        waiting = [...waiting, event].slice(-MAX_WAITING);
        return;
      }
      for (const listener of listeners) {
        listener(event);
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      const replay = waiting;
      waiting = [];
      for (const event of replay) {
        listener(event);
      }
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
