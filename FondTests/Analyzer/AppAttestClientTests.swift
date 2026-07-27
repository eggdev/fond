import CryptoKit
import Foundation
import XCTest
@testable import Fond

private enum FakeFailure: Error {
    case failed
}

private actor FakeAttester: AppAttesting {
    nonisolated let isSupported: Bool
    private let generatedKeys: [String]
    private var nextGeneratedKey = 0
    private(set) var generatedCount = 0
    private(set) var attestedKeyIds: [String] = []
    private(set) var attestationHashes: [Data] = []
    private(set) var assertionKeyIds: [String] = []
    private(set) var assertionHashes: [Data] = []
    private let assertionError: Error?
    /// Keys whose Secure Enclave counterpart no longer exists. Reinstalling the
    /// app does exactly this: the key id survives in the keychain while the key
    /// itself is destroyed, so signing fails on the device.
    private let assertionFailingKeyIds: Set<String>

    init(
        isSupported: Bool = true,
        generatedKeys: [String] = [Data(repeating: 0x42, count: 32).base64EncodedString()],
        assertionError: Error? = nil,
        assertionFailingKeyIds: Set<String> = []
    ) {
        self.isSupported = isSupported
        self.generatedKeys = generatedKeys
        self.assertionError = assertionError
        self.assertionFailingKeyIds = assertionFailingKeyIds
    }

    func generateKey() async throws -> String {
        defer {
            generatedCount += 1
            nextGeneratedKey += 1
        }
        guard generatedKeys.indices.contains(nextGeneratedKey) else {
            throw FakeFailure.failed
        }
        return generatedKeys[nextGeneratedKey]
    }

    func attestKey(_ keyId: String, clientDataHash: Data) async throws -> Data {
        attestedKeyIds.append(keyId)
        attestationHashes.append(clientDataHash)
        return Data("attestation:\(keyId)".utf8)
    }

    func generateAssertion(_ keyId: String, clientDataHash: Data) async throws -> Data {
        if let assertionError {
            throw assertionError
        }
        if assertionFailingKeyIds.contains(keyId) {
            throw AppAttestClientError.assertionFailed
        }
        assertionKeyIds.append(keyId)
        assertionHashes.append(clientDataHash)
        return Data("assertion:\(keyId)".utf8)
    }

    func snapshot() -> (
        generatedCount: Int,
        attestedKeyIds: [String],
        attestationHashes: [Data],
        assertionKeyIds: [String],
        assertionHashes: [Data]
    ) {
        (
            generatedCount,
            attestedKeyIds,
            attestationHashes,
            assertionKeyIds,
            assertionHashes
        )
    }
}

private actor FakeKeyStore: AppAttestKeyStoring {
    private var keyId: String?
    private(set) var saved: [String] = []
    private(set) var deleteCount = 0

    init(keyId: String? = nil) {
        self.keyId = keyId
    }

    func loadKeyId() async throws -> String? { keyId }

    func saveKeyId(_ keyId: String) async throws {
        self.keyId = keyId
        saved.append(keyId)
    }

    func deleteKeyId() async throws {
        keyId = nil
        deleteCount += 1
    }

    func snapshot() -> (keyId: String?, saved: [String], deleteCount: Int) {
        (keyId, saved, deleteCount)
    }
}

private actor FakeTransport: AppAttestTransport {
    enum Step {
        case response(status: Int, json: String)
        case failure(URLError)
    }

    private var steps: [Step]
    private(set) var requests: [URLRequest] = []

    init(_ steps: [Step]) {
        self.steps = steps
    }

    func data(for request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        requests.append(request)
        guard !steps.isEmpty else { throw FakeFailure.failed }
        let step = steps.removeFirst()
        switch step {
        case let .failure(error):
            throw error
        case let .response(status, json):
            let response = try XCTUnwrap(HTTPURLResponse(
                url: try XCTUnwrap(request.url),
                statusCode: status,
                httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "application/json"]
            ))
            return (Data(json.utf8), response)
        }
    }

    func recordedRequests() -> [URLRequest] { requests }
}
private actor BlockingAnalyzeTransport: AppAttestTransport {
    private var challengeCount = 0
    private var analyzeCount = 0
    private var firstAnalyzeStarted: [CheckedContinuation<Void, Never>] = []
    private var firstAnalyzeRelease: CheckedContinuation<Void, Never>?

    func data(for request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let path = try XCTUnwrap(request.url?.path)
        switch path {
        case "/v1/attest/challenge":
            challengeCount += 1
            return try response(
                request: request,
                status: 200,
                json: """
                {"schemaVersion":1,"challenge":"challenge-\(challengeCount)","expiresAt":1890000000000}
                """
            )
        case "/v1/analyze":
            analyzeCount += 1
            if analyzeCount == 1 {
                let waiters = firstAnalyzeStarted
                firstAnalyzeStarted.removeAll()
                waiters.forEach { $0.resume() }
                await withCheckedContinuation { continuation in
                    firstAnalyzeRelease = continuation
                }
            }
            return try response(request: request, status: 200, json: "{}")
        default:
            throw FakeFailure.failed
        }
    }

    func waitForFirstAnalyze() async {
        guard analyzeCount == 0 else { return }
        await withCheckedContinuation { continuation in
            firstAnalyzeStarted.append(continuation)
        }
    }

    func releaseFirstAnalyze() {
        firstAnalyzeRelease?.resume()
        firstAnalyzeRelease = nil
    }

    func counts() -> (challenges: Int, analyses: Int) {
        (challengeCount, analyzeCount)
    }

    private func response(
        request: URLRequest,
        status: Int,
        json: String
    ) throws -> (Data, HTTPURLResponse) {
        let response = try XCTUnwrap(HTTPURLResponse(
            url: try XCTUnwrap(request.url),
            statusCode: status,
            httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": "application/json"]
        ))
        return (Data(json.utf8), response)
    }
}

final class AppAttestClientTests: XCTestCase {
    private let baseURL = URL(string: "https://analyzer.example")!
    private let firstKeyId = Data(repeating: 0x41, count: 32).base64EncodedString()
    private let secondKeyId = Data(repeating: 0x42, count: 32).base64EncodedString()
    private let requestId = UUID(uuidString: "123E4567-E89B-42D3-A456-426614174000")!
    private let imageData = Data([0xff, 0xd8, 0xff, 0xd9])

    func testDefaultTimeoutAllowsColdPrivateInference() {
        XCTAssertEqual(AppAttestClient.defaultTimeout, 65)
    }

    func testLiveTransportWaitsForTailnetConnectivity() {
        XCTAssertTrue(URLSessionAppAttestTransport.liveConfiguration().waitsForConnectivity)
    }

    func testAuthorizedRequestsRemainOrderedAcrossTheAssertionResponseLifecycle() async throws {
        let attester = FakeAttester()
        let keyStore = FakeKeyStore(keyId: firstKeyId)
        let transport = BlockingAnalyzeTransport()
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)
        let firstBody = AppAttestAnalyzeBody(
            requestId: requestId,
            mode: .meal,
            imageData: imageData,
            hints: nil
        )
        let secondBody = AppAttestAnalyzeBody(
            requestId: UUID(),
            mode: .meal,
            imageData: imageData,
            hints: nil
        )

        async let first = client.sendAuthorizedRequest(body: firstBody, path: "/v1/analyze")
        await transport.waitForFirstAnalyze()
        async let second = client.sendAuthorizedRequest(body: secondBody, path: "/v1/analyze")
        for _ in 0..<20 {
            await Task.yield()
        }

        let blockedCounts = await transport.counts()
        XCTAssertEqual(blockedCounts.challenges, 1)
        XCTAssertEqual(blockedCounts.analyses, 1)

        await transport.releaseFirstAnalyze()
        _ = try await (first, second)
        let finalCounts = await transport.counts()
        XCTAssertEqual(finalCounts.challenges, 2)
        XCTAssertEqual(finalCounts.analyses, 2)
    }

    func testCanonicalPayloadMatchesWorkerByteFixture() throws {
        let payload = try AppAttestClient.canonicalPayload(
            requestId: requestId,
            mode: .meal,
            mimeType: "image/jpeg",
            imageSHA256: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
            hints: "sauce on side",
            challenge: "challenge-123"
        )
        let expected = "{\"challenge\":\"challenge-123\",\"hints\":\"sauce on side\",\"imageSHA256\":\"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef\",\"mimeType\":\"image/jpeg\",\"mode\":\"meal\",\"requestId\":\"123e4567-e89b-42d3-a456-426614174000\"}"

        XCTAssertEqual(payload, Data(expected.utf8))
        XCTAssertEqual(
            SHA256.hash(data: payload).map { String(format: "%02x", $0) }.joined(),
            "056cd080fec09bdc9a66b45057db5790669b598e7cb4c38a0e55415a26417a45"
        )
    }

    func testBarcodeCanonicalPayloadMatchesGatewayContract() throws {
        let payload = try AppAttestClient.canonicalBarcodePayload(
            requestId: requestId,
            barcode: "036000291452",
            challenge: "challenge-123"
        )
        let expected = "{\"barcode\":\"036000291452\",\"challenge\":\"challenge-123\",\"requestId\":\"123e4567-e89b-42d3-a456-426614174000\"}"

        XCTAssertEqual(payload, Data(expected.utf8))
    }

    func testAuthorizedBarcodeRequestUsesSchemaOneWireBodyAndAssertionHeaders() async throws {
        let attester = FakeAttester()
        let keyStore = FakeKeyStore(keyId: firstKeyId)
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("barcode-challenge")),
        ])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        let request = try await client.authorizedBarcodeRequest(
            body: AppAttestBarcodeBody(requestId: requestId, barcode: "036000291452"),
            path: "/v1/barcode"
        )

        XCTAssertEqual(request.url?.path, "/v1/barcode")
        XCTAssertEqual(request.value(forHTTPHeaderField: "X-App-Attest-Key-Id"), firstKeyId)
        XCTAssertNotNil(request.value(forHTTPHeaderField: "X-App-Attest-Assertion"))
        let body = try json(request)
        XCTAssertEqual(body["schemaVersion"] as? Int, 1)
        XCTAssertEqual(body["requestId"] as? String, requestId.uuidString.lowercased())
        XCTAssertEqual(body["barcode"] as? String, "036000291452")
        XCTAssertEqual(body["challenge"] as? String, "barcode-challenge")
    }

    func testCanonicalPayloadEncodesNilHintsAsExplicitJSONNull() throws {
        let payload = try AppAttestClient.canonicalPayload(
            requestId: requestId,
            mode: .meal,
            mimeType: "image/jpeg",
            imageSHA256: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
            hints: nil,
            challenge: "challenge-123"
        )
        let expected = "{\"challenge\":\"challenge-123\",\"hints\":null,\"imageSHA256\":\"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef\",\"mimeType\":\"image/jpeg\",\"mode\":\"meal\",\"requestId\":\"123e4567-e89b-42d3-a456-426614174000\"}"

        XCTAssertEqual(payload, Data(expected.utf8))
    }

    func testCanonicalPayloadBindsTextOnlyNullImageFields() throws {
        let payload = try AppAttestClient.canonicalPayload(
            requestId: requestId,
            mode: .meal,
            mimeType: nil,
            imageSHA256: nil,
            hints: "Lunch: lentil soup and toast",
            challenge: "challenge-123"
        )
        let expected = "{\"challenge\":\"challenge-123\",\"hints\":\"Lunch: lentil soup and toast\",\"imageSHA256\":null,\"mimeType\":null,\"mode\":\"meal\",\"requestId\":\"123e4567-e89b-42d3-a456-426614174000\"}"

        XCTAssertEqual(payload, Data(expected.utf8))
    }

    func testPersistedKeySkipsGenerationAndAttestation() async throws {
        let attester = FakeAttester(generatedKeys: [secondKeyId])
        let keyStore = FakeKeyStore(keyId: firstKeyId)
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("assertion-challenge")),
        ])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        _ = try await client.authorizedRequest(body: analyzeBody(), path: "/v1/analyze")

        let attesterState = await attester.snapshot()
        XCTAssertEqual(attesterState.generatedCount, 0)
        XCTAssertEqual(attesterState.attestedKeyIds, [])
        XCTAssertEqual(attesterState.assertionKeyIds, [firstKeyId])
        let storedKey = await keyStore.snapshot().keyId
        XCTAssertEqual(storedKey, firstKeyId)
    }

    func testFirstRequestGeneratesThenAttestsAndPersistsOnlyKeyId() async throws {
        let attester = FakeAttester(generatedKeys: [secondKeyId])
        let keyStore = FakeKeyStore()
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("attestation-challenge")),
            .response(status: 204, json: ""),
            .response(status: 200, json: challengeJSON("assertion-challenge")),
        ])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        _ = try await client.authorizedRequest(body: analyzeBody(), path: "/v1/analyze")

        let attesterState = await attester.snapshot()
        XCTAssertEqual(attesterState.generatedCount, 1)
        XCTAssertEqual(attesterState.attestedKeyIds, [secondKeyId])
        XCTAssertEqual(
            attesterState.attestationHashes,
            [Data(SHA256.hash(data: Data("attestation-challenge".utf8)))]
        )
        let keyState = await keyStore.snapshot()
        XCTAssertEqual(keyState.keyId, secondKeyId)
        XCTAssertEqual(keyState.saved, [secondKeyId])
        XCTAssertEqual(keyState.deleteCount, 0)

        let requests = await transport.recordedRequests()
        XCTAssertEqual(requests.map { $0.url?.path }, [
            "/v1/attest/challenge",
            "/v1/attest",
            "/v1/attest/challenge",
        ])
        XCTAssertEqual(try json(requests[0])["keyId"] as? String, secondKeyId)
        XCTAssertEqual(try json(requests[1])["keyId"] as? String, secondKeyId)
        XCTAssertNil(try json(requests[1])["publicKey"])
        XCTAssertNil(try json(requests[1])["receipt"])
    }

    func testAuthorizedRequestUsesAssertionHeadersAndExactBodyContract() async throws {
        let attester = FakeAttester()
        let keyStore = FakeKeyStore(keyId: firstKeyId)
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("assertion-challenge")),
        ])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        let request = try await client.authorizedRequest(
            body: analyzeBody(hints: "one tbsp oil"),
            path: "/v1/analyze"
        )

        XCTAssertEqual(request.httpMethod, "POST")
        XCTAssertEqual(request.url, baseURL.appending(path: "/v1/analyze"))
        XCTAssertEqual(request.value(forHTTPHeaderField: "Content-Type"), "application/json")
        XCTAssertEqual(request.value(forHTTPHeaderField: "X-App-Attest-Key-Id"), firstKeyId)
        XCTAssertEqual(
            request.value(forHTTPHeaderField: "X-App-Attest-Assertion"),
            Data("assertion:\(firstKeyId)".utf8).base64EncodedString()
        )

        let body = try json(request)
        XCTAssertEqual(body["schemaVersion"] as? Int, 3)
        XCTAssertEqual(body["requestId"] as? String, requestId.uuidString.lowercased())
        XCTAssertEqual(body["mode"] as? String, "meal")
        XCTAssertEqual(body["mimeType"] as? String, "image/jpeg")
        XCTAssertEqual(body["imageBase64"] as? String, imageData.base64EncodedString())
        XCTAssertEqual(
            body["imageSHA256"] as? String,
            SHA256.hash(data: imageData).map { String(format: "%02x", $0) }.joined()
        )
        XCTAssertEqual(body["hints"] as? String, "one tbsp oil")
        XCTAssertEqual(body["challenge"] as? String, "assertion-challenge")
        XCTAssertEqual(Set(body.keys), Set([
            "schemaVersion", "requestId", "mode", "imageBase64", "mimeType",
            "imageSHA256", "hints", "challenge",
        ]))

        let canonical = try AppAttestClient.canonicalPayload(
            requestId: requestId,
            mode: .meal,
            mimeType: "image/jpeg",
            imageSHA256: body["imageSHA256"] as? String,
            hints: "one tbsp oil",
            challenge: "assertion-challenge"
        )
        let assertionHashes = await attester.snapshot().assertionHashes
        XCTAssertEqual(assertionHashes, [Data(SHA256.hash(data: canonical))])
    }

    func testAuthorizedRequestEncodesNilHintsAsNullAndSignsThoseExactBytes() async throws {
        let attester = FakeAttester()
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("assertion-challenge")),
        ])
        let client = makeClient(
            attester: attester,
            keyStore: FakeKeyStore(keyId: firstKeyId),
            transport: transport
        )

        let request = try await client.authorizedRequest(body: analyzeBody(), path: "/v1/analyze")
        let body = try json(request)
        XCTAssertTrue(body["hints"] is NSNull)
        XCTAssertEqual(Set(body.keys), Set([
            "schemaVersion", "requestId", "mode", "imageBase64", "mimeType",
            "imageSHA256", "hints", "challenge",
        ]))

        let canonical = try AppAttestClient.canonicalPayload(
            requestId: requestId,
            mode: .meal,
            mimeType: "image/jpeg",
            imageSHA256: body["imageSHA256"] as? String,
            hints: nil,
            challenge: "assertion-challenge"
        )
        let expected = "{\"challenge\":\"assertion-challenge\",\"hints\":null,\"imageSHA256\":\"32461d5bd1773012acef0ba15636752949bd7c2ce50f9172159d9f56cf0dd9af\",\"mimeType\":\"image/jpeg\",\"mode\":\"meal\",\"requestId\":\"123e4567-e89b-42d3-a456-426614174000\"}"
        XCTAssertEqual(canonical, Data(expected.utf8))
        let assertionHashes = await attester.snapshot().assertionHashes
        XCTAssertEqual(assertionHashes, [Data(SHA256.hash(data: canonical))])
    }

    func testAuthorizedTextOnlyRequestSignsExplicitNullImageFields() async throws {
        let attester = FakeAttester()
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("assertion-challenge")),
        ])
        let client = makeClient(
            attester: attester,
            keyStore: FakeKeyStore(keyId: firstKeyId),
            transport: transport
        )

        let request = try await client.authorizedRequest(
            body: AppAttestAnalyzeBody(
                requestId: requestId,
                mode: .meal,
                imageData: nil,
                hints: "Lunch: lentil soup and toast"
            ),
            path: "/v1/analyze"
        )
        let body = try json(request)
        XCTAssertEqual(body["schemaVersion"] as? Int, 3)
        XCTAssertTrue(body["imageBase64"] is NSNull)
        XCTAssertTrue(body["mimeType"] is NSNull)
        XCTAssertTrue(body["imageSHA256"] is NSNull)
        XCTAssertEqual(body["hints"] as? String, "Lunch: lentil soup and toast")

        let canonical = try AppAttestClient.canonicalPayload(
            requestId: requestId,
            mode: .meal,
            mimeType: nil,
            imageSHA256: nil,
            hints: "Lunch: lentil soup and toast",
            challenge: "assertion-challenge"
        )
        let assertionHashes = await attester.snapshot().assertionHashes
        XCTAssertEqual(assertionHashes, [Data(SHA256.hash(data: canonical))])
    }

    func testServerKeyInvalidDeletesOnceReattestsAndRetriesOnce() async throws {
        let attester = FakeAttester(generatedKeys: [secondKeyId])
        let keyStore = FakeKeyStore(keyId: firstKeyId)
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("old-assertion")),
            .response(status: 401, json: errorJSON("key_invalid")),
            .response(status: 200, json: challengeJSON("new-attestation")),
            .response(status: 204, json: ""),
            .response(status: 200, json: challengeJSON("new-assertion")),
            .response(status: 200, json: "{\"schemaVersion\":1}"),
        ])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        let (data, response) = try await client.sendAuthorizedRequest(
            body: analyzeBody(),
            path: "/v1/analyze"
        )

        XCTAssertEqual(response.statusCode, 200)
        XCTAssertEqual(String(decoding: data, as: UTF8.self), "{\"schemaVersion\":1}")
        let keyState = await keyStore.snapshot()
        XCTAssertEqual(keyState.deleteCount, 1)
        XCTAssertEqual(keyState.keyId, secondKeyId)
        XCTAssertEqual(keyState.saved, [secondKeyId])
        let generatedCount = await attester.snapshot().generatedCount
        let requestPaths = await transport.recordedRequests().map { $0.url?.path }
        XCTAssertEqual(generatedCount, 1)
        XCTAssertEqual(requestPaths, [
            "/v1/attest/challenge", "/v1/analyze",
            "/v1/attest/challenge", "/v1/attest",
            "/v1/attest/challenge", "/v1/analyze",
        ])
    }

    func testSecondServerKeyInvalidFailsWithoutAnotherReset() async throws {
        let attester = FakeAttester(generatedKeys: [secondKeyId])
        let keyStore = FakeKeyStore(keyId: firstKeyId)
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("old-assertion")),
            .response(status: 401, json: errorJSON("key_invalid")),
            .response(status: 200, json: challengeJSON("new-attestation")),
            .response(status: 204, json: ""),
            .response(status: 200, json: challengeJSON("new-assertion")),
            .response(status: 401, json: errorJSON("key_invalid")),
        ])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        do {
            _ = try await client.sendAuthorizedRequest(body: analyzeBody(), path: "/v1/analyze")
            XCTFail("Expected key_invalid")
        } catch let error as AppAttestClientError {
            XCTAssertEqual(error, .keyInvalid)
        }
        let resetCount = await keyStore.snapshot().deleteCount
        let generatedCount = await attester.snapshot().generatedCount
        XCTAssertEqual(resetCount, 1)
        XCTAssertEqual(generatedCount, 1)
    }

    /// Reinstalling the app destroys the Secure Enclave key while the key id
    /// survives in the keychain, so signing fails on the device and no request
    /// is ever sent. That used to be terminal: the 401 recovery could not fire
    /// because there was no response to inspect, and every captured meal sat in
    /// manual retry for good.
    func testALocalAssertionFailureReattestsInsteadOfFailingForever() async throws {
        let attester = FakeAttester(
            generatedKeys: [secondKeyId],
            assertionFailingKeyIds: [firstKeyId]
        )
        let keyStore = FakeKeyStore(keyId: firstKeyId)
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("doomed-assertion")),
            .response(status: 200, json: challengeJSON("new-attestation")),
            .response(status: 204, json: ""),
            .response(status: 200, json: challengeJSON("new-assertion")),
            .response(status: 200, json: "{\"schemaVersion\":1}"),
        ])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        let (data, response) = try await client.sendAuthorizedRequest(
            body: analyzeBody(),
            path: "/v1/analyze"
        )

        XCTAssertEqual(response.statusCode, 200)
        XCTAssertEqual(String(decoding: data, as: UTF8.self), "{\"schemaVersion\":1}")
        let keyState = await keyStore.snapshot()
        XCTAssertEqual(keyState.deleteCount, 1, "The unusable key id must be discarded")
        XCTAssertEqual(keyState.keyId, secondKeyId)
        let requestPaths = await transport.recordedRequests().map { $0.url?.path }
        XCTAssertEqual(requestPaths, [
            "/v1/attest/challenge",
            "/v1/attest/challenge", "/v1/attest",
            "/v1/attest/challenge", "/v1/analyze",
        ], "The doomed attempt must not reach /v1/analyze")
    }

    func testARepeatedLocalAssertionFailureGivesUpRatherThanLooping() async throws {
        let attester = FakeAttester(
            generatedKeys: [secondKeyId],
            assertionFailingKeyIds: [firstKeyId, secondKeyId]
        )
        let keyStore = FakeKeyStore(keyId: firstKeyId)
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON("doomed-assertion")),
            .response(status: 200, json: challengeJSON("new-attestation")),
            .response(status: 204, json: ""),
            .response(status: 200, json: challengeJSON("also-doomed")),
        ])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        do {
            _ = try await client.sendAuthorizedRequest(body: analyzeBody(), path: "/v1/analyze")
            XCTFail("A key that cannot sign twice should surface, not retry forever")
        } catch let error as AppAttestClientError {
            XCTAssertEqual(error, .assertionFailed)
        }
        let resetCount = await keyStore.snapshot().deleteCount
        XCTAssertEqual(resetCount, 1)
    }

    func testUnsupportedServiceFailsClosedWithoutNetworkTraffic() async throws {
        let attester = FakeAttester(isSupported: false)
        let keyStore = FakeKeyStore()
        let transport = FakeTransport([])
        let client = makeClient(attester: attester, keyStore: keyStore, transport: transport)

        do {
            _ = try await client.authorizedRequest(body: analyzeBody(), path: "/v1/analyze")
            XCTFail("Expected unsupported App Attest")
        } catch let error as AppAttestClientError {
            XCTAssertEqual(error, .unsupported)
        }
        let requestCount = await transport.recordedRequests().count
        let generatedCount = await attester.snapshot().generatedCount
        XCTAssertEqual(requestCount, 0)
        XCTAssertEqual(generatedCount, 0)
    }

    func testRejectsInvalidAndOversizeJPEGsBeforeKeyOrNetworkWork() async throws {
        let attester = FakeAttester()
        let transport = FakeTransport([])
        let client = makeClient(
            attester: attester,
            keyStore: FakeKeyStore(keyId: firstKeyId),
            transport: transport
        )
        let invalid = AppAttestAnalyzeBody(
            requestId: requestId,
            mode: .meal,
            imageData: Data([0x89, 0x50, 0x4e, 0x47]),
            hints: nil
        )
        var oversizeBytes = Data(repeating: 0, count: 4 * 1_024 * 1_024 + 1)
        oversizeBytes.replaceSubrange(0..<3, with: [0xff, 0xd8, 0xff])
        let oversize = AppAttestAnalyzeBody(
            requestId: requestId,
            mode: .meal,
            imageData: oversizeBytes,
            hints: nil
        )

        do {
            _ = try await client.authorizedRequest(body: invalid, path: "/v1/analyze")
            XCTFail("Expected invalid image")
        } catch let error as AppAttestClientError {
            XCTAssertEqual(error, .invalidImage)
        }
        do {
            _ = try await client.authorizedRequest(body: oversize, path: "/v1/analyze")
            XCTFail("Expected oversized image")
        } catch let error as AppAttestClientError {
            XCTAssertEqual(error, .imageTooLarge)
        }
        let generatedCount = await attester.snapshot().generatedCount
        let requestCount = await transport.recordedRequests().count
        XCTAssertEqual(generatedCount, 0)
        XCTAssertEqual(requestCount, 0)
    }

    func testRejectsOversizeChallengeBeforeCreatingAssertion() async throws {
        let attester = FakeAttester()
        let transport = FakeTransport([
            .response(status: 200, json: challengeJSON(String(repeating: "a", count: 4_097))),
        ])
        let client = makeClient(
            attester: attester,
            keyStore: FakeKeyStore(keyId: firstKeyId),
            transport: transport
        )

        do {
            _ = try await client.authorizedRequest(body: analyzeBody(), path: "/v1/analyze")
            XCTFail("Expected oversized challenge rejection")
        } catch let error as AppAttestClientError {
            XCTAssertEqual(error, .invalidServerResponse)
        }
        let assertionHashes = await attester.snapshot().assertionHashes
        let requestCount = await transport.recordedRequests().count
        XCTAssertEqual(assertionHashes, [])
        XCTAssertEqual(requestCount, 1)
    }

    func testTimeoutAndAppAttestErrorsArePrivacySafe() async throws {
        let timedOutTransport = FakeTransport([.failure(URLError(.timedOut))])
        let timedOutClient = makeClient(
            attester: FakeAttester(),
            keyStore: FakeKeyStore(keyId: firstKeyId),
            transport: timedOutTransport
        )
        do {
            _ = try await timedOutClient.authorizedRequest(body: analyzeBody(), path: "/v1/analyze")
            XCTFail("Expected timeout")
        } catch let error as AppAttestClientError {
            XCTAssertEqual(error, .network(.timedOut))
        }

        let failingClient = makeClient(
            attester: FakeAttester(assertionError: FakeFailure.failed),
            keyStore: FakeKeyStore(keyId: firstKeyId),
            transport: FakeTransport([
                .response(status: 200, json: challengeJSON("assertion-challenge")),
            ])
        )
        do {
            _ = try await failingClient.authorizedRequest(body: analyzeBody(), path: "/v1/analyze")
            XCTFail("Expected assertion failure")
        } catch let error as AppAttestClientError {
            XCTAssertEqual(error, .assertionFailed)
            XCTAssertFalse(String(describing: error).contains("private"))
        }
    }

    private func makeClient(
        attester: FakeAttester,
        keyStore: FakeKeyStore,
        transport: any AppAttestTransport
    ) -> AppAttestClient {
        AppAttestClient(
            baseURL: baseURL,
            attester: attester,
            keyStore: keyStore,
            transport: transport,
            timeout: 12
        )
    }

    private func analyzeBody(hints: String? = nil) -> AppAttestAnalyzeBody {
        AppAttestAnalyzeBody(
            requestId: requestId,
            mode: .meal,
            imageData: imageData,
            hints: hints
        )
    }

    private func challengeJSON(_ challenge: String) -> String {
        "{\"schemaVersion\":1,\"challenge\":\"\(challenge)\",\"expiresAt\":1890000000000}"
    }

    private func errorJSON(_ code: String) -> String {
        "{\"schemaVersion\":1,\"error\":{\"code\":\"\(code)\",\"requestId\":null}}"
    }

    private func json(_ request: URLRequest) throws -> [String: Any] {
        let body = try XCTUnwrap(request.httpBody)
        return try XCTUnwrap(JSONSerialization.jsonObject(with: body) as? [String: Any])
    }
}
