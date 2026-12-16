import * as Native from '@effect/ui-native/Native';
import * as GalleryBlockModelPicker from '@repo/application/ui/gallery-block-model-picker';
import * as GalleryBlockRetry from '@repo/application/ui/gallery-block-retry';
import { blockModelPicker } from '@repo/design-system/ui/native/block-model-picker';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { blockStates } from '@/src/gallery-block-states';

const Live = Native.component({
  ...GalleryBlockModelPicker.modelPickerSample.spec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryBlockModelPicker.modelPickerSample.state,
  view: (h, model) =>
    blockModelPicker(h, {
      key: 'model-picker',
      ...GalleryBlockModelPicker.modelPickerData,
      modelId: model.data.modelId,
      effort: model.data.effort,
      pending: GalleryBlockModelPicker.modelPickerSample.pending(model, () => true),
      onModelChange: (id) =>
        GalleryBlockModelPicker.modelPickerSample.ask(
          GalleryBlockModelPicker.ModelPickerIntent.ModelChanged({ id }),
        ),
      onEffortChange: (id) =>
        GalleryBlockModelPicker.modelPickerSample.ask(
          GalleryBlockModelPicker.ModelPickerIntent.EffortChanged({ id }),
        ),
    }),
});

const failing = GalleryBlockRetry.retrySample('NativeGalleryBlockModelPickerRetry');

/** The models fail to load; Try again loads them. */
const Failing = Native.component({ ...failing.spec, reads: Theme.nativeThemeReads }).make({
  ...failing.state,
  view: (h, model) =>
    blockModelPicker(h, {
      ...GalleryBlockModelPicker.modelPickerData,
      ...GalleryBlockRetry.retryState(
        failing,
        model,
        'The models did not load. Check your connection and try again.',
      ),
    }),
});

export function galleryBlockModelPicker<M>(h: ThemedH<M>) {
  return {
    'block-model-picker': () =>
      blockStates(
        h,
        Live(h, { key: 'model-picker-live', props: GalleryBlockModelPicker.modelPickerInitial }),
        blockModelPicker(h, {
          key: 'model-picker-loading',
          ...GalleryBlockModelPicker.modelPickerData,
          status: 'loading',
        }),
        Failing(h, { key: 'model-picker-error', props: GalleryBlockRetry.retryInitial }),
        blockModelPicker(h, {
          key: 'model-picker-empty',
          ...GalleryBlockModelPicker.modelPickerData,
          models: [],
        }),
      ),
  };
}
