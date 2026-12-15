import type { PickedFile } from '@repo/design-system/ui/file-input-options';
import { Context, Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const pickedFile = Schema.declare(
  (value): value is PickedFile =>
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'size' in value &&
    typeof value.size === 'number',
);
const filePicker = Schema.declare(
  (value): value is () => Promise<ReadonlyArray<PickedFile>> => typeof value === 'function',
);

/** State and messages shared by the web and native file inputs. */
export const FileMessage = UiSchema.TaggedEnum({
  DraggedOver: {},
  DragLeft: {},
  /** Native: the zone was pressed, so the device's picker opens. */
  Pressed: {},
  /** The picker closed without files. */
  Cancelled: {},
  Added: { files: Schema.Array(pickedFile) },
  Removed: { index: Schema.Number },
});
const FileEvents = UiSchema.TaggedEnum({ Changed: { files: Schema.Array(pickedFile) } });
export const fileInputSpec = {
  name: 'DesignSystemFileInput',
  props: Schema.Struct({
    accept: Schema.optional(Schema.String),
    multiple: Schema.Boolean,
    disabled: Schema.Boolean,
    /** The prompt in the drop area. */
    prompt: Schema.String,
    /** In bytes. */
    maxSize: Schema.optional(Schema.Number),
    className: Schema.optional(Schema.String),
    attrs: Schema.Record(Schema.String, Schema.String),
    pickFiles: Schema.optional(filePicker),
  }),
  model: Schema.Struct({ isDragging: Schema.Boolean, files: Schema.Array(pickedFile) }),
  message: FileMessage,
  events: FileEvents,
} as const;

/** The application supplies its device's file picker when a native file input has no `pickFiles` of its own. */
export const DeviceFilePicker = Context.Reference<() => Promise<ReadonlyArray<PickedFile>>>(
  'clutch/DeviceFilePicker',
  { defaultValue: () => () => Promise.reject(new Error('No device file picker is available')) },
);
const pickFiles = Command.make(
  'PickFiles',
  { args: { pick: Schema.optional(filePicker) } },
  ({ pick }) =>
    DeviceFilePicker.pipe(
      Effect.flatMap((device) => Effect.tryPromise(() => (pick ?? device)())),
      Effect.match({
        onFailure: () => FileMessage.Cancelled(),
        onSuccess: (files) => FileMessage.Added({ files }),
      }),
    ),
);

type Update = Component.Update<
  typeof fileInputSpec.model.Type,
  typeof FileMessage.Type,
  typeof FileEvents.Type,
  typeof fileInputSpec.props.Type
>;
export const fileInputState = {
  init: () => ({ isDragging: false, files: [] }),
  update: ($: Update, m: typeof FileMessage.Type) => {
    const { model, props } = $;
    if (m._tag === 'DraggedOver') {
      return model.isDragging ? model : $.evolve({ isDragging: true });
    }
    if (m._tag === 'DragLeft') {
      return model.isDragging ? $.evolve({ isDragging: false }) : model;
    }
    if (m._tag === 'Pressed') {
      return props.disabled ? model : $.run(pickFiles.make({ pick: props.pickFiles }));
    }
    if (m._tag === 'Cancelled') {
      return model;
    }
    if (m._tag === 'Removed') {
      const files = model.files.filter((_, index) => index !== m.index);
      return $.evolve({ files }).emit(FileEvents.Changed({ files }));
    }
    const { maxSize, multiple } = props;
    const fits = maxSize ? m.files.filter((file) => file.size <= maxSize) : m.files;
    const files = multiple ? [...model.files, ...fits] : fits;
    return $.evolve({ files }).emit(FileEvents.Changed({ files }));
  },
};

/** `1.5 KB`, as the list shows a file's size. */
export const fileSize = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
/** `Max 5MB`, as the zone shows the limit. */
export const maxSizeLabel = (bytes: number) => `Max ${Math.round(bytes / 1024 / 1024)}MB`;
