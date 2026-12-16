import * as Auth from '@features/auth/model/auth';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { screen } from '@repo/design-system/ui/native/screen';
import { scrollArea } from '@repo/design-system/ui/native/scroll-area';
import { text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';

type AuthH = ThemedH<typeof Auth.AuthMessage.Type>;

/** Signed-in status card rendered by native AuthScreen with a direct Continue to Today action. */
export function signedInNativeView(
  h: AuthH,
  signedInEmail: string,
  busy: boolean,
  signOutBusy: boolean,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  return screen(h).children(
    scrollArea(h).children(
      h.view
        .style({
          gap: space * 4,
          padding: space * 5,
          paddingTop: space * 8,
        })
        .children(
          NativeCard.card(h).children(
            NativeCard.cardHeader(h).children(
              Typography.h1(h).children('Signed in'),
              NativeCard.cardDescription(h).children('Your session syncs changes across devices.'),
            ),
            NativeCard.cardContent(h).children(
              h.view.style({ gap: space * 4 }).children(
                h.view
                  .style({ gap: space })
                  .children(
                    Typography.muted(h).children('Account'),
                    text(h).children(signedInEmail),
                  ),
                button(h, {
                  label: 'Continue to Today',
                  variant: 'primary',
                  disabled: busy,
                  onPress: Auth.AuthMessage.ClickedContinue(),
                }),
                button(h, {
                  label: 'Sign out',
                  variant: 'secondary',
                  disabled: busy,
                  loading: signOutBusy,
                  loadingLabel: 'Signing out…',
                  onPress: Auth.AuthMessage.ClickedSignOut(),
                }),
              ),
            ),
          ),
        ),
    ),
  );
}
