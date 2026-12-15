import * as Messages from '@features/fond/model/fond-messages';
import * as Vocab from '@features/fond/model/pantry-vocab';
import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import { Array, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export type ParsedShoppingLine = {
  readonly name: string;
  readonly quantity: string;
  readonly aisle: Contract.ShoppingAisle;
};

const AISLE_MATCHERS: ReadonlyArray<
  readonly [
    aisle: Contract.ShoppingAisle,
    phrases: ReadonlyArray<string>,
    words: ReadonlySet<string>,
  ]
> = Vocab.SHOPPING_AISLE_RULES.map(([aisle, terms]) => [
  aisle,
  terms.filter((term) => term.includes(' ')),
  new Set(terms.filter((term) => !term.includes(' '))),
]);

/** Infers a sensible grocery aisle from a free-text shopping item name. */
export function inferShoppingAisle(text: string): Contract.ShoppingAisle {
  const normalized = text
    .toLowerCase()
    .replaceAll(/[^a-z0-9\s]+/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .trim();
  if (!normalized) {
    return 'other';
  }
  const tokens = normalized.split(' ');
  for (const [aisle, phrases, words] of AISLE_MATCHERS) {
    if (
      phrases.some((phrase) => normalized.includes(phrase)) ||
      tokens.some((token) => words.has(token))
    ) {
      return aisle;
    }
  }
  return 'other';
}

function splitRawLines(rawText: string): ReadonlyArray<string> {
  const parts: string[] = [];
  for (const rawLine of rawText.split(/\r?\n/u)) {
    const cleaned = rawLine.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/u, '').trim();
    if (!cleaned) {
      continue;
    }
    for (const segment of cleaned.split(/[,;]+/u)) {
      const piece = segment.trim();
      if (piece) {
        parts.push(piece);
      }
    }
  }
  return parts;
}

function formatName(text: string): string {
  const trimmed = text.trim();
  return trimmed ? trimmed.slice(0, 1).toUpperCase() + trimmed.slice(1) : '';
}

function extractQuantityAndName(rawLine: string): {
  readonly quantity: string;
  readonly name: string;
} {
  const trimmed = rawLine.trim();
  const match = /^(\d+(?:\.\d+)?)\s*([a-z]+)?\s+(.+)$/iu.exec(trimmed);
  if (match?.[1] && match[3]) {
    const maybeUnit = match[2]?.toLowerCase();
    const mappedUnit = maybeUnit ? Vocab.UNIT_ALIASES[maybeUnit] : undefined;
    if (mappedUnit) {
      return { quantity: `${match[1]} ${mappedUnit}`, name: formatName(match[3]) };
    }
    if (!maybeUnit) {
      return { quantity: match[1], name: formatName(match[3]) };
    }
  }
  return { quantity: '', name: formatName(trimmed) };
}

/** Parses comma/newline-separated shopping lines, skipping blanks and open duplicates. */
export function parseShoppingLines(
  rawText: string,
  existingOpenNames: ReadonlyArray<string> = [],
): { readonly rawCount: number; readonly items: ReadonlyArray<ParsedShoppingLine> } {
  const pieces = splitRawLines(rawText);
  const seen = new Set(
    existingOpenNames.map((name) => name.trim().toLowerCase()).filter((name) => name.length > 0),
  );
  const items: ParsedShoppingLine[] = [];

  for (const piece of pieces) {
    const { quantity, name } = extractQuantityAndName(piece);
    const key = name.trim().toLowerCase();
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    items.push({ name, quantity, aisle: inferShoppingAisle(name) });
  }

  return { rawCount: pieces.length, items };
}

/** Parses free-text shopping lines and commits each new item via `Contract.addShoppingItem`. */
export class AddShoppingLines extends Command.Service<AddShoppingLines>()('fond/AddShoppingLines', {
  args: {
    spaceId: Schema.String,
    rawText: Schema.String,
    addedBy: Schema.String,
    existingOpenNames: Schema.Array(Schema.String),
  },
  success: Messages.FondMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(Client.ClientSync, (pool) => ({ spaceId, rawText, addedBy, existingOpenNames }) => {
      const { rawCount, items } = parseShoppingLines(rawText, existingOpenNames);
      if (rawCount === 0) {
        return Effect.succeed(
          Messages.FondMessage.ShoppingAddFinished({
            addedCount: 0,
            error: 'No shopping items were found. Enter an item first.',
          }),
        );
      }
      if (Array.isReadonlyArrayEmpty(items)) {
        return Effect.succeed(
          Messages.FondMessage.ShoppingAddFinished({ addedCount: 0, error: null }),
        );
      }
      return Effect.forEach(items, (item) =>
        Client.runCommand(Contract.addShoppingItem, {
          spaceId,
          name: item.name,
          quantity: item.quantity,
          aisle: item.aisle,
          checked: false,
          note: '',
          addedBy,
        }),
      ).pipe(
        Effect.provideService(Client.ClientSync, pool),
        Effect.as(
          Messages.FondMessage.ShoppingAddFinished({ addedCount: items.length, error: null }),
        ),
      );
    }),
  );
}
