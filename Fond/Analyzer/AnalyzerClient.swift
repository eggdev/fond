import Foundation

protocol AnalyzerAuthorizedTransport: Sendable {
    func sendAuthorizedRequest(
        body: AppAttestAnalyzeBody,
        path: String
    ) async throws -> (Data, HTTPURLResponse)
}

extension AppAttestClient: AnalyzerAuthorizedTransport {}

protocol MealAnalyzing: Sendable {
    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult
}

struct UnavailableMealAnalyzer: MealAnalyzing {
    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        throw AnalyzerClientError.configurationUnavailable
    }
}

enum AnalyzerClientError: Error, Equatable, Sendable {
    case unsupportedMode
    case invalidResponse
    case server(statusCode: Int)
    case network(code: URLError.Code)
    case authentication(AppAttestClientError)
    case configurationUnavailable

}

enum AnalyzerClarificationCode: String, Codable, CaseIterable, Sendable {
    case oil
    case dressing
    case sauce
    case beverage
    case portion
    case labelField = "label_field"
}

struct AnalyzerClarificationPrompt: Codable, Equatable, Sendable {
    let code: AnalyzerClarificationCode
    let question: String
}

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

enum AnalyzerNutritionSourceKind: String, Codable, Equatable, Sendable {
    case labelObserved = "label_observed"
    case modelEstimated = "model_estimated"

    var nutritionSourceKind: NutritionSourceKind {
        switch self {
        case .labelObserved: .labelObserved
        case .modelEstimated: .modelEstimated
        }
    }
}

struct AnalyzerMealItem: Codable, Equatable, Sendable {
    let name: String
    let amount: Double
    let unit: String
    let calories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
    let confidence: EstimateConfidence
    let sourceKind: AnalyzerNutritionSourceKind

    private enum CodingKeys: String, CodingKey {
        case name, amount, unit, calories, proteinGrams
        case carbohydrateGrams, fatGrams, confidence, sourceKind
    }

    init(
        name: String,
        amount: Double,
        unit: String,
        calories: Double,
        proteinGrams: Double?,
        carbohydrateGrams: Double?,
        fatGrams: Double?,
        confidence: EstimateConfidence,
        sourceKind: AnalyzerNutritionSourceKind = .modelEstimated
    ) {
        self.name = name
        self.amount = amount
        self.unit = unit
        self.calories = calories
        self.proteinGrams = proteinGrams
        self.carbohydrateGrams = carbohydrateGrams
        self.fatGrams = fatGrams
        self.confidence = confidence
        self.sourceKind = sourceKind
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        name = try container.decode(String.self, forKey: .name)
        amount = try container.decode(Double.self, forKey: .amount)
        unit = try container.decode(String.self, forKey: .unit)
        calories = try container.decode(Double.self, forKey: .calories)
        proteinGrams = try container.decodeIfPresent(Double.self, forKey: .proteinGrams)
        carbohydrateGrams = try container.decodeIfPresent(
            Double.self,
            forKey: .carbohydrateGrams
        )
        fatGrams = try container.decodeIfPresent(Double.self, forKey: .fatGrams)
        confidence = try container.decode(EstimateConfidence.self, forKey: .confidence)
        sourceKind = try container.decode(AnalyzerNutritionSourceKind.self, forKey: .sourceKind)
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(name, forKey: .name)
        try container.encode(amount, forKey: .amount)
        try container.encode(unit, forKey: .unit)
        try container.encode(calories, forKey: .calories)
        try container.encodeExplicitNull(proteinGrams, forKey: .proteinGrams)
        try container.encodeExplicitNull(carbohydrateGrams, forKey: .carbohydrateGrams)
        try container.encodeExplicitNull(fatGrams, forKey: .fatGrams)
        try container.encode(confidence, forKey: .confidence)
        try container.encode(sourceKind, forKey: .sourceKind)
    }

    func mealItem(id: UUID = UUID()) -> MealItem {
        MealItem(
            id: id,
            name: name,
            amount: amount,
            unit: unit,
            calories: calories,
            proteinGrams: proteinGrams,
            carbohydrateGrams: carbohydrateGrams,
            fatGrams: fatGrams,
            confidence: confidence,
            nutritionProvenance: NutritionProvenance(
                sourceKind: sourceKind.nutritionSourceKind,
                provider: "Fond Analyzer",
                nutrientBasis: sourceKind == .labelObserved ? "observed package label" : "estimated portion"
            )
        )
    }
}

struct NutritionLabelTotals: Equatable, Sendable {
    let calories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
}

enum NutritionLabelError: Error, Equatable, Sendable {
    case invalidServings
}

struct NutritionLabelAnalysis: Codable, Equatable, Sendable {
    static let maximumConsumedServings = 100.0

    let servingSizeAmount: Double
    let servingSizeUnit: String
    let servingsPerContainer: Double?
    let caloriesPerServing: Double
    let proteinGramsPerServing: Double?
    let carbohydrateGramsPerServing: Double?
    let fatGramsPerServing: Double?
    let confidence: EstimateConfidence

    private enum CodingKeys: String, CodingKey {
        case servingSizeAmount, servingSizeUnit, servingsPerContainer
        case caloriesPerServing, proteinGramsPerServing
        case carbohydrateGramsPerServing, fatGramsPerServing, confidence
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(servingSizeAmount, forKey: .servingSizeAmount)
        try container.encode(servingSizeUnit, forKey: .servingSizeUnit)
        try container.encodeExplicitNull(servingsPerContainer, forKey: .servingsPerContainer)
        try container.encode(caloriesPerServing, forKey: .caloriesPerServing)
        try container.encodeExplicitNull(proteinGramsPerServing, forKey: .proteinGramsPerServing)
        try container.encodeExplicitNull(
            carbohydrateGramsPerServing,
            forKey: .carbohydrateGramsPerServing
        )
        try container.encodeExplicitNull(fatGramsPerServing, forKey: .fatGramsPerServing)
        try container.encode(confidence, forKey: .confidence)
    }

    func totals(consumedServings: Double) throws -> NutritionLabelTotals {
        guard consumedServings.isFinite,
              consumedServings > 0,
              consumedServings <= Self.maximumConsumedServings else {
            throw NutritionLabelError.invalidServings
        }
        let calories = caloriesPerServing * consumedServings
        let protein = proteinGramsPerServing.map { $0 * consumedServings }
        let carbohydrate = carbohydrateGramsPerServing.map { $0 * consumedServings }
        let fat = fatGramsPerServing.map { $0 * consumedServings }
        guard calories.isFinite,
              protein?.isFinite != false,
              carbohydrate?.isFinite != false,
              fat?.isFinite != false else {
            throw NutritionLabelError.invalidServings
        }
        return NutritionLabelTotals(
            calories: calories,
            proteinGrams: protein,
            carbohydrateGrams: carbohydrate,
            fatGrams: fat
        )
    }

    func mealItem(consumedServings: Double, id: UUID = UUID()) throws -> MealItem {
        let totals = try totals(consumedServings: consumedServings)
        let consumedAmount = servingSizeAmount * consumedServings
        guard consumedAmount.isFinite else {
            throw NutritionLabelError.invalidServings
        }
        return MealItem(
            id: id,
            name: "Nutrition label item",
            amount: consumedAmount,
            unit: servingSizeUnit,
            calories: totals.calories,
            proteinGrams: totals.proteinGrams,
            carbohydrateGrams: totals.carbohydrateGrams,
            fatGrams: totals.fatGrams,
            confidence: confidence,
            nutritionProvenance: NutritionProvenance(
                sourceKind: .labelObserved,
                provider: "Nutrition Facts label",
                nutrientBasis: "label serving",
                servingMassGrams: servingSizeUnit.lowercased() == "g"
                    ? servingSizeAmount
                    : nil,
                servingVolumeMilliliters: servingSizeUnit.lowercased() == "ml"
                    ? servingSizeAmount
                    : nil
            )
        )
    }
}

struct AnalyzerResult: Codable, Equatable, Sendable {
    let schemaVersion: Int
    let model: String
    let items: [AnalyzerMealItem]
    let nutritionLabel: NutritionLabelAnalysis?
    let calorieRange: CalorieRange
    let clarificationPrompts: [AnalyzerClarificationPrompt]

    private enum CodingKeys: String, CodingKey {
        case schemaVersion, model, items, nutritionLabel
        case calorieRange, clarificationPrompts
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(schemaVersion, forKey: .schemaVersion)
        try container.encode(model, forKey: .model)
        try container.encode(items, forKey: .items)
        try container.encodeExplicitNull(nutritionLabel, forKey: .nutritionLabel)
        try container.encode(calorieRange, forKey: .calorieRange)
        try container.encode(clarificationPrompts, forKey: .clarificationPrompts)
    }
}

actor AnalyzerClient: MealAnalyzing {
    private static let schemaVersion = 3
    private static let modelProvenancePattern: NSRegularExpression = {
        guard let expression = try? NSRegularExpression(
            pattern: #"^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+@[0-9a-f]{40}#[a-z0-9][a-z0-9._-]{0,31}$"#
        ) else {
            preconditionFailure("The model provenance expression must compile")
        }
        return expression
    }()
    private let transport: any AnalyzerAuthorizedTransport

    init(appAttestClient: AppAttestClient) {
        transport = appAttestClient
    }

    init(transport: any AnalyzerAuthorizedTransport) {
        self.transport = transport
    }

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        let attestMode: AppAttestCaptureMode
        switch mode {
        case .meal:
            attestMode = .meal
        case .nutritionLabel:
            attestMode = .nutritionLabel
        case .manual:
            throw AnalyzerClientError.unsupportedMode
        }

        let response: (Data, HTTPURLResponse)
        do {
            response = try await transport.sendAuthorizedRequest(
                body: AppAttestAnalyzeBody(
                    requestId: requestID,
                    mode: attestMode,
                    imageData: imageData,
                    hints: hints
                ),
                path: "/v1/analyze"
            )
        } catch let error as AnalyzerClientError {
            throw error
        } catch AppAttestClientError.network(let code) {
            throw AnalyzerClientError.network(code: code)
        } catch AppAttestClientError.server(let statusCode) {
            throw AnalyzerClientError.server(statusCode: statusCode)
        } catch let error as AppAttestClientError {
            throw AnalyzerClientError.authentication(error)
        } catch let error as URLError {
            throw AnalyzerClientError.network(code: error.code)
        } catch {
            throw AnalyzerClientError.network(code: .unknown)
        }

        guard response.1.statusCode == 200 else {
            throw AnalyzerClientError.server(statusCode: response.1.statusCode)
        }
        return try Self.decode(response.0, mode: mode)
    }

    static func decode(_ data: Data, mode: MealCaptureMode) throws -> AnalyzerResult {
        guard mode != .manual else {
            throw AnalyzerClientError.unsupportedMode
        }
        guard let top = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              hasExactlyKeys(
                top,
                ["schemaVersion", "model", "items", "nutritionLabel", "calorieRange", "clarificationPrompts"]
              ),
              let itemObjects = top["items"] as? [[String: Any]],
              itemObjects.allSatisfy({
                  hasExactlyKeys(
                    $0,
                    [
                        "name", "amount", "unit", "calories", "proteinGrams",
                        "carbohydrateGrams", "fatGrams", "confidence", "sourceKind"
                    ]
                  )
              }),
              let rangeObject = top["calorieRange"] as? [String: Any],
              hasExactlyKeys(rangeObject, ["lower", "upper"]),
              let promptObjects = top["clarificationPrompts"] as? [[String: Any]],
              promptObjects.allSatisfy({ hasExactlyKeys($0, ["code", "question"]) }) else {
            throw AnalyzerClientError.invalidResponse
        }

        if let labelObject = top["nutritionLabel"] as? [String: Any] {
            guard hasExactlyKeys(
                labelObject,
                [
                    "servingSizeAmount", "servingSizeUnit", "servingsPerContainer",
                    "caloriesPerServing", "proteinGramsPerServing",
                    "carbohydrateGramsPerServing", "fatGramsPerServing", "confidence"
                ]
            ) else {
                throw AnalyzerClientError.invalidResponse
            }
        } else if !(top["nutritionLabel"] is NSNull) {
            throw AnalyzerClientError.invalidResponse
        }

        let decoder = JSONDecoder()
        guard let result = try? decoder.decode(AnalyzerResult.self, from: data),
              result.schemaVersion == schemaVersion,
              isValidModelProvenance(result.model),
              validate(result, mode: mode) else {
            throw AnalyzerClientError.invalidResponse
        }
        return result
    }

    private static func validate(_ result: AnalyzerResult, mode: MealCaptureMode) -> Bool {
        guard result.calorieRange.lower.isFinite,
              result.calorieRange.upper.isFinite,
              result.calorieRange.lower >= 0,
              result.calorieRange.upper >= result.calorieRange.lower,
              result.clarificationPrompts.allSatisfy({ !$0.question.isEmpty }) else {
            return false
        }
        for item in result.items {
            guard !item.name.isEmpty,
                  !item.unit.isEmpty,
                  item.amount.isFinite,
                  item.amount > 0,
                  validNutrient(item.calories),
                  validOptionalNutrient(item.proteinGrams),
                  validOptionalNutrient(item.carbohydrateGrams),
                  validOptionalNutrient(item.fatGrams) else {
                return false
            }
        }
        switch mode {
        case .meal:
            return result.nutritionLabel == nil
        case .nutritionLabel:
            guard let label = result.nutritionLabel else { return false }
            return label.servingSizeAmount.isFinite
                && label.servingSizeAmount > 0
                && !label.servingSizeUnit.isEmpty
                && label.servingsPerContainer.map { $0.isFinite && $0 > 0 } ?? true
                && validNutrient(label.caloriesPerServing)
                && validOptionalNutrient(label.proteinGramsPerServing)
                && validOptionalNutrient(label.carbohydrateGramsPerServing)
                && validOptionalNutrient(label.fatGramsPerServing)
        case .manual:
            return false
        }
    }

    private static func isValidModelProvenance(_ value: String) -> Bool {
        let range = NSRange(value.startIndex..<value.endIndex, in: value)
        return modelProvenancePattern.firstMatch(in: value, range: range)?.range == range
    }

    private static func hasExactlyKeys(_ object: [String: Any], _ keys: Set<String>) -> Bool {
        Set(object.keys) == keys
    }

    private static func validNutrient(_ value: Double) -> Bool {
        value.isFinite && value >= 0
    }

    private static func validOptionalNutrient(_ value: Double?) -> Bool {
        value.map(validNutrient) ?? true
    }
}
