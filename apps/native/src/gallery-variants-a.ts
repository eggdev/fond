import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { accordion as uiAccordion } from '@repo/design-system/ui/native/accordion';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { accordionText } from '@repo/design-system/ui/native/internal/accordion-text';
import { progress } from '@repo/design-system/ui/native/progress';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Info, Mail, Search, TriangleAlert } from 'lucide';

const bordered = [
  ['shipping', 'Free shipping?', 'On orders over $50.'],
  ['returns', 'Return policy?', '30-day returns, no questions asked.'],
] as const;

const flush = [
  ['included', "What's included?", 'Full access to all features and updates.'],
  ['cancel', 'Cancel anytime?', 'Yes, no lock-in contracts.'],
  ['support', 'Support?', 'Email support on every plan, with priority replies on Pro.'],
] as const;

export function galleryVariantsA<M>(h: ThemedH<M>) {
  const t = h.reads.theme;
  // The same 344-point box and surface as the web demos, with a touch-sized gutter.
  const box = () =>
    h.view.style({
      width: 344,
      maxWidth: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      paddingVertical: 24,
      backgroundColor: t.surface,
    });
  const column = (gap: number) => h.view.style({ width: '100%', gap });

  const accordion = (
    key: string,
    variant: 'bordered' | 'flush',
    defaultValue: string,
    rows: ReadonlyArray<readonly [string, string, string]>,
  ) =>
    box().children(
      uiAccordion(h, {
        key,
        type: 'single',
        collapsible: true,
        defaultValue,
        variant,
        view: (a) =>
          a
            .root()
            .style({ width: '100%', gap: variant === 'bordered' ? 8 : 0 })
            .children(
              rows.map(([value, title, body]) =>
                a.item({
                  value,
                  view: (i) =>
                    h.view.children(
                      i
                        .trigger()
                        .prop('accessibilityLabel', title)
                        .children(
                          h.text.style(accordionText(t, variant, 'trigger')).children(title),
                        ),
                      i
                        .content()
                        .children(h.text.style(accordionText(t, variant, 'body')).children(body)),
                    ),
                }),
              ),
            ),
      }),
    );

  const field = (
    icon: typeof Search,
    label: string,
    placeholder: string,
    keyboardType: 'default' | 'email-address',
  ) =>
    h.view
      .key(label)
      .style({ width: '100%', height: 36 })
      .children(
        h.view
          .prop('pointerEvents', 'none')
          .style({ position: 'absolute', left: 12, top: 11, zIndex: 1 })
          .children(uiIcon(h, { icon, size: 14, strokeWidth: 1.5, color: t.fgMuted })),
        input(h)
          .style({ paddingLeft: 32 })
          .prop('keyboardType', keyboardType)
          .prop('accessibilityLabel', label)
          .placeholder(placeholder),
      );

  return {
    'accordion-bordered': () => accordion('bordered', 'bordered', 'shipping', bordered),
    'accordion-flush': () => accordion('flush', 'flush', 'included', flush),
    'alert-with-icons': () =>
      box().children(
        column(8).children(
          NativeAlert.alert(h, { size: 'sm', icon: Info, iconStrokeWidth: 1.5 })
            .key('info')
            .style({ backgroundColor: t.surface })
            .children(
              NativeAlert.alertTitle(h, { size: 'sm' }).children('Info'),
              NativeAlert.alertDescription(h)
                .style({ color: t.fgMuted })
                .children('Your plan renews in 3 days.'),
            ),
          NativeAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: TriangleAlert,
            iconStrokeWidth: 1.5,
          })
            .key('warning')
            .style({ backgroundColor: t.surface, borderColor: t.line })
            .children(
              NativeAlert.alertTitle(h, { size: 'sm' }).children('Warning'),
              NativeAlert.alertDescription(h).children('Disk usage is at 92% capacity.'),
            ),
        ),
      ),
    'badge-with-dots': () =>
      box().children(
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 })
          .children(
            badge(h, { variant: 'success-light', dot: true, label: 'Active' }).key('Active'),
            badge(h, { variant: 'warning-light', dot: true, label: 'Pending' }).key('Pending'),
            badge(h, { variant: 'error', dot: true, label: 'Error' }).key('Error'),
          ),
      ),
    'progress-sizes': () =>
      box().children(
        column(12).children(
          ...(
            [
              ['Thin', 'sm', 72],
              ['Default', 'md', 55],
              ['Thick', 'lg', 40],
            ] as const
          ).map(([label, size, value]) =>
            h.view.key(label).children(
              h.text
                .style({
                  marginBottom: 6,
                  fontSize: NativeTokens.nativeMetrics.spacing * 3,
                  lineHeight: NativeTokens.nativeMetrics.spacing * 4,
                  color: t.fgMuted,
                })
                .children(label),
              progress(h, { size, value, label }),
            ),
          ),
        ),
      ),
    'input-with-icons': () =>
      box().children(
        column(8).children(
          field(Search, 'Search', 'Search...', 'default'),
          field(Mail, 'Email address', 'Email address', 'email-address'),
        ),
      ),
  };
}
