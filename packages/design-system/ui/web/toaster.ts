import { toast as styles } from '@repo/design-system/ui/styles/toast';
import type {
  ToasterOptions,
  ToasterToast,
  ToastActionSpec,
  ToastParts,
  ToastStoredContent,
} from '@repo/design-system/ui/toast-options';
import * as ToastState from '@repo/design-system/ui/toast-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { toastWeb } from '@repo/design-system/ui/web/internal/toast-motion.stylex';
import { spinner } from '@repo/design-system/ui/web/spinner';
import * as WebToast from '@repo/design-system/ui/web/toast';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide';

type Host = Html.H<typeof ToastState.ToasterMessage.Type>;
type Content = View.Children<typeof ToastState.ToasterMessage.Type, never>[number];
type Div = ReturnType<Host['div']['attr']>;
type Button = ReturnType<Host['button']['attr']>;
type Parts = ToastParts<Div, Button>;

const provider = WebToast.toastProvider();

const isContent = (fn: (h: never) => unknown): fn is (h: Host) => Content =>
  typeof fn === 'function';
const isView = (
  fn: (h: never, toast: never) => unknown,
): fn is (h: Host, toast: Parts) => Content => typeof fn === 'function';

/** A string, or what a view function draws. */
function drawn(h: Host, value: ToastStoredContent): Content {
  if (typeof value === 'function') {
    return isContent(value) ? value(h) : null;
  }
  return value;
}

const present = (value: ToastStoredContent | undefined): value is ToastStoredContent =>
  value !== undefined && value !== '';

const toneIcons = {
  success: CircleCheck,
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
} as const;

/** The icon of a toast's tone, in the tone's color: a spinner while it loads. */
function toneIcon(h: Host, toast: ToasterToast) {
  const { tone } = toast;
  if (tone === undefined) {
    return null;
  }
  return h.span
    .attr('aria-hidden', 'true')
    .class(stylex.props(styles.icon, styles[tone]).className)
    .children(
      tone === 'loading'
        ? spinner(h, { size: 'sm' })
        : icon(h, { icon: toneIcons[tone], size: 16 }),
    );
}

/** The children of one toast: its icon and text, its action and its close button. */
function toastView(h: Host, toast: ToasterToast, t: Parts) {
  const { title, description, action } = toast;
  const text = h.div.class(stylex.props(styles.body).className);
  const button = (spec: ToastActionSpec) =>
    t
      .action({ altText: spec.altText, className: spec.className, onClick: spec.onClick })
      .children(spec.label);
  const actionNode = () => {
    if (action === undefined) {
      return null;
    }
    if (typeof action === 'object') {
      return button(action);
    }
    return isView(action) ? action(h, t) : null;
  };
  const body = text.children(
    present(title) && t.title().children(drawn(h, title)),
    present(description) && t.description().children(drawn(h, description)),
  );
  return [
    toast.tone === undefined
      ? body
      : h.div.class(stylex.props(styles.lead).className).children(toneIcon(h, toast), body),
    actionNode(),
    t.close(),
  ];
}

/** The classes of the toast at `index` of a collapsed stack: the newest in front, two behind. */
function stackClass(index: number, top: boolean) {
  if (index === 0) {
    return stylex.props(toastWeb.inStack, toastWeb.front).className;
  }
  const first = index === 1;
  return stylex.props(
    toastWeb.inStack,
    toastWeb.muted,
    first ? toastWeb.behind1 : toastWeb.behind2,
    top && (first ? toastWeb.behind1Top : toastWeb.behind2Top),
    index > 2 && toastWeb.beyond,
  ).className;
}

const Control = Html.component(ToastState.toasterSpec).make({
  ...ToastState.toasterState,
  view: (h, model) => {
    const { position, expand = false } = h.props;
    const toasts = ToastState.shownToasts(model, h.props.visibleToasts);
    const stacked = !expand && !model.expanded && toasts.length > 1;
    const top = position?.startsWith('top') === true;
    return WebToast.toastViewport(h, {
      className: stylex.props(
        position !== undefined && toastWeb[position],
        stacked && toastWeb.stacked,
        stacked && top && toastWeb.stackedTop,
      ).className,
      children: toasts.map((toast, index) =>
        WebToast.toast(h, provider, {
          key: h.id('toast', toast.id),
          variant: toast.variant,
          className: [toast.className, stacked ? stackClass(index, top) : undefined]
            .filter(Boolean)
            .join(' '),
          duration: toast.duration,
          type: ToastState.toneKind(toast),
          error: toast.tone === 'error',
          open: toast.open,
          onOpenChange: (next) => ToastState.nothing(() => toast.onOpenChange?.(next)),
          onExited: () => ToastState.ToasterMessage.Exited({ id: toast.id }),
          view: (t) => toastView(h, toast, t),
        }),
      ),
    })
      .on('pointerenter', ToastState.ToasterMessage.Expanded({ expanded: true }))
      .on('pointerleave', ToastState.ToasterMessage.Expanded({ expanded: false }))
      .on('focusin', ToastState.ToasterMessage.Expanded({ expanded: true }))
      .on('focusout', ToastState.ToasterMessage.Expanded({ expanded: false }));
  },
});

/** shadcn's `<Toaster />`: it draws the toasts of the store in a viewport, and drops a closed one once its exit ends. */
export function toaster<M>(h: Html.H<M>, options: ToasterOptions = {}) {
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
