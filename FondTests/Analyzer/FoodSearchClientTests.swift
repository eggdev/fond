import Foundation
import XCTest
@testable import Fond

private struct StubTransport: FoodSearchAuthorizedTransport {
    let data: Data
    let statusCode: Int
    var thrownError: (any Error)?

    func sendAuthorizedFoodSearchRequest(
        body: AppAttestFoodSearchBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse) {
        if let thrownError { throw thrownError }
        let response = HTTPURLResponse(
            url: URL(string: "https://example.invalid\(path)")!,
            statusCode: statusCode,
            httpVersion: nil,
            headerFields: nil
        )!
        return (data, response)
    }
}

final class FoodSearchClientTests: XCTestCase {
    private let validCandidate = """
    {
      "name": "Chicken thigh, cooked",
      "calories": 209,
      "proteinGrams": 26,
      "carbohydrateGrams": 0,
      "fatGrams": 11,
      "provider": "usda_fooddata_central",
      "externalFoodID": "12345",
      "retrievedAt": "2026-07-21T00:00:00Z",
      "nutrientBasis": "per_100_grams",
      "servingMassGrams": 100,
      "servingVolumeMilliliters": null,
      "servingDescription": "100 g",
      "attribution": "USDA FoodData Central",
      "license": "Public domain",
      "licenseURL": "https://fdc.nal.usda.gov"
    }
    """

    private func payload(query: String, candidates: String, schemaVersion: Int = 1) -> Data {
        Data("""
        {"schemaVersion": \(schemaVersion), "query": "\(query)", "candidates": [\(candidates)]}
        """.utf8)
    }

    func testDecodesAWellFormedResponse() throws {
        let result = try FoodSearchClient.decode(
            payload(query: "chicken thigh", candidates: validCandidate),
            expectedQuery: "chicken thigh"
        )

        XCTAssertEqual(result.query, "chicken thigh")
        XCTAssertEqual(result.candidates.count, 1)
        XCTAssertEqual(result.candidates.first?.externalFoodID, "12345")
    }

    /// The echoed query is the response's binding to the request. A mismatch
    /// means a crossed response, which must never be shown as an answer.
    func testRejectsAResponseThatEchoesADifferentQuery() {
        XCTAssertThrowsError(
            try FoodSearchClient.decode(
                payload(query: "salmon", candidates: validCandidate),
                expectedQuery: "chicken thigh"
            )
        ) { XCTAssertEqual($0 as? FoodSearchClientError, .invalidResponse) }
    }

    func testRejectsAnUnknownSchemaVersion() {
        XCTAssertThrowsError(
            try FoodSearchClient.decode(
                payload(query: "chicken thigh", candidates: validCandidate, schemaVersion: 2),
                expectedQuery: "chicken thigh"
            )
        ) { XCTAssertEqual($0 as? FoodSearchClientError, .invalidResponse) }
    }

    func testRejectsACandidateCarryingAnUnexpectedField() {
        let extra = validCandidate.replacingOccurrences(
            of: "\"name\":", with: "\"unexpected\": 1, \"name\":"
        )
        XCTAssertThrowsError(
            try FoodSearchClient.decode(
                payload(query: "chicken thigh", candidates: extra),
                expectedQuery: "chicken thigh"
            )
        ) { XCTAssertEqual($0 as? FoodSearchClientError, .invalidResponse) }
    }

    /// A per-100g candidate that does not declare a 100 g serving mass cannot
    /// be scaled, so it is malformed however plausible it looks.
    func testRejectsACandidateWhoseDimensionsContradictItsBasis() {
        let wrong = validCandidate.replacingOccurrences(
            of: "\"servingMassGrams\": 100", with: "\"servingMassGrams\": 30"
        )
        XCTAssertThrowsError(
            try FoodSearchClient.decode(
                payload(query: "chicken thigh", candidates: wrong),
                expectedQuery: "chicken thigh"
            )
        ) { XCTAssertEqual($0 as? FoodSearchClientError, .invalidResponse) }
    }

    func testRejectsANonHTTPSLicenceURL() {
        let insecure = validCandidate.replacingOccurrences(
            of: "https://fdc.nal.usda.gov", with: "http://fdc.nal.usda.gov"
        )
        XCTAssertThrowsError(
            try FoodSearchClient.decode(
                payload(query: "chicken thigh", candidates: insecure),
                expectedQuery: "chicken thigh"
            )
        ) { XCTAssertEqual($0 as? FoodSearchClientError, .invalidResponse) }
    }

    func testEmptyQueryNeverReachesTheNetwork() async {
        let client = FoodSearchClient(
            transport: StubTransport(data: Data(), statusCode: 200, thrownError: URLError(.badURL))
        )

        do {
            _ = try await client.search(query: "   ", requestID: UUID())
            XCTFail("An empty query should be rejected before any request")
        } catch {
            XCTAssertEqual(error as? FoodSearchClientError, .invalidQuery)
        }
    }

    func testNotFoundMapsToNotFound() async {
        let client = FoodSearchClient(
            transport: StubTransport(data: Data(), statusCode: 404)
        )

        do {
            _ = try await client.search(query: "chicken thigh", requestID: UUID())
            XCTFail("A 404 should surface as notFound")
        } catch {
            XCTAssertEqual(error as? FoodSearchClientError, .notFound)
        }
    }

    func testServerErrorsAreRetryableAndClientErrorsAreNot() {
        XCTAssertTrue(FoodSearchClientError.serviceUnavailable(statusCode: 503).isRetryable)
        XCTAssertTrue(FoodSearchClientError.network(code: .notConnectedToInternet).isRetryable)
        XCTAssertFalse(FoodSearchClientError.notFound.isRetryable)
        XCTAssertFalse(FoodSearchClientError.invalidQuery.isRetryable)
    }

    func testSuccessfulLookupRoundTripsThroughTheTransport() async throws {
        let client = FoodSearchClient(
            transport: StubTransport(
                data: payload(query: "chicken thigh", candidates: validCandidate),
                statusCode: 200
            )
        )

        let result = try await client.search(query: "  chicken thigh  ", requestID: UUID())

        XCTAssertEqual(result.candidates.first?.name, "Chicken thigh, cooked")
    }
}
