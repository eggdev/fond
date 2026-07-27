import XCTest
@testable import Fond

final class NutritionProvenanceCorrectionTests: XCTestCase {
    /// Regression: `recordingCorrections` used to ignore its argument and copy
    /// the existing field list, so every correction recorded nothing new.
    func testRecordingCorrectionsAddsTheFieldsItIsGiven() {
        let provenance = NutritionProvenance(sourceKind: .catalogResolved)

        let recorded = provenance.recordingCorrections([.amount])

        XCTAssertEqual(recorded.correctionFields, [.amount])
    }

    func testCorrectionsAccumulateAcrossSuccessiveEdits() {
        let provenance = NutritionProvenance(sourceKind: .catalogResolved)

        let recorded = provenance
            .recordingCorrections([.amount])
            .recordingCorrections([.name])

        XCTAssertEqual(recorded.correctionFields, [.amount, .name])
    }

    func testRepeatedCorrectionsToTheSameFieldAreRecordedOnce() {
        let provenance = NutritionProvenance(sourceKind: .catalogResolved)

        let recorded = provenance
            .recordingCorrections([.amount])
            .recordingCorrections([.amount])

        XCTAssertEqual(recorded.correctionFields, [.amount])
    }

    func testRecordingCorrectionsPreservesTheBasis() {
        let provenance = NutritionProvenance(
            sourceKind: .catalogResolved,
            basisCalories: 2.09,
            basisProteinGrams: 0.26
        )

        let recorded = provenance.recordingCorrections([.amount])

        XCTAssertEqual(recorded.basisCalories, 2.09)
        XCTAssertEqual(recorded.basisProteinGrams, 0.26)
    }
}
