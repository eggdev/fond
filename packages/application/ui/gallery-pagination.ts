import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const paginationPages = 5;
export const PaginationDemoMessage = UiSchema.TaggedEnum({ WentTo: { page: Schema.Number } });
export const paginationGallerySpec = {
  name: 'GalleryPagination',
  model: Schema.Struct({ page: Schema.Number }),
  message: PaginationDemoMessage,
} as const;
const def = Component.define(paginationGallerySpec);
/** The demo starts on page 2; Previous and Next stay on the first and last page, as the source's do. */
export const paginationGalleryState = {
  init: () => ({ page: 2 }),
  update: ($: Update<typeof def>, { page }: typeof PaginationDemoMessage.Type) =>
    $.evolve({ page: Math.min(paginationPages, Math.max(1, page)) }),
};
export const pageHref = (value: number) => `?page=${value}`;
