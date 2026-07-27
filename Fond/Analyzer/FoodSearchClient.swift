import Foundation

protocol FoodSearchAuthorizedTransport: Sendable {
    func sendAuthorizedFoodSearchRequest(
        body: AppAttestFoodSearchBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse)
}

extension AppAttestClient: FoodSearchAuthorizedTransport {}

protocol FoodSearching: Sendable {
    func search(query: String, requestID: UUID) async throws -> FoodSearchResult
}

/// Stands in wherever the gateway is not configured, so callers get the same
/// typed failure they would get from a real outage rather than a crash.
struct UnavailableFoodSearch: FoodSearching {
    func search(query: String, requestID: UUID) async throws -> FoodSearchResult {
        throw FoodSearchClientError.configurationUnavailable
    }
}

enum FoodSearchClientError: Error, Equatable, Sendable {
    case invalidQuery
    case notFound
    case invalidResponse
    case network(code: URLError.Code)
    case authentication
    case serviceUnavailable(statusCode: Int)
    case server(statusCode: Int)
    case configurationUnavailable

    /// Whether retrying the same query could plausibly succeed. Drives whether
    /// the UI offers a retry or sends the user to photo or describe instead.
    var isRetryable: Bool {
        switch self {
        case .network, .serviceUnavailable, .configurationUnavailable:
            true
        case .invalidQuery, .notFound, .invalidResponse, .authentication, .server:
            false
        }
    }
}

/// Resolves a food by name against the gateway's catalogue search.
///
/// Deliberately the same shape as `BarcodeClient`: both return `FoodCandidate`
/// values, so a food picked by name and a food picked by barcode carry an
/// identical nutrient basis and rescale through the same code.
actor FoodSearchClient: FoodSearching {
    private struct Response: Decodable {
        let schemaVersion: Int
        let query: String
        let candidates: [FoodCandidate]
    }

    private static let schemaVersion = 1
    private static let maximumQueryCodeUnits = 200
    private static let topLevelKeys: Set<String> = [
        "schemaVersion", "query", "candidates"
    ]
    private static let candidateKeys: Set<String> = [
        "name", "calories", "proteinGrams", "carbohydrateGrams", "fatGrams",
        "provider", "externalFoodID", "retrievedAt", "nutrientBasis",
        "servingMassGrams", "servingVolumeMilliliters", "servingDescription",
        "attribution", "license", "licenseURL"
    ]

    private let transport: any FoodSearchAuthorizedTransport

    init(appAttestClient: AppAttestClient) {
        transport = appAttestClient
    }

    init(transport: any FoodSearchAuthorizedTransport) {
        self.transport = transport
    }

    func search(query rawQuery: String, requestID: UUID) async throws -> FoodSearchResult {
        let query = rawQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty, query.utf16.count <= Self.maximumQueryCodeUnits else {
            throw FoodSearchClientError.invalidQuery
        }

        let response: (Data, HTTPURLResponse)
        do {
            response = try await transport.sendAuthorizedFoodSearchRequest(
                body: AppAttestFoodSearchBody(requestId: requestID, query: query),
                path: "/v1/foods/search"
            )
        } catch AppAttestClientError.network(let code) {
            throw FoodSearchClientError.network(code: code)
        } catch AppAttestClientError.invalidConfiguration {
            throw FoodSearchClientError.configurationUnavailable
        } catch AppAttestClientError.invalidServerResponse {
            throw FoodSearchClientError.invalidResponse
        } catch AppAttestClientError.invalidInput {
            throw FoodSearchClientError.invalidQuery
        } catch AppAttestClientError.server(let statusCode) {
            throw Self.error(for: statusCode)
        } catch is AppAttestClientError {
            throw FoodSearchClientError.authentication
        } catch let error as URLError {
            throw FoodSearchClientError.network(code: error.code)
        } catch {
            throw FoodSearchClientError.network(code: .unknown)
        }

        guard response.1.statusCode == 200 else {
            throw Self.error(for: response.1.statusCode)
        }
        return try Self.decode(response.0, expectedQuery: query)
    }

    static func decode(_ data: Data, expectedQuery: String) throws -> FoodSearchResult {
        guard let top = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              Set(top.keys) == topLevelKeys,
              let candidateObjects = top["candidates"] as? [[String: Any]],
              !candidateObjects.isEmpty,
              candidateObjects.allSatisfy({ Set($0.keys) == candidateKeys }) else {
            throw FoodSearchClientError.invalidResponse
        }

        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let value = try decoder.singleValueContainer().decode(String.self)
            let fractional = ISO8601DateFormatter()
            fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            if let date = fractional.date(from: value) { return date }
            let wholeSeconds = ISO8601DateFormatter()
            wholeSeconds.formatOptions = [.withInternetDateTime]
            guard let date = wholeSeconds.date(from: value) else {
                throw DecodingError.dataCorruptedError(
                    in: try decoder.singleValueContainer(),
                    debugDescription: "Expected an ISO 8601 timestamp"
                )
            }
            return date
        }

        guard let response = try? decoder.decode(Response.self, from: data),
              response.schemaVersion == schemaVersion,
              response.query == expectedQuery,
              response.candidates.allSatisfy(\.isWellFormed) else {
            throw FoodSearchClientError.invalidResponse
        }
        return FoodSearchResult(query: expectedQuery, candidates: response.candidates)
    }

    private static func error(for statusCode: Int) -> FoodSearchClientError {
        switch statusCode {
        case 400:
            .invalidQuery
        case 401, 403, 409:
            .authentication
        case 404:
            .notFound
        case 429, 500...599:
            .serviceUnavailable(statusCode: statusCode)
        default:
            .server(statusCode: statusCode)
        }
    }
}
