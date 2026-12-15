import * as Native from '@effect/ui-native/Native';
import * as GalleryBlockTwoFactorSetup from '@repo/application/ui/gallery-block-two-factor-setup';
import { blockTwoFactorSetup } from '@repo/design-system/ui/native/block-two-factor-setup';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Live = Native.component({
  ...GalleryBlockTwoFactorSetup.twoFactorSample.spec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryBlockTwoFactorSetup.twoFactorSample.state,
  view: (h, model) =>
    blockTwoFactorSetup(h, {
      key: 'two-factor-setup',
      ...GalleryBlockTwoFactorSetup.twoFactorData,
      codeStatus: model.data.codeStatus,
      codeError: model.data.codeError,
      enabled: model.data.enabled,
      enableError: model.data.enableError,
      verifyPending: GalleryBlockTwoFactorSetup.twoFactorSample.pending(
        model,
        (intent) => intent._tag === 'Verify',
      ),
      enablePending: GalleryBlockTwoFactorSetup.twoFactorSample.pending(
        model,
        (intent) => intent._tag === 'Enable',
      ),
      onVerify: (code) =>
        GalleryBlockTwoFactorSetup.twoFactorSample.ask(
          GalleryBlockTwoFactorSetup.TwoFactorIntent.Verify({ code }),
        ),
      onEnable: () =>
        GalleryBlockTwoFactorSetup.twoFactorSample.ask(
          GalleryBlockTwoFactorSetup.TwoFactorIntent.Enable(),
        ),
    }),
});

export function galleryBlockTwoFactorSetup<M>(h: ThemedH<M>) {
  return {
    'block-two-factor-setup': () =>
      Live(h, { key: 'two-factor-live', props: GalleryBlockTwoFactorSetup.twoFactorInitial }),
  };
}
