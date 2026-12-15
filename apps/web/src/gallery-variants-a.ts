import { accordion } from '@repo/design-system/ui/web/accordion';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { progress } from '@repo/design-system/ui/web/progress';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Info, Mail, Search, TriangleAlert } from 'lucide';

const layout = stylex.create({
  // Each demo sits in a 344px box on the surface, as the source does.
  box: {
    display: 'flex',
    width: 344,
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: 16,
    paddingBlock: 24,
    backgroundColor: 'var(--surface)',
    color: 'var(--fg)',
  },
  column: { display: 'flex', flexDirection: 'column', width: '100%', gap: 8 },
  list: { display: 'flex', flexDirection: 'column', width: '100%' },
  stack: { display: 'flex', flexDirection: 'column', width: '100%', gap: 12 },
  flow: { display: 'contents' },
  wrap: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  dot: {
    flexShrink: 0,
    width: 6,
    height: 6,
    borderRadius: 'var(--radius-pill)',
    backgroundColor: 'currentColor',
  },
  label: {
    marginBottom: 6,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--fg-muted)',
  },
  field: { position: 'relative' },
  leading: {
    pointerEvents: 'none',
    position: 'absolute',
    left: 12,
    top: '50%',
    zIndex: 10,
    transform: 'translateY(-50%)',
    color: 'var(--fg-muted)',
  },
});

const bordered = [
  ['shipping', 'Free shipping?', 'On orders over $50.'],
  ['returns', 'Return policy?', '30-day returns, no questions asked.'],
] as const;

const flush = [
  ['included', "What's included?", 'Full access to all features and updates.'],
  ['cancel', 'Cancel anytime?', 'Yes, no lock-in contracts.'],
  ['support', 'Support?', 'Email support on every plan, with priority replies on Pro.'],
] as const;

const dotted = <M>(
  h: Html.H<M>,
  variant: 'success-light' | 'warning-light' | 'error',
  label: string,
) => badge(h, { variant, dot: true, label }).key(label);

export function galleryVariantsA<M>(h: Html.H<M>) {
  const field = (icon: typeof Search, label: string, placeholder: string, type: string) =>
    h.div
      .key(label)
      .class(stylex.props(layout.field).className)
      .children(
        uiIcon(h, {
          icon,
          size: 14,
          strokeWidth: 1.5,
          className: stylex.props(layout.leading).className,
        }),
        input(h, { className: 'pl-8' })
          .attr('type', type)
          .attr('placeholder', placeholder)
          .attr('aria-label', label),
      );
  return {
    'accordion-bordered': () =>
      h.div.class(stylex.props(layout.box).className).children(
        accordion(h, {
          key: 'bordered',
          type: 'single',
          collapsible: true,
          defaultValue: 'shipping',
          variant: 'bordered',
          view: (a) =>
            a
              .root()
              .class(stylex.props(layout.column).className)
              .children(
                bordered.map(([value, title, body]) =>
                  a.item({
                    value,
                    view: (i) =>
                      h.div
                        .class(stylex.props(layout.flow).className)
                        .children(i.trigger().children(title), i.content().children(body)),
                  }),
                ),
              ),
        }),
      ),
    'accordion-flush': () =>
      h.div.class(stylex.props(layout.box).className).children(
        accordion(h, {
          key: 'flush',
          type: 'single',
          collapsible: true,
          defaultValue: 'included',
          variant: 'flush',
          view: (a) =>
            a
              .root()
              .class(stylex.props(layout.list).className)
              .children(
                flush.map(([value, title, body]) =>
                  a.item({
                    value,
                    view: (i) =>
                      h.div
                        .class(stylex.props(layout.flow).className)
                        .children(i.trigger().children(title), i.content().children(body)),
                  }),
                ),
              ),
        }),
      ),
    'alert-with-icons': () =>
      h.div.class(stylex.props(layout.box).className).children(
        h.div.class(stylex.props(layout.column).className).children(
          WebAlert.alert(h, {
            size: 'sm',
            icon: Info,
            iconStrokeWidth: 1.5,
            className: 'bg-surface text-card-fg',
          })
            .key('info')
            .children(
              WebAlert.alertTitle(h, { size: 'sm' }).children('Info'),
              WebAlert.alertDescription(h, { className: 'text-fg-muted' }).children(
                'Your plan renews in 3 days.',
              ),
            ),
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: TriangleAlert,
            iconStrokeWidth: 1.5,
            className: 'bg-surface border-line',
          })
            .key('warning')
            .children(
              WebAlert.alertTitle(h, { size: 'sm' }).children('Warning'),
              WebAlert.alertDescription(h).children('Disk usage is at 92% capacity.'),
            ),
        ),
      ),
    'badge-with-dots': () =>
      h.div
        .class(stylex.props(layout.box).className)
        .children(
          h.div
            .class(stylex.props(layout.wrap).className)
            .children(
              dotted(h, 'success-light', 'Active'),
              dotted(h, 'warning-light', 'Pending'),
              dotted(h, 'error', 'Error'),
            ),
        ),
    'progress-sizes': () =>
      h.div.class(stylex.props(layout.box).className).children(
        h.div.class(stylex.props(layout.stack).className).children(
          ...(
            [
              ['Thin', 'sm', 72],
              ['Default', 'md', 55],
              ['Thick', 'lg', 40],
            ] as const
          ).map(([label, size, value]) =>
            h.div
              .key(label)
              .children(
                h.div.class(stylex.props(layout.label).className).children(label),
                progress(h, { size, value, label }),
              ),
          ),
        ),
      ),
    'input-with-icons': () =>
      h.div
        .class(stylex.props(layout.box).className)
        .children(
          h.div
            .class(stylex.props(layout.column).className)
            .children(
              field(Search, 'Search', 'Search...', 'search'),
              field(Mail, 'Email address', 'Email address', 'email'),
            ),
        ),
  };
}
