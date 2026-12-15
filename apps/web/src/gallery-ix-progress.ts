import { color, radius, size, space, text } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { ixProgressBar } from '@repo/design-system/ui/web/ix-progress-bar';
import { ixReadingProgress } from '@repo/design-system/ui/web/ix-reading-progress';
import { ixTaskSteps } from '@repo/design-system/ui/web/ix-task-steps';
import { ixValueFlash } from '@repo/design-system/ui/web/ix-value-flash';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[5],
    width: 'calc(var(--spacing) * 105)',
  },
  compactColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    width: 'calc(var(--spacing) * 90)',
  },
  controls: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  reader: {
    height: 'calc(var(--spacing) * 48)',
    overflowY: 'auto',
    borderRadius: radius.surface,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    padding: space[3],
    color: color.fg,
    fontSize: text.label,
    lineHeight: space[5],
  },
  paragraph: {
    margin: 0,
    marginBottom: space[3],
  },
  flashRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
  },
  mutedLabel: {
    color: color.fgMuted,
    fontSize: text.label,
  },
});

const ProgressMessage = UiSchema.TaggedEnum({
  SetValue: { value: Schema.NullOr(Schema.Number) },
});

const ProgressBarDemo = Html.component({
  name: 'GalleryIxProgressBarDemo',
  model: Schema.Struct({ value: Schema.NullOr(Schema.Number) }),
  message: ProgressMessage,
}).make({
  init: () => ({ value: 25 }),
  update: { SetValue: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.div.class(stylex.props(layout.column).className).children(
      ixProgressBar(h, { key: 'main', value: model.value, label: 'Uploading' }),
      ixProgressBar(h, { key: 'fixed', value: 60, label: 'Storage' }),
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: '0%',
          onPress: ProgressMessage.SetValue({ value: 0 }),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: '65%',
          onPress: ProgressMessage.SetValue({ value: 65 }),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: '100%',
          onPress: ProgressMessage.SetValue({ value: 100 }),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Indeterminate',
          onPress: ProgressMessage.SetValue({ value: null }),
        }),
      ),
    ),
});

const paragraphs = globalThis.Array.from(
  { length: 14 },
  (_, index) =>
    `Paragraph ${index + 1}. The quick brown fox jumps over the lazy dog while the reader scrolls through a long passage of text.`,
);

const ReadingMessage = UiSchema.TaggedEnum({
  SetProgress: { progress: Schema.optional(Schema.Number) },
});

const ReadingProgressDemo = Html.component({
  name: 'GalleryIxReadingProgressDemo',
  model: Schema.Struct({ progress: Schema.optional(Schema.Number) }),
  message: ReadingMessage,
}).make({
  init: () => ({}),
  update: {
    SetProgress: (_, { progress }) => (progress === undefined ? {} : { progress }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.column).className).children(
      ixReadingProgress(h, {
        key: 'article',
        scroller: '#ix-reader',
        words: 440,
        progress: model.progress,
      }),
      ixReadingProgress(h, {
        key: 'bare',
        scroller: '#ix-reader',
        label: 'Bare reading progress',
        progress: model.progress,
      }),
      h.div
        .id('ix-reader')
        .attrs({ tabindex: '0', role: 'region', 'aria-label': 'Article' })
        .class(stylex.props(layout.reader).className)
        .children(
          paragraphs.map((copy, index) =>
            h.p.key(String(index)).class(stylex.props(layout.paragraph).className).children(copy),
          ),
        ),
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Start',
          onPress: ReadingMessage.SetProgress({ progress: 0 }),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Halfway',
          onPress: ReadingMessage.SetProgress({ progress: 0.5 }),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Finish',
          onPress: ReadingMessage.SetProgress({ progress: 1 }),
        }),
      ),
    ),
});

const taskStepItems = [
  { id: 'fetch', label: 'Fetch the repository', meta: '1.2s' },
  { id: 'install', label: 'Install dependencies', meta: '8.4s' },
  { id: 'build', label: 'Build the project', meta: '21s' },
  { id: 'test', label: 'Run the test suite' },
  { id: 'deploy', label: 'Deploy to preview' },
] as const;

const TaskStepsMessage = UiSchema.TaggedEnum({
  Advanced: {},
  Failed: {},
  Reset: {},
  ToggledStep: { index: Schema.Number },
});

const TaskStepsDemo = Html.component({
  name: 'GalleryIxTaskStepsDemo',
  model: Schema.Struct({ current: Schema.Number, failed: Schema.Boolean }),
  message: TaskStepsMessage,
}).make({
  init: () => ({ current: 1, failed: false }),
  update: {
    Advanced: ($) =>
      $.evolve({ current: Math.min(taskStepItems.length, $.model.current + 1), failed: false }),
    Failed: ($) => $.evolve({ failed: true }),
    Reset: ($) => $.evolve({ current: 0, failed: false }),
    ToggledStep: ($, { index }) =>
      $.evolve({
        current: index < $.model.current ? index : index + 1,
        failed: false,
      }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.compactColumn).className).children(
      ixTaskSteps(h, {
        key: 'run',
        steps: taskStepItems,
        current: model.current,
        failed: model.failed,
        onToggleStep: (_id, index) => TaskStepsMessage.ToggledStep({ index }),
      }),
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Advance',
          onPress: TaskStepsMessage.Advanced(),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Fail',
          onPress: TaskStepsMessage.Failed(),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Reset',
          onPress: TaskStepsMessage.Reset(),
        }),
      ),
    ),
});

const ValueFlashMessage = UiSchema.TaggedEnum({
  Increase: {},
  Decrease: {},
  Reset: {},
});

const ValueFlashDemo = Html.component({
  name: 'GalleryIxValueFlashDemo',
  model: Schema.Struct({ value: Schema.Number }),
  message: ValueFlashMessage,
}).make({
  init: () => ({ value: 1284 }),
  update: {
    Increase: ($) => $.evolve({ value: $.model.value + 35 }),
    Decrease: ($) => $.evolve({ value: Math.max(0, $.model.value - 331) }),
    Reset: ($) => $.evolve({ value: 1284 }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.compactColumn).className).children(
      h.div.class(stylex.props(layout.flashRow).className).children(
        h.span.class(stylex.props(layout.mutedLabel).className).children('Visitors'),
        ixValueFlash(h, {
          key: 'visitors',
          value: model.value,
          label: 'Visitors',
          hold: 1800,
          format: (value) => value.toLocaleString('en-US'),
        }),
      ),
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: '+35',
          onPress: ValueFlashMessage.Increase(),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: '-331',
          onPress: ValueFlashMessage.Decrease(),
        }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Reset',
          onPress: ValueFlashMessage.Reset(),
        }),
      ),
    ),
});

export function galleryIxProgress<M>(h: Html.H<M>) {
  return {
    'ix-progress-bar': () => ProgressBarDemo(h, { key: 'gallery-ix-progress-bar' }),
    'ix-reading-progress': () => ReadingProgressDemo(h, { key: 'gallery-ix-reading-progress' }),
    'ix-task-steps': () => TaskStepsDemo(h, { key: 'gallery-ix-task-steps' }),
    'ix-value-flash': () => ValueFlashDemo(h, { key: 'gallery-ix-value-flash' }),
  };
}
