import * as Crud from '@repo/notes/contract/crud';
import * as Notes from '@repo/notes/contract/notes';
import type { Note } from '@repo/notes/contract/notes';
import * as RepoSchema from '@repo/notes/repo/schema';
import type { NoteRow } from '@repo/notes/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeNoteRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.NoteDbRow));

function fromDbRow(row: RepoSchema.NoteDbRow): NoteRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    title: row.title,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

/** The public record of a row. The table shape stays inside this package. */
export function toRecord(row: NoteRow): Note {
  return {
    id: row.id,
    spaceId: row.spaceId,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(note: Note, organizationId: string): NoteRow {
  return {
    id: note.id,
    organizationId,
    spaceId: note.spaceId,
    title: note.title,
    createdAt: new Date(note.createdAt),
    updatedAt: new Date(note.updatedAt),
  };
}

/** The change that tells each member of the note's space about a row. */
export function toChange(row: NoteRow) {
  return Change.upsertChange(Notes.noteRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findNote(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, title, created_at, updated_at
    FROM notes
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeNoteRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

/** The notes of an organization, newest first. */
export function listNotes(db: SqlDatabase, organizationId: string) {
  return db`
    SELECT id, organization_id, space_id, title, created_at, updated_at
    FROM notes
    WHERE organization_id = ${organizationId}
    ORDER BY created_at DESC
  `.pipe(
    Effect.flatMap(decodeNoteRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function insertNote(db: SqlDatabase, row: NoteRow) {
  return db`
    INSERT INTO notes (id, organization_id, space_id, title, created_at, updated_at)
    VALUES (
      ${row.id},
      ${row.organizationId},
      ${row.spaceId},
      ${row.title},
      ${row.createdAt.getTime()},
      ${row.updatedAt.getTime()}
    )
    RETURNING id, organization_id, space_id, title, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeNoteRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('notes')),
  );
}

/** Fails with `RowNotStored` when the note is no longer in the database. */
export function updateTitle(db: SqlDatabase, row: NoteRow, title: string, at: Date) {
  const edited = Crud.editedNote(toRecord(row), title, at.toISOString());
  return db`
    UPDATE notes
    SET title = ${edited.title}, updated_at = ${new Date(edited.updatedAt).getTime()}
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, title, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeNoteRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('notes')),
  );
}

/** Delete exactly one organization-scoped row, retaining it for the sync tombstone. */
export function removeNote(db: SqlDatabase, row: NoteRow) {
  return db`
    DELETE FROM notes
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, title, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeNoteRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('notes')),
  );
}
