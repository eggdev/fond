import XCTest

@MainActor
final class FondUITests: XCTestCase {
    func testAppLaunches() {
        let app = XCUIApplication()
        app.launchArguments = ["-ui-testing"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Fond"].waitForExistence(timeout: 3))
    }
}
