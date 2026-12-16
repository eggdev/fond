/** The record fields consumed by pure CRUD transitions; live Note call sites check compatibility. */
export type NoteState = {
  readonly id: string;
  readonly spaceId: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

/** Creating again keeps the existing note, including its original title and timestamps. */
export function createdNote(
  existing: NoteState | undefined,
  id: string,
  spaceId: string,
  title: string,
  at: string,
): NoteState {
  if (existing !== undefined) {
    return existing;
  }
  return { id, spaceId, title, createdAt: at, updatedAt: at };
}

/** A point read returns only the requested record. */
export function readNote(note: NoteState | undefined, id: string): NoteState | undefined {
  if (note !== undefined && note.id === id) {
    return note;
  }
  return undefined;
}

/** Editing an existing note preserves its identity, space and creation time. */
export function editedNote(note: NoteState, title: string, at: string): NoteState {
  return { ...note, title, updatedAt: at };
}

/** Delete removes the requested record and preserves a different record unchanged. */
export function deletedNote(note: NoteState | undefined, id: string): NoteState | undefined {
  if (note !== undefined && note.id === id) {
    return undefined;
  }
  return note;
}
