import CryptoKit
import DeviceCheck
import Foundation
import Security

private extension KeyedEncodingContainer {
    mutating func encodeExplicitNull<T: Encodable>(
        _ value: T?,
        forKey key: Key
    ) throws {
        if let value {
            try encode(value, forKey: key)
        } else {
            try encodeNil(forKey: key)
        }
    }
}

protocol AppAttesting: Sendable {
    var isSupported: Bool { get }
    func generateKey() async throws -> String
    func attestKey(_ keyId: String, clientDataHash: Data) async throws -> Data
    func generateAssertion(_ keyId: String, clientDataHash: Data) async throws -> Data
}

protocol AppAttestKeyStoring: Sendable {
    func loadKeyId() async throws -> String?
    func saveKeyId(_ keyId: String) async throws
    func deleteKeyId() async throws
}

protocol AppAttestTransport: Sendable {
    func data(for request: URLRequest) async throws -> (Data, HTTPURLResponse)
}

enum AppAttestCaptureMode: String, Codable, Sendable {
    case meal
    case nutritionLabel = "nutrition_label"
}

struct AppAttestAnalyzeBody: Equatable, Sendable {
    let requestId: UUID
    let mode: AppAttestCaptureMode
    let imageData: Data?
    let hints: String?

    init(
        requestId: UUID,
        mode: AppAttestCaptureMode,
        imageData: Data?,
        hints: String?
    ) {
        self.requestId = requestId
        self.mode = mode
        self.imageData = imageData
        self.hints = hints
    }
}

struct AppAttestBarcodeBody: Equatable, Sendable {
    let requestId: UUID
    let barcode: String
}

struct AppAttestFoodSearchBody: Equatable, Sendable {
    let requestId: UUID
    let query: String
}

enum AppAttestClientError: Error, Equatable, Sendable {
    case unsupported
    case invalidImage
    case invalidInput
    case imageTooLarge
    case invalidConfiguration
    case keyStoreFailed
    case keyGenerationFailed
    case attestationFailed
    case assertionFailed
    case invalidServerResponse
    case keyInvalid
    case server(statusCode: Int)
    case network(URLError.Code)
}

actor AppAttestClient {
    private struct ChallengeResponse: Decodable {
        let challenge: String
        let expiresAt: Int64
    }

    private struct ErrorResponse: Decodable {
        struct ErrorBody: Decodable {
            let code: String
        }
        let error: ErrorBody
    }

    private struct ChallengeRequest: Encodable {
        let keyId: String
    }

    private struct AttestationRequest: Encodable {
        let keyId: String
        let challenge: String
        let attestation: String
    }

    private struct CanonicalPayload: Encodable {
        let challenge: String
        let hints: String?
        let imageSHA256: String?
        let mimeType: String?
        let mode: String
        let requestId: String

        enum CodingKeys: String, CodingKey {
            case challenge, hints, imageSHA256, mimeType, mode, requestId
        }

        func encode(to encoder: Encoder) throws {
            var container = encoder.container(keyedBy: CodingKeys.self)
            try container.encode(challenge, forKey: .challenge)
            if let hints {
                try container.encode(hints, forKey: .hints)
            } else {
                try container.encodeNil(forKey: .hints)
            }
            try container.encodeExplicitNull(imageSHA256, forKey: .imageSHA256)
            try container.encodeExplicitNull(mimeType, forKey: .mimeType)
            try container.encode(mode, forKey: .mode)
            try container.encode(requestId, forKey: .requestId)
        }
    }

    private struct BarcodeCanonicalPayload: Encodable {
        let barcode: String
        let challenge: String
        let requestId: String
    }

    private struct BarcodeWireBody: Encodable {
        let schemaVersion: Int
        let requestId: String
        let barcode: String
        let challenge: String
    }

    private struct FoodSearchCanonicalPayload: Encodable {
        let challenge: String
        let query: String
        let requestId: String
    }

    private struct FoodSearchWireBody: Encodable {
        let schemaVersion: Int
        let requestId: String
        let query: String
        let challenge: String
    }

    private struct AnalyzeWireBody: Encodable {
        let schemaVersion: Int
        let requestId: String
        let mode: String
        let imageBase64: String?
        let mimeType: String?
        let imageSHA256: String?
        let hints: String?
        let challenge: String

        enum CodingKeys: String, CodingKey {
            case schemaVersion, requestId, mode, imageBase64, mimeType
            case imageSHA256, hints, challenge
        }

        func encode(to encoder: Encoder) throws {
            var container = encoder.container(keyedBy: CodingKeys.self)
            try container.encode(schemaVersion, forKey: .schemaVersion)
            try container.encode(requestId, forKey: .requestId)
            try container.encode(mode, forKey: .mode)
            try container.encodeExplicitNull(imageBase64, forKey: .imageBase64)
            try container.encodeExplicitNull(mimeType, forKey: .mimeType)
            try container.encodeExplicitNull(imageSHA256, forKey: .imageSHA256)
            if let hints {
                try container.encode(hints, forKey: .hints)
            } else {
                try container.encodeNil(forKey: .hints)
            }
            try container.encode(challenge, forKey: .challenge)
        }
    }

    static let defaultTimeout: TimeInterval = 65

    private static let mimeType = "image/jpeg"
    private static let maximumImageBytes = 4 * 1_024 * 1_024
    private static let maximumHintCodeUnits = 2_000
    private static let maximumQueryCodeUnits = 200
    private static let maximumChallengeCodeUnits = 4_096
    private static let keyIdHeader = "X-App-Attest-Key-Id"
    private static let assertionHeader = "X-App-Attest-Assertion"

    private let baseURL: URL
    private let attester: any AppAttesting
    private let keyStore: any AppAttestKeyStoring
    private let transport: any AppAttestTransport
    private let timeout: TimeInterval
    private var sendInFlight = false
    private var sendWaiters: [CheckedContinuation<Void, Never>] = []

    init(
        baseURL: URL,
        attester: any AppAttesting,
        keyStore: any AppAttestKeyStoring,
        transport: any AppAttestTransport,
        timeout: TimeInterval = AppAttestClient.defaultTimeout
    ) {
        self.baseURL = baseURL
        self.attester = attester
        self.keyStore = keyStore
        self.transport = transport
        self.timeout = timeout
    }

    init(baseURL: URL, timeout: TimeInterval = AppAttestClient.defaultTimeout) {
        self.init(
            baseURL: baseURL,
            attester: DCAppAttestServiceAdapter(),
            keyStore: KeychainAppAttestKeyStore(),
            transport: URLSessionAppAttestTransport(),
            timeout: timeout
        )
    }

    static func canonicalPayload(
        requestId: UUID,
        mode: AppAttestCaptureMode,
        mimeType: String?,
        imageSHA256: String?,
        hints: String?,
        challenge: String
    ) throws -> Data {
        let payload = CanonicalPayload(
            challenge: challenge,
            hints: hints,
            imageSHA256: imageSHA256,
            mimeType: mimeType,
            mode: mode.rawValue,
            requestId: requestId.uuidString.lowercased()
        )
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        return try encoder.encode(payload)
    }

    static func canonicalBarcodePayload(
        requestId: UUID,
        barcode: String,
        challenge: String
    ) throws -> Data {
        let payload = BarcodeCanonicalPayload(
            barcode: barcode,
            challenge: challenge,
            requestId: requestId.uuidString.lowercased()
        )
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        return try encoder.encode(payload)
    }

    static func canonicalFoodSearchPayload(
        requestId: UUID,
        query: String,
        challenge: String
    ) throws -> Data {
        let payload = FoodSearchCanonicalPayload(
            challenge: challenge,
            query: query,
            requestId: requestId.uuidString.lowercased()
        )
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        return try encoder.encode(payload)
    }

    func authorizedRequest(
        body: AppAttestAnalyzeBody,
        path: String
    ) async throws -> URLRequest {
        guard body.hints?.utf16.count ?? 0 <= Self.maximumHintCodeUnits else {
            throw AppAttestClientError.invalidInput
        }
        let imageBase64: String?
        let mimeType: String?
        let imageSHA256: String?
        if let imageData = body.imageData {
            guard imageData.count <= Self.maximumImageBytes else {
                throw AppAttestClientError.imageTooLarge
            }
            guard imageData.count >= 3, imageData.starts(with: [0xff, 0xd8, 0xff]) else {
                throw AppAttestClientError.invalidImage
            }
            imageBase64 = imageData.base64EncodedString()
            mimeType = Self.mimeType
            imageSHA256 = Self.sha256Hex(imageData)
        } else {
            guard body.mode == .meal,
                  body.hints?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false else {
                throw AppAttestClientError.invalidInput
            }
            imageBase64 = nil
            mimeType = nil
            imageSHA256 = nil
        }
        guard attester.isSupported else {
            throw AppAttestClientError.unsupported
        }
        let keyId = try await attestedKeyId()
        let challenge = try await requestChallenge(keyId: keyId)
        let canonical: Data
        do {
            canonical = try Self.canonicalPayload(
                requestId: body.requestId,
                mode: body.mode,
                mimeType: mimeType,
                imageSHA256: imageSHA256,
                hints: body.hints,
                challenge: challenge
            )
        } catch {
            throw AppAttestClientError.invalidServerResponse
        }

        let assertion: Data
        do {
            assertion = try await attester.generateAssertion(
                keyId,
                clientDataHash: Data(SHA256.hash(data: canonical))
            )
        } catch {
            throw AppAttestClientError.assertionFailed
        }

        let wireBody = AnalyzeWireBody(
            schemaVersion: 3,
            requestId: body.requestId.uuidString.lowercased(),
            mode: body.mode.rawValue,
            imageBase64: imageBase64,
            mimeType: mimeType,
            imageSHA256: imageSHA256,
            hints: body.hints,
            challenge: challenge
        )
        var request = try jsonRequest(path: path, body: wireBody)
        request.setValue(keyId, forHTTPHeaderField: Self.keyIdHeader)
        request.setValue(assertion.base64EncodedString(), forHTTPHeaderField: Self.assertionHeader)
        return request
    }

    func authorizedBarcodeRequest(
        body: AppAttestBarcodeBody,
        path: String
    ) async throws -> URLRequest {
        guard GTIN(body.barcode) != nil else {
            throw AppAttestClientError.invalidInput
        }
        guard attester.isSupported else {
            throw AppAttestClientError.unsupported
        }
        let keyId = try await attestedKeyId()
        let challenge = try await requestChallenge(keyId: keyId)
        let canonical: Data
        do {
            canonical = try Self.canonicalBarcodePayload(
                requestId: body.requestId,
                barcode: body.barcode,
                challenge: challenge
            )
        } catch {
            throw AppAttestClientError.invalidServerResponse
        }

        let assertion: Data
        do {
            assertion = try await attester.generateAssertion(
                keyId,
                clientDataHash: Data(SHA256.hash(data: canonical))
            )
        } catch {
            throw AppAttestClientError.assertionFailed
        }

        let wireBody = BarcodeWireBody(
            schemaVersion: 1,
            requestId: body.requestId.uuidString.lowercased(),
            barcode: body.barcode,
            challenge: challenge
        )
        var request = try jsonRequest(path: path, body: wireBody)
        request.setValue(keyId, forHTTPHeaderField: Self.keyIdHeader)
        request.setValue(assertion.base64EncodedString(), forHTTPHeaderField: Self.assertionHeader)
        return request
    }

    func authorizedFoodSearchRequest(
        body: AppAttestFoodSearchBody,
        path: String
    ) async throws -> URLRequest {
        let query = body.query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty, query.utf16.count <= Self.maximumQueryCodeUnits else {
            throw AppAttestClientError.invalidInput
        }
        guard attester.isSupported else {
            throw AppAttestClientError.unsupported
        }
        let keyId = try await attestedKeyId()
        let challenge = try await requestChallenge(keyId: keyId)
        let canonical: Data
        do {
            canonical = try Self.canonicalFoodSearchPayload(
                requestId: body.requestId,
                query: query,
                challenge: challenge
            )
        } catch {
            throw AppAttestClientError.invalidServerResponse
        }

        let assertion: Data
        do {
            assertion = try await attester.generateAssertion(
                keyId,
                clientDataHash: Data(SHA256.hash(data: canonical))
            )
        } catch {
            throw AppAttestClientError.assertionFailed
        }

        let wireBody = FoodSearchWireBody(
            schemaVersion: 1,
            requestId: body.requestId.uuidString.lowercased(),
            query: query,
            challenge: challenge
        )
        var request = try jsonRequest(path: path, body: wireBody)
        request.setValue(keyId, forHTTPHeaderField: Self.keyIdHeader)
        request.setValue(assertion.base64EncodedString(), forHTTPHeaderField: Self.assertionHeader)
        return request
    }

    func sendAuthorizedRequest(
        body: AppAttestAnalyzeBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse) {
        await acquireSendSlot()
        defer { releaseSendSlot() }

        for attempt in 0...1 {
            let request = try await authorizedRequest(body: body, path: path)
            let result = try await send(request)
            if result.1.statusCode == 401, isKeyInvalid(result.0) {
                guard attempt == 0 else {
                    throw AppAttestClientError.keyInvalid
                }
                do {
                    try await keyStore.deleteKeyId()
                } catch {
                    throw AppAttestClientError.keyStoreFailed
                }
                continue
            }
            return result
        }
        throw AppAttestClientError.keyInvalid
    }

    func sendAuthorizedBarcodeRequest(
        body: AppAttestBarcodeBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse) {
        await acquireSendSlot()
        defer { releaseSendSlot() }

        for attempt in 0...1 {
            let request = try await authorizedBarcodeRequest(body: body, path: path)
            let result = try await send(request)
            if result.1.statusCode == 401, isKeyInvalid(result.0) {
                guard attempt == 0 else {
                    throw AppAttestClientError.keyInvalid
                }
                do {
                    try await keyStore.deleteKeyId()
                } catch {
                    throw AppAttestClientError.keyStoreFailed
                }
                continue
            }
            return result
        }
        throw AppAttestClientError.keyInvalid
    }

    func sendAuthorizedFoodSearchRequest(
        body: AppAttestFoodSearchBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse) {
        await acquireSendSlot()
        defer { releaseSendSlot() }

        for attempt in 0...1 {
            let request = try await authorizedFoodSearchRequest(body: body, path: path)
            let result = try await send(request)
            if result.1.statusCode == 401, isKeyInvalid(result.0) {
                guard attempt == 0 else {
                    throw AppAttestClientError.keyInvalid
                }
                do {
                    try await keyStore.deleteKeyId()
                } catch {
                    throw AppAttestClientError.keyStoreFailed
                }
                continue
            }
            return result
        }
        throw AppAttestClientError.keyInvalid
    }

    private func acquireSendSlot() async {
        guard sendInFlight else {
            sendInFlight = true
            return
        }
        await withCheckedContinuation { continuation in
            sendWaiters.append(continuation)
        }
    }

    private func releaseSendSlot() {
        guard !sendWaiters.isEmpty else {
            sendInFlight = false
            return
        }
        sendWaiters.removeFirst().resume()
    }

    private func attestedKeyId() async throws -> String {
        let storedKey: String?
        do {
            storedKey = try await keyStore.loadKeyId()
        } catch {
            throw AppAttestClientError.keyStoreFailed
        }
        if let storedKey {
            return storedKey
        }

        let keyId: String
        do {
            keyId = try await attester.generateKey()
        } catch {
            throw AppAttestClientError.keyGenerationFailed
        }
        guard !keyId.isEmpty else {
            throw AppAttestClientError.keyGenerationFailed
        }

        let challenge = try await requestChallenge(keyId: keyId)
        let attestation: Data
        do {
            attestation = try await attester.attestKey(
                keyId,
                clientDataHash: Data(SHA256.hash(data: Data(challenge.utf8)))
            )
        } catch {
            throw AppAttestClientError.attestationFailed
        }
        let request = try jsonRequest(
            path: "/v1/attest",
            body: AttestationRequest(
                keyId: keyId,
                challenge: challenge,
                attestation: attestation.base64EncodedString()
            )
        )
        let (_, response) = try await send(request)
        guard response.statusCode == 204 else {
            if response.statusCode == 401 {
                throw AppAttestClientError.attestationFailed
            }
            throw AppAttestClientError.server(statusCode: response.statusCode)
        }
        do {
            try await keyStore.saveKeyId(keyId)
        } catch {
            throw AppAttestClientError.keyStoreFailed
        }
        return keyId
    }

    private func requestChallenge(keyId: String) async throws -> String {
        let request = try jsonRequest(
            path: "/v1/attest/challenge",
            body: ChallengeRequest(keyId: keyId)
        )
        let (data, response) = try await send(request)
        guard response.statusCode == 200 else {
            throw AppAttestClientError.server(statusCode: response.statusCode)
        }
        let challenge: ChallengeResponse
        do {
            challenge = try JSONDecoder().decode(ChallengeResponse.self, from: data)
        } catch {
            throw AppAttestClientError.invalidServerResponse
        }
        guard
            !challenge.challenge.isEmpty,
            challenge.challenge.utf16.count <= Self.maximumChallengeCodeUnits,
            challenge.expiresAt > 0
        else {
            throw AppAttestClientError.invalidServerResponse
        }
        return challenge.challenge
    }

    private func jsonRequest<Body: Encodable>(path: String, body: Body) throws -> URLRequest {
        guard path.hasPrefix("/"), let url = URL(string: path, relativeTo: baseURL)?.absoluteURL else {
            throw AppAttestClientError.invalidConfiguration
        }
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        let encoded: Data
        do {
            encoded = try encoder.encode(body)
        } catch {
            throw AppAttestClientError.invalidServerResponse
        }
        var request = URLRequest(url: url, timeoutInterval: timeout)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = encoded
        return request
    }

    private func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        do {
            return try await transport.data(for: request)
        } catch let error as URLError {
            throw AppAttestClientError.network(error.code)
        } catch let error as AppAttestClientError {
            throw error
        } catch {
            throw AppAttestClientError.network(.unknown)
        }
    }

    private func isKeyInvalid(_ data: Data) -> Bool {
        (try? JSONDecoder().decode(ErrorResponse.self, from: data).error.code) == "key_invalid"
    }

    private static func sha256Hex(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }
}

private final class DCAppAttestServiceAdapter: AppAttesting, @unchecked Sendable {
    private let service = DCAppAttestService.shared

    var isSupported: Bool { service.isSupported }

    func generateKey() async throws -> String {
        try await withCheckedThrowingContinuation { continuation in
            service.generateKey { keyId, error in
                if let keyId {
                    continuation.resume(returning: keyId)
                } else {
                    continuation.resume(throwing: error ?? AppAttestClientError.keyGenerationFailed)
                }
            }
        }
    }

    func attestKey(_ keyId: String, clientDataHash: Data) async throws -> Data {
        try await withCheckedThrowingContinuation { continuation in
            service.attestKey(keyId, clientDataHash: clientDataHash) { attestation, error in
                if let attestation {
                    continuation.resume(returning: attestation)
                } else {
                    continuation.resume(throwing: error ?? AppAttestClientError.attestationFailed)
                }
            }
        }
    }

    func generateAssertion(_ keyId: String, clientDataHash: Data) async throws -> Data {
        try await withCheckedThrowingContinuation { continuation in
            service.generateAssertion(keyId, clientDataHash: clientDataHash) { assertion, error in
                if let assertion {
                    continuation.resume(returning: assertion)
                } else {
                    continuation.resume(throwing: error ?? AppAttestClientError.assertionFailed)
                }
            }
        }
    }
}

actor KeychainAppAttestKeyStore: AppAttestKeyStoring {
    private let service = "com.blockmengroup.fond.app-attest"
    private let account = "key-id"

    func loadKeyId() async throws -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        if status == errSecItemNotFound {
            return nil
        }
        guard status == errSecSuccess,
              let data = item as? Data,
              let keyId = String(data: data, encoding: .utf8),
              !keyId.isEmpty else {
            throw AppAttestClientError.keyStoreFailed
        }
        return keyId
    }

    func saveKeyId(_ keyId: String) async throws {
        let data = Data(keyId.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        let attributes: [String: Any] = [
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
        ]
        let updateStatus = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
        if updateStatus == errSecItemNotFound {
            var insertion = query
            insertion.merge(attributes) { _, new in new }
            let status = SecItemAdd(insertion as CFDictionary, nil)
            guard status == errSecSuccess else {
                throw AppAttestClientError.keyStoreFailed
            }
        } else if updateStatus != errSecSuccess {
            throw AppAttestClientError.keyStoreFailed
        }
    }

    func deleteKeyId() async throws {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw AppAttestClientError.keyStoreFailed
        }
    }
}

struct URLSessionAppAttestTransport: AppAttestTransport {
    private let session: URLSession

    static func liveConfiguration() -> URLSessionConfiguration {
        let configuration = URLSessionConfiguration.default
        configuration.waitsForConnectivity = true
        return configuration
    }

    init(session: URLSession) {
        self.session = session
    }

    init() {
        self.init(session: URLSession(configuration: Self.liveConfiguration()))
    }

    func data(for request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let (data, response) = try await session.data(for: request)
        guard let response = response as? HTTPURLResponse else {
            throw AppAttestClientError.invalidServerResponse
        }
        return (data, response)
    }
}
