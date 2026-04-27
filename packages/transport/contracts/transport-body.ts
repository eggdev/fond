import type {
  InferTransportParserMap,
  TransportParserMap,
} from "@repo/transport/contracts/transport-typed-parser";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";

export interface TransportBodyLoaderOptions {
  readonly strict?: boolean;
}

export interface CreateTransportBodyLoaderOptions<Output> {
  readonly fallback: Output;
}

export type TransportBodyParser<Output> = (body: TransportRequest["body"]) => Output;

export type InferTransportBody<Parsers extends TransportParserMap> =
  InferTransportParserMap<Parsers>;
