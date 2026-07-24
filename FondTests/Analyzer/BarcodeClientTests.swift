import Foundation
import XCTest
@testable import Fond

final class BarcodeClientTests: XCTestCase {
    func testValidatesAllSupportedGTINLengthsAndChecksum() {
        XCTAssertEqual(GTIN("96385074")?.rawValue, "96385074")
        XCTAssertEqual(GTIN("036000291452")?.rawValue, "036000291452")
        XCTAssertEqual(GTIN("4006381333931")?.rawValue, "4006381333931")
        XCTAssertEqual(GTIN("10012345000017")?.rawValue, "10012345000017")
        XCTAssertEqual(GTIN(" 036000291452\n")?.rawValue, "036000291452")

        XCTAssertNil(GTIN("036000291453"))
        XCTAssertNil(GTIN("03600 0291452"))
        XCTAssertNil(GTIN("not-a-barcode"))
        XCTAssertNil(GTIN("123456"))
    }

    func testInvalidBarcodeNeverCallsAuthorizedTransport() async throws {
        let transport = BarcodeTransportSpy(data: Data(), statusCode: 200)
        let client = BarcodeClient(transport: transport)

        do {
            _ = try await client.lookup(barcode: "036000291453", requestID: UUID())
            XCTFail("Expected invalid barcode")
        } catch {
            XCTAssertEqual(error as? BarcodeClientError, .invalidBarcode)
        }

        let callCount = await transport.recordedCallCount()
        XCTAssertEqual(callCount, 0)
    }

    func testUsesAuthorizedTransportAndStrictlyDecodesCatalogCandidate() async throws {
        let requestID = UUID(uuidString: "F39BE250-9BC6-4B9C-997D-F650587AE781")!
        let transport = BarcodeTransportSpy(
            data: responseData(),
            statusCode: 200
        )
        let client = BarcodeClient(transport: transport)

        let result = try await client.lookup(
            barcode: " 036000291452 ",
            requestID: requestID
        )

        XCTAssertEqual(result.barcode.rawValue, "036000291452")
        XCTAssertEqual(result.candidates.count, 1)
        let candidate = try XCTUnwrap(result.candidates.first)
        XCTAssertEqual(candidate.name, "Exact catalog oats")
        XCTAssertEqual(candidate.calories, 160)
        XCTAssertEqual(candidate.proteinGrams, 5)
        XCTAssertNil(candidate.fatGrams)
        XCTAssertEqual(candidate.provider, .openFoodFacts)
        XCTAssertEqual(candidate.externalFoodID, "off-42")
        XCTAssertEqual(candidate.nutrientBasis, .perServing)
        XCTAssertEqual(candidate.servingMassGrams, 40)
        XCTAssertEqual(candidate.servingDescription, "1 packet (40 g)")
        XCTAssertNil(candidate.servingVolumeMilliliters)
        XCTAssertEqual(candidate.attribution, "Open Food Facts contributors")
        XCTAssertEqual(candidate.license, "Open Database License (ODbL) v1.0")

        let recordedCall = await transport.recordedLastCall()
        let call = try XCTUnwrap(recordedCall)
        XCTAssertEqual(call.path, "/v1/barcode")
        XCTAssertEqual(call.body.requestId, requestID)
        XCTAssertEqual(call.body.barcode, "036000291452")
    }

    func testRejectsUnexpectedKeysMismatchedBarcodeAndInvalidCandidateValues() throws {
        var unexpected = responseObject()
        unexpected["extra"] = true
        XCTAssertThrowsError(
            try BarcodeClient.decode(jsonData(unexpected), expectedBarcode: GTIN("036000291452")!)
        ) { XCTAssertEqual($0 as? BarcodeClientError, .invalidResponse) }

        var mismatch = responseObject()
        mismatch["barcode"] = "4006381333931"
        XCTAssertThrowsError(
            try BarcodeClient.decode(jsonData(mismatch), expectedBarcode: GTIN("036000291452")!)
        ) { XCTAssertEqual($0 as? BarcodeClientError, .invalidResponse) }

        var invalidCandidate = responseObject()
        var candidates = invalidCandidate["candidates"] as! [[String: Any]]
        candidates[0]["servingMassGrams"] = 0
        invalidCandidate["candidates"] = candidates
        XCTAssertThrowsError(
            try BarcodeClient.decode(jsonData(invalidCandidate), expectedBarcode: GTIN("036000291452")!)
        ) { XCTAssertEqual($0 as? BarcodeClientError, .invalidResponse) }
    }

    func testRejectsValuesBeyondGatewayTextAndNutrientBounds() throws {
        var response = responseObject()
        var candidates = response["candidates"] as! [[String: Any]]

        candidates[0]["name"] = String(repeating: "n", count: 241)
        response["candidates"] = candidates
        XCTAssertThrowsError(
            try BarcodeClient.decode(jsonData(response), expectedBarcode: GTIN("036000291452")!)
        ) { XCTAssertEqual($0 as? BarcodeClientError, .invalidResponse) }

        response = responseObject()
        candidates = response["candidates"] as! [[String: Any]]
        candidates[0]["externalFoodID"] = String(repeating: "i", count: 81)
        response["candidates"] = candidates
        XCTAssertThrowsError(
            try BarcodeClient.decode(jsonData(response), expectedBarcode: GTIN("036000291452")!)
        ) { XCTAssertEqual($0 as? BarcodeClientError, .invalidResponse) }

        response = responseObject()
        candidates = response["candidates"] as! [[String: Any]]
        candidates[0]["calories"] = 100_001.0
        response["candidates"] = candidates
        XCTAssertThrowsError(
            try BarcodeClient.decode(jsonData(response), expectedBarcode: GTIN("036000291452")!)
        ) { XCTAssertEqual($0 as? BarcodeClientError, .invalidResponse) }
    }

    func testMapsNotFoundAuthenticationNetworkAndServiceFailures() async {
        await assertLookupError(statusCode: 404, expected: .notFound)
        await assertLookupError(statusCode: 401, expected: .authentication)
        await assertLookupError(statusCode: 409, expected: .authentication)
        await assertLookupError(statusCode: 503, expected: .serviceUnavailable(statusCode: 503))

        let transport = BarcodeTransportSpy(error: AppAttestClientError.network(.notConnectedToInternet))
        let client = BarcodeClient(transport: transport)
        do {
            _ = try await client.lookup(barcode: "036000291452", requestID: UUID())
            XCTFail("Expected network error")
        } catch {
            XCTAssertEqual(error as? BarcodeClientError, .network(code: .notConnectedToInternet))
        }
    }

    private func assertLookupError(statusCode: Int, expected: BarcodeClientError) async {
        let client = BarcodeClient(
            transport: BarcodeTransportSpy(data: Data("{}".utf8), statusCode: statusCode)
        )
        do {
            _ = try await client.lookup(barcode: "036000291452", requestID: UUID())
            XCTFail("Expected \(expected)")
        } catch {
            XCTAssertEqual(error as? BarcodeClientError, expected)
        }
    }

    private func responseData() -> Data {
        jsonData(responseObject())
    }

    private func responseObject() -> [String: Any] {
        [
            "schemaVersion": 1,
            "barcode": "036000291452",
            "candidates": [[
                "name": "Exact catalog oats",
                "calories": 160.0,
                "proteinGrams": 5.0,
                "carbohydrateGrams": 27.0,
                "fatGrams": NSNull(),
                "provider": "open_food_facts",
                "externalFoodID": "off-42",
                "retrievedAt": "2026-07-24T15:04:05.123Z",
                "nutrientBasis": "per_serving",
                "servingMassGrams": 40.0,
                "servingDescription": "1 packet (40 g)",
                "servingVolumeMilliliters": NSNull(),
                "attribution": "Open Food Facts contributors",
                "license": "Open Database License (ODbL) v1.0",
                "licenseURL": "https://opendatacommons.org/licenses/odbl/1-0/",
            ]],
        ]
    }

    private func jsonData(_ object: [String: Any]) -> Data {
        try! JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])
    }
}

private actor BarcodeTransportSpy: BarcodeAuthorizedTransport {
    struct Call: Sendable {
        let body: AppAttestBarcodeBody
        let path: String
    }

    private let data: Data
    private let statusCode: Int
    private let error: AppAttestClientError?
    private(set) var callCount = 0
    private(set) var lastCall: Call?

    init(data: Data = Data(), statusCode: Int = 200, error: AppAttestClientError? = nil) {
        self.data = data
        self.statusCode = statusCode
        self.error = error
    }

    func sendAuthorizedBarcodeRequest(
        body: AppAttestBarcodeBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse) {
        callCount += 1
        lastCall = Call(body: body, path: path)
        if let error { throw error }
        let response = HTTPURLResponse(
            url: URL(string: "https://example.com\(path)")!,
            statusCode: statusCode,
            httpVersion: nil,
            headerFields: nil
        )!
        return (data, response)
    }

    func recordedCallCount() -> Int { callCount }
    func recordedLastCall() -> Call? { lastCall }
}
