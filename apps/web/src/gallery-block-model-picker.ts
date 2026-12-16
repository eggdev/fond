import * as GalleryBlockModelPicker from '@repo/application/ui/gallery-block-model-picker';
import * as GalleryBlockRetry from '@repo/application/ui/gallery-block-retry';
import { blockModelPicker } from '@repo/design-system/ui/web/block-model-picker';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(GalleryBlockModelPicker.modelPickerSample.spec).make({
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

const failing = GalleryBlockRetry.retrySample('GalleryBlockModelPickerRetry');

/** The models fail to load; Try again loads them. */
const Failing = Html.component(failing.spec).make({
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

export function galleryBlockModelPicker<M>(h: Html.H<M>) {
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
