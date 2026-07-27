import XCTest
@testable import Fond

final class SmokeTests: XCTestCase {
    func testProductIdentity() {
        XCTAssertEqual(AppMetadata.displayName, "Fond")
        XCTAssertEqual(AppMetadata.bundleIdentifier, "com.blockmengroup.fond")
    }
}
