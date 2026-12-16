import { Schema } from 'effect';

/** Raw SQLite row shape for `notes`. */
export const NoteDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  title: Schema.String,
  created_at: Schema.Number,
  updated_at: Schema.Number,
});

export type NoteDbRow = typeof NoteDbRow.Type;

/** The owner record of a note. Each note belongs to one space of one organization. */
export type NoteRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly title: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `space_note_counts`. */
export const SpaceNoteCountDbRow = Schema.Struct({
  organization_id: Schema.String,
  space_id: Schema.String,
  note_count: Schema.Number,
  updated_at: Schema.Number,
});

export type SpaceNoteCountDbRow = typeof SpaceNoteCountDbRow.Type;

/** The note count of each space, written by the `count-notes` job. */
export type SpaceNoteCountRow = {
  readonly organizationId: string;
  readonly spaceId: string;
  readonly noteCount: number;
  readonly updatedAt: Date;
};
