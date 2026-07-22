import Foundation
import XCTest
@testable import Fond

final class AnalyzerClientTests: XCTestCase {
    func testUsesAuthenticatedTransportAndDecodesVersionOneResult() async throws {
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

        XCTAssertEqual(result.schemaVersion, 1)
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

    func testRejectsUnknownSchemaVersionExtraFieldsAndWrongModePayload() throws {
        var futureVersion = try responseObject(mode: .meal)
        futureVersion["schemaVersion"] = 2
        XCTAssertThrowsError(try AnalyzerClient.decode(data(futureVersion), mode: .meal)) { error in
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

    private func responseData(mode: MealCaptureMode) throws -> Data {
        data(try responseObject(mode: mode))
    }

    private func responseObject(mode: MealCaptureMode) throws -> [String: Any] {
        var object: [String: Any] = [
            "schemaVersion": 1,
            "model": "gpt-4.1-mini",
            "items": [[
                "name": "Grain bowl",
                "amount": 1,
                "unit": "bowl",
                "calories": 540,
                "proteinGrams": 22,
                "carbohydrateGrams": 68,
                "fatGrams": 18,
                "confidence": "medium",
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
