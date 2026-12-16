import type * as Native from '@effect/ui-native/Native';
import { notesSpaceId } from '@features/notes/model/home';
import { NotesScreen } from '@features/notes/native/notes-screen';

/** Opening the app and following a space link share one list and loading path. */
export const notesPage = <M>(h: Native.H<M>, space?: string) =>
  NotesScreen(h, { key: notesSpaceId(space), props: { spaceId: notesSpaceId(space) } });
