export const normalizePantryItemName = (name: string): string =>
  name.trim().toLowerCase().replace(/\s+/g, " ");
