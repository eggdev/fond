import * as GalleryBlockMagicLink from '@repo/application/ui/gallery-block-magic-link';
import * as MagicLink from '@repo/design-system/fixtures/magic-link';
import { blockMagicLink } from '@repo/design-system/ui/web/block-magic-link';
import { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const Live = Html.component(GalleryBlockMagicLink.magicLinkSample.spec).make({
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

export function galleryBlockMagicLink<M>(h: Html.H<M>) {
  return {
    'block-magic-link': () =>
      blockFrame(h).children(
        Live(h, { key: 'magic-link-live', props: GalleryBlockMagicLink.magicLinkInitial }),
      ),
  };
}
