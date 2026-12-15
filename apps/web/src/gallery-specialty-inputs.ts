import * as GallerySpecialtyInputs from '@repo/application/ui/gallery-specialty-inputs';
import { numberInput } from '@repo/design-system/ui/web/number-input';
import { passwordInput } from '@repo/design-system/ui/web/password-input';
import { searchInput } from '@repo/design-system/ui/web/search-input';
import { tagInput } from '@repo/design-system/ui/web/tag-input';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: 16, maxWidth: '100%' },
  number: { width: 240 },
  normal: { width: 360 },
  tags: { width: 420 },
  summary: { color: 'var(--fg-muted)', fontSize: 14, lineHeight: '20px' },
});
const Sample = Html.component({
  ...GallerySpecialtyInputs.sampleInputSpec,
  props: Schema.Struct({ kind: GallerySpecialtyInputs.sampleInputSpec.props }),
}).make({
  ...GallerySpecialtyInputs.sampleInputState,
  view: (h, model) => {
    const stack = (size: 'number' | 'normal' | 'tags') =>
      h.div.class(stylex.props(layout.stack, layout[size]).className);
    const summary = h.p.class(stylex.props(layout.summary).className);
    const views = {
      'number-input': () =>
        stack('number').children(
          numberInput(h, {
            value: model.quantity,
            min: 0,
            max: 10,
            onChange: (value) => GallerySpecialtyInputs.sampleInputMessage.NumberChanged({ value }),
            attrs: { 'aria-label': 'Quantity' },
          }),
          numberInput(h, {
            value: 5,
            disabled: true,
            attrs: { 'aria-label': 'Disabled quantity' },
          }),
        ),
      'password-input': () =>
        stack('normal').children(
          passwordInput(h, {
            key: 'password',
            attrs: { placeholder: 'Password', 'aria-label': 'Password' },
          }),
          passwordInput(h, {
            key: 'disabled',
            attrs: { placeholder: 'Disabled', disabled: '', 'aria-label': 'Disabled password' },
          }),
        ),
      'search-input': () =>
        stack('normal').children(
          searchInput(h, {
            value: model.query,
            attrs: { placeholder: 'Search residents', 'aria-label': 'Search residents' },
            onInput: (value) => GallerySpecialtyInputs.sampleInputMessage.Typed({ value }),
            onClear: () => GallerySpecialtyInputs.sampleInputMessage.Typed({ value: '' }),
          }),
          searchInput(h, {
            attrs: {
              placeholder: 'Disabled search',
              disabled: '',
              'aria-label': 'Disabled search',
            },
          }),
        ),
      'tag-input': () =>
        stack('tags').children(
          tagInput(h, {
            key: 'tags',
            value: model.tags,
            onChange: (tags) => GallerySpecialtyInputs.sampleInputMessage.TagsChanged({ tags }),
            attrs: { 'aria-label': 'Tags' },
          }),
          summary.children(`Tags: ${model.tags.join(', ') || 'none'}`),
          tagInput(h, {
            key: 'limited',
            value: model.limited,
            maxTags: 3,
            onChange: (limited) =>
              GallerySpecialtyInputs.sampleInputMessage.LimitedChanged({ limited }),
            placeholder: 'Up to three',
            attrs: { 'aria-label': 'Limited' },
          }),
          tagInput(h, {
            key: 'locked',
            disabled: true,
            value: ['locked'],
            attrs: { 'aria-label': 'Locked' },
          }),
        ),
    };
    return views[h.props.kind]();
  },
});
export function gallerySpecialtyInputs<M>(h: Html.H<M>) {
  return {
    'tag-input': () => Sample(h, { key: 'tag-input', props: { kind: 'tag-input' } }),
    'number-input': () => Sample(h, { key: 'number-input', props: { kind: 'number-input' } }),
    'search-input': () => Sample(h, { key: 'search-input', props: { kind: 'search-input' } }),
    'password-input': () => Sample(h, { key: 'password-input', props: { kind: 'password-input' } }),
  };
}
