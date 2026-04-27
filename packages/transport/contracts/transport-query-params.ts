import type {
  CreateLoaderOptions,
  CreateSerializerOptions,
  Nullable,
  ParserMap,
  inferParserType,
} from "nuqs/server";

export type TransportQueryParsers = ParserMap;

export type InferTransportQuery<Parsers extends TransportQueryParsers> = inferParserType<Parsers>;

export type TransportQueryValues<Parsers extends TransportQueryParsers> = Partial<
  Nullable<InferTransportQuery<Parsers>>
>;

export type TransportQueryLoaderOptions<Parsers extends TransportQueryParsers> =
  CreateLoaderOptions<Parsers>;

export type TransportQuerySerializerOptions<Parsers extends TransportQueryParsers> =
  CreateSerializerOptions<Parsers>;
