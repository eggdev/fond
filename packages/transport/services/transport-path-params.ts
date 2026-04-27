import type {
  InferTransportPathParams,
  TransportPathParams,
} from "@repo/transport/contracts/transport-path-params";
import type { TransportParserMap } from "@repo/transport/contracts/transport-typed-parser";
import { createTransportObjectParser } from "@repo/transport/services/transport-typed-parser";

export function createTransportPathParamsLoader<Parsers extends TransportParserMap>(
  parsers: Parsers,
): (params: TransportPathParams) => InferTransportPathParams<Parsers>;
export function createTransportPathParamsLoader<Output>(
  parse: (params: TransportPathParams) => Output,
): (params: TransportPathParams) => Output;
export function createTransportPathParamsLoader<Output>(
  input: TransportParserMap | ((params: TransportPathParams) => Output),
) {
  const parse =
    typeof input === "function"
      ? input
      : createTransportObjectParser(input as TransportParserMap, { source: "path" });

  return (params: TransportPathParams) => parse(params);
}
