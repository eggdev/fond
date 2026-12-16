import { makeToastBus } from '@repo/design-system/ui/toast-bus';
import type {
  ToastInput,
  ToastPromiseInput,
  ToasterToast,
  ToastTone,
} from '@repo/design-system/ui/toast-options';

/** What the store tells each Toaster: a toast to add or update, or a dismissal. */
export type ToastEvent =
  | { readonly kind: 'add'; readonly toast: ToasterToast }
  | { readonly kind: 'update'; readonly toast: Partial<ToasterToast> & { readonly id: string } }
  | { readonly kind: 'dismiss'; readonly id: string | undefined };

export const toastBus = makeToastBus<ToastEvent>();

let count = 0;
function nextId() {
  count = (count + 1) % Number.MAX_VALUE;
  return count.toString();
}

export const dismissToast = (id?: string) => {
  toastBus.publish({ kind: 'dismiss', id });
};

/**
 * shadcn's `toast`: show a toast, and get back its `id`, a `dismiss` and an
 * `update`. The state of the toasts lives in the Toaster; this only tells it.
 */
function show<H = never, P = never>(props: ToastInput<H, P>) {
  const id = nextId();
  const dismiss = () => dismissToast(id);
  const update = (next: Partial<ToastInput<H, P>>) =>
    toastBus.publish({ kind: 'update', toast: { ...next, id } });
  toastBus.publish({
    kind: 'add',
    toast: {
      ...props,
      id,
      open: true,
      onOpenChange: (open) => {
        if (!open) {
          dismiss();
        }
      },
    },
  });
  return { id, dismiss, update };
}

/** A toast of one tone, as Sonner's `toast.success(...)` and the others raise it. */
const toned =
  (tone: ToastTone) =>
  <H = never, P = never>(props: ToastInput<H, P>) =>
    show<H, P>({ ...props, tone, ...(tone === 'loading' ? { duration: Infinity } : {}) });

/**
 * Replaces the loading toast with the success or the error toast once the
 * task settles. The result is a toast of its own, so it shows even when the
 * user closed the loading toast or a newer toast pushed it out of the stack.
 */
async function settleToast<T, H, P>(
  task: Promise<T>,
  messages: ToastPromiseInput<T, H, P>,
  shown: ReturnType<typeof show<H, P>>,
  replaced: (result: ReturnType<typeof show<H, P>>) => void,
) {
  const settle = (tone: ToastTone, next: ToastInput<H, P>) => {
    shown.dismiss();
    replaced(show<H, P>({ ...next, tone }));
  };
  try {
    const value = await task;
    settle(
      'success',
      typeof messages.success === 'function' ? messages.success(value) : messages.success,
    );
  } catch (error: unknown) {
    settle('error', typeof messages.error === 'function' ? messages.error(error) : messages.error);
  }
}

/**
 * A loading toast that becomes the success or the error toast once the
 * promise settles, as Sonner's `toast.promise`. It hands back the task, and
 * `settled`, which resolves once the toast shows the result. Its `id`,
 * `dismiss` and `update` follow the toast on screen: the loading one, then
 * the result.
 */
function promise<T, H = never, P = never>(task: Promise<T>, messages: ToastPromiseInput<T, H, P>) {
  let current = toned('loading')<H, P>(messages.loading);
  const settled = settleToast(task, messages, current, (result) => {
    current = result;
  });
  return {
    get id() {
      return current.id;
    },
    dismiss: () => current.dismiss(),
    update: (next: Partial<ToastInput<H, P>>) => current.update(next),
    result: task,
    settled,
  };
}

/**
 * shadcn's `toast`, with Sonner's tones: `toast(input)`, `toast.success`,
 * `toast.info`, `toast.warning`, `toast.error`, `toast.loading` and
 * `toast.promise`. Each returns the toast's `id`, a `dismiss` and an `update`.
 */
export const toast = Object.assign(show, {
  success: toned('success'),
  info: toned('info'),
  warning: toned('warning'),
  error: toned('error'),
  loading: toned('loading'),
  promise,
});

/** shadcn's `useToast()`: `toast` and `dismiss`. The toasts themselves are the Toaster's. */
export const useToast = () => ({ toast, dismiss: dismissToast });
