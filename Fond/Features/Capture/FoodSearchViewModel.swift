import Foundation
import Observation

/// Search over the food catalogue, one query at a time.
///
/// Holds no nutrition of its own: it hands back `FoodCandidate` values so the
/// portion step and the analyzer's own resolution build items through exactly
/// the same factory.
@MainActor
@Observable
final class FoodSearchViewModel {
    var query = ""
    private(set) var candidates: [FoodCandidate] = []
    private(set) var isSearching = false
    private(set) var errorMessage: String?
    private(set) var canRetry = false
    private(set) var hasSearched = false

    private let search: any FoodSearching

    init(search: any FoodSearching) {
        self.search = search
    }

    var trimmedQuery: String {
        query.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    var canSearch: Bool {
        !trimmedQuery.isEmpty && !isSearching
    }

    /// True once a search has run and come back with nothing to show, which is
    /// the only moment an empty list should read as "no matches" rather than
    /// "you have not searched yet".
    var isEmptyResult: Bool {
        hasSearched && candidates.isEmpty && errorMessage == nil
    }

    func submit() async {
        let term = trimmedQuery
        guard !term.isEmpty else { return }
        isSearching = true
        errorMessage = nil
        canRetry = false
        defer { isSearching = false }

        do {
            let result = try await search.search(query: term, requestID: UUID())
            guard !Task.isCancelled else { return }
            candidates = result.candidates
            hasSearched = true
        } catch FoodSearchClientError.notFound {
            guard !Task.isCancelled else { return }
            // A food the catalogue does not carry is an ordinary outcome, not a
            // failure. It belongs in the empty state, which is where the offer
            // to estimate it instead lives.
            candidates = []
            hasSearched = true
            errorMessage = nil
            canRetry = false
        } catch let error as FoodSearchClientError {
            guard !Task.isCancelled else { return }
            candidates = []
            hasSearched = true
            errorMessage = Self.message(for: error)
            canRetry = error.isRetryable
        } catch {
            guard !Task.isCancelled else { return }
            candidates = []
            hasSearched = true
            errorMessage = "Food search is unavailable right now."
            canRetry = true
        }
    }

    static func message(for error: FoodSearchClientError) -> String {
        switch error {
        case .notFound:
            "No match in the food catalogue. Try a plainer name, or photograph the nutrition label."
        case .network, .serviceUnavailable:
            "Food search is offline. Photograph the nutrition label or describe the meal instead."
        case .configurationUnavailable:
            "Food search isn\u{2019}t configured in this build. Photograph the nutrition label instead."
        case .invalidQuery:
            "Enter a food to search for."
        case .authentication:
            "Fond couldn\u{2019}t verify this device. Try again in a moment."
        case .invalidResponse, .server:
            "Food search returned something Fond couldn\u{2019}t read."
        }
    }
}
