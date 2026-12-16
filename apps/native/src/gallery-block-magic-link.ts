import * as Native from '@effect/ui-native/Native';
import * as GalleryBlockMagicLink from '@repo/application/ui/gallery-block-magic-link';
import * as MagicLink from '@repo/design-system/fixtures/magic-link';
import { blockMagicLink } from '@repo/design-system/ui/native/block-magic-link';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Live = Native.component({
  ...GalleryBlockMagicLink.magicLinkSample.spec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryBlockMagicLink.magicLinkSample.state,
  view: (h, model) => {
    const { data } = model;
    return blockMagicLink(h, {
      key: 'magic-link',
      subject: MagicLink.MAGIC_LINK_SUBJECT,
      legal: MagicLink.MAGIC_LINK_LEGAL,
      ...(data.sentTo === null ? {} : { sentTo: data.sentTo }),
      resendInSeconds: data.resendIn,
      error: data.error,
      notice: data.notice,
      done: data.done,
      pending: GalleryBlockMagicLink.magicLinkPendingOf(model),
      onSubmit: (email) =>
        GalleryBlockMagicLink.magicLinkSample.ask(
          GalleryBlockMagicLink.MagicLinkIntent.Submit({ email }),
        ),
      onResend: (email) =>
        GalleryBlockMagicLink.magicLinkSample.ask(
          GalleryBlockMagicLink.MagicLinkIntent.Resend({ email }),
        ),
      onChangeEmail: () =>
        GalleryBlockMagicLink.magicLinkSample.ask(
          GalleryBlockMagicLink.MagicLinkIntent.ChangeEmail(),
        ),
      onWorkAccount: () =>
        GalleryBlockMagicLink.magicLinkSample.ask(
          GalleryBlockMagicLink.MagicLinkIntent.SignIn({ via: 'workAccount' }),
        ),
      onSso: () =>
        GalleryBlockMagicLink.magicLinkSample.ask(
          GalleryBlockMagicLink.MagicLinkIntent.SignIn({ via: 'sso' }),
        ),
    });
  },
});

export function galleryBlockMagicLink<M>(h: ThemedH<M>) {
  return {
    'block-magic-link': () =>
      Live(h, { key: 'magic-link-live', props: GalleryBlockMagicLink.magicLinkInitial }),
  };
}
