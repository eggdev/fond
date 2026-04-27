export type TransportPathParams = Readonly<Record<string, string>>;

import type {
  InferTransportParserMap,
  TransportParserMap,
} from "@repo/transport/contracts/transport-typed-parser";

export type InferTransportPathParams<Parsers extends TransportParserMap> =
  InferTransportParserMap<Parsers>;
