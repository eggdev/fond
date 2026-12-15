import type { SemanticWorld } from '@repo/design-system/ui/block-semantic-zoom-world';

/**
 * The map each camera reads, by its component id. The view sets it on every
 * render, so the camera walks the caller's work without carrying it in its
 * arguments.
 */
const worlds = new Map<string, SemanticWorld>();

export const setSemanticWorld = (id: string, world: SemanticWorld) => {
  worlds.set(id, world);
};

export const semanticWorldById = (id: string) => worlds.get(id);
