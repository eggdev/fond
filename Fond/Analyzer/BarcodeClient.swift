import Foundation

protocol BarcodeAuthorizedTransport: Sendable {
    func sendAuthorizedBarcodeRequest(
        body: AppAttestBarcodeBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse)
}

extension AppAttestClient: BarcodeAuthorizedTransport {}

protocol BarcodeLookingUp: Sendable {
    func lookup(barcode: String, requestID: UUID) async throws -> BarcodeLookupResult
}

struct UnavailableBarcodeLookup: BarcodeLookingUp {
    func lookup(barcode: String, requestID: UUID) async throws -> BarcodeLookupResult {
        throw BarcodeClientError.configurationUnavailable
    }
}

enum BarcodeClientError: Error, Equatable, Sendable {
    case invalidBarcode
    case notFound
    case invalidResponse
    case network(code: URLError.Code)
    case authentication
    case serviceUnavailable(statusCode: Int)
    case server(statusCode: Int)
    case configurationUnavailable
}

actor BarcodeClient: BarcodeLookingUp {
    private struct Response: Decodable {
        let schemaVersion: Int
        let barcode: String
        let candidates: [BarcodeCandidate]
    }

    private static let schemaVersion = 1
    private static let topLevelKeys: Set<String> = [
        "schemaVersion", "barcode", "candidates",
    ]
    private static let candidateKeys: Set<String> = [
        "name", "calories", "proteinGrams", "carbohydrateGrams", "fatGrams",
        "provider", "externalFoodID", "retrievedAt", "nutrientBasis",
        "servingMassGrams", "servingVolumeMilliliters", "servingDescription",
        "attribution", "license", "licenseURL",
    ]

    private let transport: any BarcodeAuthorizedTransport

    init(appAttestClient: AppAttestClient) {
        transport = appAttestClient
    }

    init(transport: any BarcodeAuthorizedTransport) {
        self.transport = transport
    }

    func lookup(barcode rawBarcode: String, requestID: UUID) async throws -> BarcodeLookupResult {
        guard let barcode = GTIN(rawBarcode) else {
            throw BarcodeClientError.invalidBarcode
        }

        let response: (Data, HTTPURLResponse)
        do {
            response = try await transport.sendAuthorizedBarcodeRequest(
                body: AppAttestBarcodeBody(
                    requestId: requestID,
                    barcode: barcode.rawValue
                ),
                path: "/v1/barcode"
            )
        } catch AppAttestClientError.network(let code) {
            throw BarcodeClientError.network(code: code)
        } catch AppAttestClientError.invalidConfiguration {
            throw BarcodeClientError.configurationUnavailable
        } catch AppAttestClientError.invalidServerResponse {
            throw BarcodeClientError.invalidResponse
        } catch AppAttestClientError.server(let statusCode) {
            throw Self.error(for: statusCode)
        } catch is AppAttestClientError {
            throw BarcodeClientError.authentication
        } catch let error as URLError {
            throw BarcodeClientError.network(code: error.code)
        } catch {
            throw BarcodeClientError.network(code: .unknown)
        }

        guard response.1.statusCode == 200 else {
            throw Self.error(for: response.1.statusCode)
        }
        return try Self.decode(response.0, expectedBarcode: barcode)
    }

    static func decode(_ data: Data, expectedBarcode: GTIN) throws -> BarcodeLookupResult {
        guard let top = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              Set(top.keys) == topLevelKeys,
              let candidateObjects = top["candidates"] as? [[String: Any]],
              !candidateObjects.isEmpty,
              candidateObjects.allSatisfy({ Set($0.keys) == candidateKeys }) else {
            throw BarcodeClientError.invalidResponse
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
              response.barcode == expectedBarcode.rawValue,
              response.candidates.allSatisfy(isValid) else {
            throw BarcodeClientError.invalidResponse
        }
        return BarcodeLookupResult(
            barcode: expectedBarcode,
            candidates: response.candidates
        )
    }

    private static func error(for statusCode: Int) -> BarcodeClientError {
        switch statusCode {
        case 400:
            .invalidBarcode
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

    private static func isValid(_ candidate: BarcodeCandidate) -> Bool {
        let dimensionsAreValid: Bool
        switch candidate.nutrientBasis {
        case .perServing:
            dimensionsAreValid = validOptionalDimension(candidate.servingMassGrams)
                && validOptionalDimension(candidate.servingVolumeMilliliters)
                && !(candidate.servingMassGrams != nil
                     && candidate.servingVolumeMilliliters != nil)
        case .per100Grams:
            dimensionsAreValid = candidate.servingMassGrams == 100
                && candidate.servingVolumeMilliliters == nil
        case .per100Milliliters:
            dimensionsAreValid = candidate.servingMassGrams == nil
                && candidate.servingVolumeMilliliters == 100
        }
        return validText(candidate.name, maximumCodeUnits: 240)
            && validNutrient(candidate.calories)
            && validOptionalNutrient(candidate.proteinGrams)
            && validOptionalNutrient(candidate.carbohydrateGrams)
            && validOptionalNutrient(candidate.fatGrams)
            && validText(candidate.externalFoodID, maximumCodeUnits: 80)
            && dimensionsAreValid
            && validText(candidate.servingDescription, maximumCodeUnits: 160)
            && validText(candidate.attribution, maximumCodeUnits: 240)
            && validText(candidate.license, maximumCodeUnits: 120)
            && validText(candidate.licenseURL, maximumCodeUnits: 500)
            && URL(string: candidate.licenseURL)?.scheme == "https"
    }

    private static func validText(_ value: String, maximumCodeUnits: Int) -> Bool {
        !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && value.utf16.count <= maximumCodeUnits
    }

    private static func validNutrient(_ value: Double) -> Bool {
        value.isFinite && value >= 0 && value <= 100_000
    }

    private static func validOptionalNutrient(_ value: Double?) -> Bool {
        value.map(validNutrient) ?? true
    }

    private static func validOptionalDimension(_ value: Double?) -> Bool {
        value.map { $0.isFinite && $0 > 0 && $0 <= 100_000 } ?? true
    }

}
