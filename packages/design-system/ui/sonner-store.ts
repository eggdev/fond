import type {
  SonnerContent,
  SonnerData,
  SonnerId,
  SonnerPromiseData,
  SonnerToast,
  SonnerType,
} from '@repo/design-system/ui/sonner-options';
import { makeToastBus } from '@repo/design-system/ui/toast-bus';

/** What the store tells each Toaster: a toast to show or merge by id, or a dismissal. */
export type SonnerEvent =
  | { readonly kind: 'publish'; readonly toast: SonnerToast }
  | { readonly kind: 'dismiss'; readonly id: SonnerId | undefined };

export const sonnerBus = makeToastBus<SonnerEvent>();

let counter = 1;
const nextId = (data?: { readonly id?: SonnerId | undefined }): SonnerId =>
  typeof data?.id === 'number' || (typeof data?.id === 'string' && data.id.length > 0)
    ? data.id
    : counter++;

type Create<H> = SonnerData<H> & {
  readonly message?: SonnerContent<H> | undefined;
  readonly jsx?: SonnerContent<H> | undefined;
  readonly type?: SonnerType | undefined;
  readonly promise?: boolean | undefined;
};

function create<H>(data: Create<H>): SonnerId {
  const { message: title, ...rest } = data;
  const id = nextId(data);
  sonnerBus.publish({
    kind: 'publish',
    toast: { ...rest, title, dismissible: data.dismissible ?? true, id },
  });
  return id;
}

const dismiss = (id?: SonnerId | null) => {
  sonnerBus.publish({ kind: 'dismiss', id: id ?? undefined });
  return id ?? undefined;
};

function message<H = never>(text: SonnerContent<H>, data?: SonnerData<H>) {
  return create<H>({ ...data, message: text, type: undefined });
}
const typed =
  (type: SonnerType) =>
  <H = never>(text: SonnerContent<H>, data?: SonnerData<H>) =>
    create<H>({ ...data, type, message: text });

/** A toast drawn by `jsx(id)` alone. It has no type, so it resets the type of the toast it replaces. */
function custom<H = never>(jsx: (id: SonnerId) => SonnerContent<H>, data?: SonnerData<H>) {
  const id = nextId(data);
  return create<H>({ ...data, jsx: jsx(id), id, type: undefined, message: undefined });
}

const isHttpResponse = (
  value: unknown,
): value is { readonly ok: boolean; readonly status: number } =>
  typeof value === 'object' &&
  value !== null &&
  'ok' in value &&
  typeof value.ok === 'boolean' &&
  'status' in value &&
  typeof value.status === 'number';

type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: unknown };
type Settled<H> = string | (SonnerData<H> & { readonly message: string }) | undefined;

function promise<T, H = never>(
  source: Promise<T> | (() => Promise<T>),
  data: SonnerPromiseData<T, H>,
) {
  const { loading, success, error: onError, description, finally: done, ...rest } = data;
  let id: SonnerId | undefined =
    loading === undefined
      ? undefined
      : create<H>({
          ...rest,
          promise: true,
          type: 'loading',
          message: loading,
          description: typeof description === 'function' ? undefined : description,
        });
  let shouldDismiss = id !== undefined;
  const finish = async (kind: 'success' | 'error', settled: Settled<H>, value: unknown) => {
    shouldDismiss = false;
    const text = typeof description === 'function' ? await description(value) : description;
    const result = typeof settled === 'object' ? settled : { message: settled };
    create<H>({ ...rest, id, type: kind, description: text, ...result });
  };
  const fail = async (failure: unknown) => {
    if (onError !== undefined) {
      await finish(
        'error',
        typeof onError === 'function' ? await onError(failure) : onError,
        failure,
      );
    }
  };
  const settle = async (): Promise<Outcome<T>> => {
    let outcome: Outcome<T>;
    try {
      const response = await (typeof source === 'function' ? source() : source);
      outcome = { ok: true, value: response };
      if (isHttpResponse(response) && !response.ok) {
        await fail(`HTTP error! status: ${response.status}`);
      } else if (response instanceof Error) {
        await fail(response);
      } else if (success !== undefined) {
        await finish(
          'success',
          typeof success === 'function' ? await success(response) : success,
          response,
        );
      }
    } catch (error: unknown) {
      outcome = { ok: false, error };
      await fail(error);
    } finally {
      if (shouldDismiss) {
        // Still loading, and so for good: dismiss it.
        dismiss(id);
        id = undefined;
      }
      done?.();
    }
    return outcome;
  };
  const running = settle();
  const unwrap = async () => {
    const outcome = await running;
    if (outcome.ok) {
      return outcome.value;
    }
    throw outcome.error;
  };
  return { id, unwrap };
}

/** Sonner's `toast`: the call, and `success`, `error`, `promise`, `dismiss` and the rest. */
export const toast = Object.assign(message, {
  message,
  success: typed('success'),
  info: typed('info'),
  warning: typed('warning'),
  error: typed('error'),
  loading: typed('loading'),
  custom,
  promise,
  dismiss,
});
