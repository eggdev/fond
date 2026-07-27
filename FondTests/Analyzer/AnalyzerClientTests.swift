import Foundation
import XCTest
@testable import Fond

final class AnalyzerClientTests: XCTestCase {
    func testUsesAuthenticatedTransportAndDecodesVersionTwoPrivateResult() async throws {
        let requestID = UUID()
        let responseData = try responseData(mode: .meal)
        let transport = AnalyzerTransportSpy(data: responseData, statusCode: 200)
        let client = AnalyzerClient(transport: transport)
        let jpeg = Data([0xff, 0xd8, 0xff, 0xd9])

        let result = try await client.analyze(
            requestID: requestID,
            mode: .meal,
            imageData: jpeg,
            hints: "dressing on the side"
        )

        XCTAssertEqual(result.schemaVersion, 3)
        XCTAssertEqual(result.items.first?.name, "Grain bowl")
        let capturedBody = await transport.lastBody()
        let sent = try XCTUnwrap(capturedBody)
        XCTAssertEqual(sent.requestId, requestID)
        XCTAssertEqual(sent.mode, .meal)
        XCTAssertEqual(sent.imageData, jpeg)
        XCTAssertEqual(sent.hints, "dressing on the side")
        let capturedPath = await transport.lastPath()
        XCTAssertEqual(capturedPath, "/v1/analyze")
    }

    func testForwardsTextOnlyDescriptionWithoutImageBytes() async throws {
        let requestID = UUID()
        let transport = AnalyzerTransportSpy(data: try responseData(mode: .meal), statusCode: 200)
        let client = AnalyzerClient(transport: transport)

        _ = try await client.analyze(
            requestID: requestID,
            mode: .meal,
            imageData: nil,
            hints: "Lunch: turkey sandwich and an apple"
        )

        let capturedBody = await transport.lastBody()
        let sent = try XCTUnwrap(capturedBody)
        XCTAssertEqual(sent.requestId, requestID)
        XCTAssertNil(sent.imageData)
        XCTAssertEqual(sent.hints, "Lunch: turkey sandwich and an apple")
    }

    func testRejectsUnknownSchemaVersionExtraFieldsAndWrongModePayload() throws {
        var legacyVersion = try responseObject(mode: .meal)
        legacyVersion["schemaVersion"] = 1
        XCTAssertThrowsError(try AnalyzerClient.decode(data(legacyVersion), mode: .meal)) { error in
            XCTAssertEqual(error as? AnalyzerClientError, .invalidResponse)
        }

        var cloudModel = try responseObject(mode: .meal)
        cloudModel["model"] = "gpt-4.1-mini"
        XCTAssertThrowsError(try AnalyzerClient.decode(data(cloudModel), mode: .meal)) { error in
            XCTAssertEqual(error as? AnalyzerClientError, .invalidResponse)
        }

        var extraField = try responseObject(mode: .meal)
        extraField["debug"] = true
        XCTAssertThrowsError(try AnalyzerClient.decode(data(extraField), mode: .meal)) { error in
            XCTAssertEqual(error as? AnalyzerClientError, .invalidResponse)
        }

        let labelPayload = try responseData(mode: .nutritionLabel)
        XCTAssertThrowsError(try AnalyzerClient.decode(labelPayload, mode: .meal)) { error in
            XCTAssertEqual(error as? AnalyzerClientError, .invalidResponse)
        }
    }

    func testRejectsMalformedNestedValuesAndInvertedRange() throws {
        var negativeItem = try responseObject(mode: .meal)
        var items = try XCTUnwrap(negativeItem["items"] as? [[String: Any]])
        items[0]["calories"] = -1
        negativeItem["items"] = items
        XCTAssertThrowsError(try AnalyzerClient.decode(data(negativeItem), mode: .meal))

        var nestedExtra = try responseObject(mode: .meal)
        var prompts = try XCTUnwrap(nestedExtra["clarificationPrompts"] as? [[String: Any]])
        prompts[0]["internalReason"] = "not for clients"
        nestedExtra["clarificationPrompts"] = prompts
        XCTAssertThrowsError(try AnalyzerClient.decode(data(nestedExtra), mode: .meal))

        var inverted = try responseObject(mode: .meal)
        inverted["calorieRange"] = ["lower": 700, "upper": 500]
        XCTAssertThrowsError(try AnalyzerClient.decode(data(inverted), mode: .meal))
    }

    func testRequiresValidatedNutritionSourceKindAndMapsItToProvenance() throws {
        var missing = try responseObject(mode: .meal)
        var missingItems = try XCTUnwrap(missing["items"] as? [[String: Any]])
        missingItems[0].removeValue(forKey: "sourceKind")
        missing["items"] = missingItems
        XCTAssertThrowsError(try AnalyzerClient.decode(data(missing), mode: .meal))

        var invalid = try responseObject(mode: .meal)
        var invalidItems = try XCTUnwrap(invalid["items"] as? [[String: Any]])
        invalidItems[0]["sourceKind"] = "catalog_or_label"
        invalid["items"] = invalidItems
        XCTAssertThrowsError(try AnalyzerClient.decode(data(invalid), mode: .meal))

        var observed = try responseObject(mode: .meal)
        var observedItems = try XCTUnwrap(observed["items"] as? [[String: Any]])
        observedItems[0]["sourceKind"] = "label_observed"
        observed["items"] = observedItems
        let result = try AnalyzerClient.decode(data(observed), mode: .meal)

        XCTAssertEqual(result.items.first?.mealItem().nutritionProvenance?.sourceKind, .labelObserved)
    }

    func testPersistedEncodingRetainsRequiredNullFields() throws {
        var object = try responseObject(mode: .meal)
        var items = try XCTUnwrap(object["items"] as? [[String: Any]])
        items[0]["proteinGrams"] = NSNull()
        items[0]["carbohydrateGrams"] = NSNull()
        items[0]["fatGrams"] = NSNull()
        object["items"] = items
        let result = try AnalyzerClient.decode(data(object), mode: .meal)

        let persisted = try JSONEncoder().encode(result)
        XCTAssertEqual(
            try AnalyzerClient.decode(persisted, mode: .meal),
            result
        )
        let persistedObject = try XCTUnwrap(
            JSONSerialization.jsonObject(with: persisted) as? [String: Any]
        )
        XCTAssertTrue(persistedObject["nutritionLabel"] is NSNull)
        let persistedItems = try XCTUnwrap(persistedObject["items"] as? [[String: Any]])
        XCTAssertTrue(persistedItems[0]["proteinGrams"] is NSNull)
        XCTAssertTrue(persistedItems[0]["carbohydrateGrams"] is NSNull)
        XCTAssertTrue(persistedItems[0]["fatGrams"] is NSNull)
    }

    func testMapsNonSuccessAndMalformedBodiesWithoutLeakingServerBody() async throws {
        let serverFailure = AnalyzerTransportSpy(
            data: Data("private upstream error".utf8),
            statusCode: 503
        )
        let serverClient = AnalyzerClient(transport: serverFailure)
        await XCTAssertThrowsErrorAsync(try await serverClient.analyze(
            requestID: UUID(),
            mode: .meal,
            imageData: Data([0xff, 0xd8, 0xff, 0xd9]),
            hints: nil
        )) { error in
            XCTAssertEqual(error as? AnalyzerClientError, .server(statusCode: 503))
        }

        let malformed = AnalyzerTransportSpy(data: Data("{}".utf8), statusCode: 200)
        let malformedClient = AnalyzerClient(transport: malformed)
        await XCTAssertThrowsErrorAsync(try await malformedClient.analyze(
            requestID: UUID(),
            mode: .meal,
            imageData: Data([0xff, 0xd8, 0xff, 0xd9]),
            hints: nil
        )) { error in
            XCTAssertEqual(error as? AnalyzerClientError, .invalidResponse)
        }
    }

    func testMapsAppAttestConnectivityFailureToNetworkError() async {
        let transport = FailingAnalyzerTransport(
            error: AppAttestClientError.network(.notConnectedToInternet)
        )
        let client = AnalyzerClient(transport: transport)

        await XCTAssertThrowsErrorAsync(try await client.analyze(
            requestID: UUID(),
            mode: .meal,
            imageData: Data([0xff, 0xd8, 0xff, 0xd9]),
            hints: nil
        )) { error in
            XCTAssertEqual(
                error as? AnalyzerClientError,
                .network(code: .notConnectedToInternet)
            )
        }
    }

    func testMapsAppAttestServerFailureToServerError() async {
        let transport = FailingAnalyzerTransport(
            error: AppAttestClientError.server(statusCode: 429)
        )
        let client = AnalyzerClient(transport: transport)

        await XCTAssertThrowsErrorAsync(try await client.analyze(
            requestID: UUID(),
            mode: .meal,
            imageData: Data([0xff, 0xd8, 0xff, 0xd9]),
            hints: nil
        )) { error in
            XCTAssertEqual(error as? AnalyzerClientError, .server(statusCode: 429))
        }
    }

    private func responseData(mode: MealCaptureMode) throws -> Data {
        data(try responseObject(mode: mode))
    }

    private func responseObject(mode: MealCaptureMode) throws -> [String: Any] {
        var object: [String: Any] = [
            "schemaVersion": 3,
            "model": "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4",
            "items": [[
                "name": "Grain bowl",
                "amount": 1,
                "unit": "bowl",
                "calories": 540,
                "proteinGrams": 22,
                "carbohydrateGrams": 68,
                "fatGrams": 18,
                "confidence": "medium",
                "sourceKind": "model_estimated",
            ]],
            "calorieRange": ["lower": 480, "upper": 620],
            "clarificationPrompts": [[
                "code": "dressing",
                "question": "Was dressing included?",
            ]],
        ]
        if mode == .nutritionLabel {
            object["nutritionLabel"] = [
                "servingSizeAmount": 30,
                "servingSizeUnit": "g",
                "servingsPerContainer": 4,
                "caloriesPerServing": 160,
                "proteinGramsPerServing": 5,
                "carbohydrateGramsPerServing": 24,
                "fatGramsPerServing": 6,
                "confidence": "high",
            ]
        } else {
            object["nutritionLabel"] = NSNull()
        }
        return object
    }

    private func data(_ object: [String: Any]) -> Data {
        try! JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])
    }
}

private actor AnalyzerTransportSpy: AnalyzerAuthorizedTransport {
    private let data: Data
    private let statusCode: Int
    private var body: AppAttestAnalyzeBody?
    private var path: String?

    init(data: Data, statusCode: Int) {
        self.data = data
        self.statusCode = statusCode
    }

    func sendAuthorizedRequest(
        body: AppAttestAnalyzeBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse) {
        self.body = body
        self.path = path
        let response = HTTPURLResponse(
            url: URL(string: "https://analyzer.example/v1/analyze")!,
            statusCode: statusCode,
            httpVersion: "HTTP/1.1",
            headerFields: nil
        )!
        return (data, response)
    }

    func lastBody() -> AppAttestAnalyzeBody? { body }
    func lastPath() -> String? { path }
}
private struct FailingAnalyzerTransport: AnalyzerAuthorizedTransport {
    let error: Error

    func sendAuthorizedRequest(
        body: AppAttestAnalyzeBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse) {
        throw error
    }
}


private func XCTAssertThrowsErrorAsync<T>(
    _ expression: @autoclosure () async throws -> T,
    _ verify: (Error) -> Void,
    file: StaticString = #filePath,
    line: UInt = #line
) async {
    do {
        _ = try await expression()
        XCTFail("Expected error", file: file, line: line)
    } catch {
        verify(error)
    }
}
