import * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { toast as toastStyles } from '@repo/design-system/ui/native/styles/toast';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as NativeToast from '@repo/design-system/ui/native/toast';
import type {
  ToasterOptions,
  ToasterToast,
  ToastActionSpec,
  ToastParts,
  ToastStoredContent,
} from '@repo/design-system/ui/toast-options';
import * as ToastState from '@repo/design-system/ui/toast-state';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide';

type Host = ThemedH<typeof ToastState.ToasterMessage.Type>;
type Content = Native.NoTextInput<typeof ToastState.ToasterMessage.Type>;
type Box = Native.ViewElement<
  typeof ToastState.ToasterMessage.Type,
  never,
  Native.ViewEvents,
  'view'
>;
type Text = Native.TextElement<
  typeof ToastState.ToasterMessage.Type,
  never,
  Native.TextEvents,
  'text'
>;
type Parts = ToastParts<Text, Box>;

const provider = NativeToast.toastProvider();

const isContent = (fn: (h: never) => unknown): fn is (h: Host) => Content =>
  typeof fn === 'function';
const isView = (
  fn: (h: never, toast: never) => unknown,
): fn is (h: Host, toast: Parts) => Content => typeof fn === 'function';

const present = (value: ToastStoredContent | undefined): value is ToastStoredContent =>
  value !== undefined && value !== '';

const toneIcons = {
  success: CircleCheck,
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
} as const;

/** The children of one toast: its text, its action and its close button. */
function toastView(h: Host, toast: ToasterToast, t: Parts) {
  const styles = toastStyles(h.reads.theme);
  const { title, description, action } = toast;
  const destructive = toast.variant === 'destructive';
  const tone = destructive ? styles.destructive.text : styles.card.text;
  // A string is a text of the toast's own; a view function draws what it likes.
  const drawn = (value: ToastStoredContent, text: Text): Content => {
    if (typeof value === 'function') {
      return isContent(value) ? value(h) : null;
    }
    return text.children(value);
  };
  const button = (spec: ToastActionSpec) =>
    t
      .action({ altText: spec.altText, onClick: spec.onClick })
      .children(h.text.style({ ...styles.action.text, color: tone.color }).children(spec.label));
  const actionNode = () => {
    if (action === undefined) {
      return null;
    }
    if (typeof action === 'object') {
      return button(action);
    }
    return isView(action) ? action(h, t) : null;
  };
  const body = h.view
    .style(styles.body.view)
    .children(
      present(title) && drawn(title, t.title()),
      present(description) && drawn(description, t.description()),
    );
  const { tone: kind } = toast;
  return [
    kind === undefined
      ? body
      : h.view.style(styles.lead.view).children(
          h.view
            .prop('accessibilityElementsHidden', true)
            .prop('importantForAccessibility', 'no-hide-descendants')
            .style(styles.icon.view)
            .children(
              kind === 'loading'
                ? spinner(h, { size: 'sm' })
                : icon(h, { icon: toneIcons[kind], size: 16, color: styles[kind].text.color }),
            ),
          body,
        ),
    actionNode(),
    t.close(),
  ];
}

/** The viewport's place for a `position`: native has no responsive placement, so the top is the default. */
const placements = {
  'top-left': { top: 0, bottom: undefined, left: 0, right: undefined },
  'top-center': { top: 0, bottom: undefined, left: 0, right: 0, marginHorizontal: 'auto' },
  'top-right': { top: 0, bottom: undefined, left: undefined, right: 0 },
  'bottom-left': { top: undefined, bottom: 0, left: 0, right: undefined, flexDirection: 'column' },
  'bottom-center': {
    top: undefined,
    bottom: 0,
    left: 0,
    right: 0,
    marginHorizontal: 'auto',
    flexDirection: 'column',
  },
  'bottom-right': { top: undefined, bottom: 0, left: undefined, right: 0, flexDirection: 'column' },
} as const;

const Control = Native.component({ ...ToastState.toasterSpec, reads: Theme.nativeThemeReads }).make(
  {
    ...ToastState.toasterState,
    view: (h, model) => {
      const viewport = NativeToast.toastViewport(h, {
        children: ToastState.shownToasts(model, h.props.visibleToasts).map((toast) =>
          NativeToast.toast(h, provider, {
            key: h.id('toast', toast.id),
            variant: toast.variant,
            className: toast.className,
            duration: toast.duration,
            type: ToastState.toneKind(toast),
            error: toast.tone === 'error',
            open: toast.open,
            onOpenChange: (next) => ToastState.nothing(() => toast.onOpenChange?.(next)),
            onExited: () => ToastState.ToasterMessage.Exited({ id: toast.id }),
            view: (t) => toastView(h, toast, t),
          }),
        ),
      });
      return h.props.position === undefined
        ? viewport
        : viewport.style(placements[h.props.position]);
    },
  },
);

/** shadcn's `<Toaster />`: it draws the toasts of the store in a viewport, and drops a closed one once its exit ends. */
export function toaster<M>(h: ThemedH<M>, options: ToasterOptions = {}) {
  return Control(h, {
    key: options.key,
    props: {
      position: options.position,
      visibleToasts: options.visibleToasts,
      expand: options.expand,
    },
  });
}

/** The host a toast's views draw with, and the parts they get. */
export type ToasterHost = Host;
export type ToasterParts = Parts;
