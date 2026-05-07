export const cleanNameText = (value: string): string => value.trim().replace(/\s+/g, " ");

export const normalizeNameKey = (value: string): string => cleanNameText(value).toLowerCase();
