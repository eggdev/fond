import {
  createLoader,
  createParser,
  createSerializer,
  parseAsArrayOf,
  parseAsBoolean,
  parseAsFloat,
  parseAsHex,
  parseAsIndex,
  parseAsInteger,
  parseAsIsoDate,
  parseAsIsoDateTime,
  parseAsJson,
  parseAsNativeArrayOf,
  parseAsNumberLiteral,
  parseAsString,
  parseAsStringEnum,
  parseAsStringLiteral,
  parseAsTimestamp,
  type UrlKeys,
} from "nuqs/server";
import type {
  InferTransportQuery,
  TransportQueryLoaderOptions,
  TransportQueryParsers,
  TransportQuerySerializerOptions,
  TransportQueryValues,
} from "@repo/transport/contracts/transport-query-params";
import type {
  TransportQuery,
  TransportQueryValue,
  TransportRequest,
} from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

const isTransportRequest = (input: unknown): input is TransportRequest =>
  typeof input === "object" && input !== null && "query" in input;

const normalizeTransportQueryValue = (value: TransportQueryValue): string | string[] =>
  typeof value === "string" ? value : [...value];

export const toUrlSearchParams = (query: TransportQuery): URLSearchParams => {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (typeof value !== "string") {
      for (const item of value) {
        searchParams.append(key, item);
      }

      continue;
    }

    searchParams.append(key, value);
  }

  return searchParams;
};

export const fromUrlSearchParams = (searchParams: URLSearchParams): TransportQuery => {
  const query = new Map<string, string[]>();

  for (const [key, value] of searchParams.entries()) {
    const existingValues = query.get(key);

    if (existingValues) {
      existingValues.push(value);
      continue;
    }

    query.set(key, [value]);
  }

  return Object.fromEntries(
    Array.from(query.entries()).map(([key, values]) => [
      key,
      values.length === 1 ? values[0] : values,
    ]),
  );
};

export const normalizeTransportQuery = (
  input: TransportRequest | TransportQuery,
): Record<string, string | string[] | undefined> =>
  Object.fromEntries(
    Object.entries(isTransportRequest(input) ? input.query : input).map(([key, value]) => [
      key,
      normalizeTransportQueryValue(value),
    ]),
  );

export const createTransportQueryLoader = <Parsers extends TransportQueryParsers>(
  parsers: Parsers,
  options?: TransportQueryLoaderOptions<Parsers>,
) => {
  const load = createLoader(parsers, options);

  return (
    input: TransportRequest | TransportQuery,
    loaderOptions?: {
      strict?: boolean;
    },
  ): InferTransportQuery<Parsers> => {
    try {
      return load(normalizeTransportQuery(input), loaderOptions);
    } catch (error) {
      throw createTransportInputError({
        cause: error,
        code: "transport.query.invalid",
        source: "query",
        title: "Invalid query parameters.",
        issues: [
          {
            code: "invalid_query",
            message: error instanceof Error ? error.message : "Invalid query parameters.",
            source: "query",
          },
        ],
      });
    }
  };
};

export const createTransportQuerySerializer = <Parsers extends TransportQueryParsers>(
  parsers: Parsers,
  options?: TransportQuerySerializerOptions<Parsers>,
) => {
  const serialize = createSerializer(parsers, options);

  return (values: TransportQueryValues<Parsers>, base?: TransportQuery): TransportQuery => {
    const serialized = base ? serialize(toUrlSearchParams(base), values) : serialize(values);

    return fromUrlSearchParams(new URLSearchParams(serialized));
  };
};

export {
  createParser,
  parseAsArrayOf,
  parseAsBoolean,
  parseAsFloat,
  parseAsHex,
  parseAsIndex,
  parseAsInteger,
  parseAsIsoDate,
  parseAsIsoDateTime,
  parseAsJson,
  parseAsNativeArrayOf,
  parseAsNumberLiteral,
  parseAsString,
  parseAsStringEnum,
  parseAsStringLiteral,
  parseAsTimestamp,
};

export type {
  InferTransportQuery,
  TransportQueryLoaderOptions,
  TransportQueryParsers,
  TransportQuerySerializerOptions,
  TransportQueryValues,
  UrlKeys,
};
