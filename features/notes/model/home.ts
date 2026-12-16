import * as Access from '@repo/access/contract/access';

/** An omitted or empty space opens the starter's General space. */
export const notesSpaceId = (space?: string) => space || Access.generalSpaceId;
