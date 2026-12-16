import * as Definition from '@features/notes/model/notes/definition';
import { LoadSpace } from '@features/notes/model/notes/load-space';
import { Command } from 'effect/ui';

export const initial: Definition.NotesModel = {
  ...Definition.closed,
  tab: 'notes',
  page: 0,
  previousPage: 0,
  searchOpen: false,
  query: '',
  previousQuery: '',
  load: 'waiting',
  actorKey: null,
  revision: 0,
};

export function load(spaceId: string, revision: number) {
  return LoadSpace.make({ spaceId }).pipe(
    Command.map((loaded) => Definition.NotesMessage.LoadedSpace({ loaded, revision })),
  );
}

export const init = Definition.NotesDef.init(($) =>
  $.set(initial).run(load($.props.spaceId, initial.revision)),
);
