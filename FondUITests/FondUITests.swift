import XCTest

@MainActor
final class FondUITests: XCTestCase {
    func testOnboardingWithoutHealth() {
        let app = launch(arguments: ["-ui-health-denied"])

        XCTAssertTrue(app.staticTexts["Your health stays yours."].waitForExistence(timeout: 3))
        app.buttons["Continue"].tap()
        XCTAssertTrue(app.staticTexts["Connect the pieces you already have."].waitForExistence(timeout: 3))

        app.buttons["Connect Apple Health"].tap()
        XCTAssertTrue(app.staticTexts["We’ll start with a few details."].waitForExistence(timeout: 3))
        app.buttons["Enter details"].tap()

        XCTAssertTrue(app.staticTexts["Tell us enough to begin."].waitForExistence(timeout: 3))
        app.buttons["Use these details"].tap()

        XCTAssertTrue(app.staticTexts["Choose a pace you can live with."].waitForExistence(timeout: 3))
        app.buttons["1 lb per week"].tap()
        app.buttons["Choose this pace"].tap()

        XCTAssertTrue(app.staticTexts["A steady pace"].waitForExistence(timeout: 3))
        app.buttons["Start with this target"].tap()
        XCTAssertTrue(app.staticTexts["Today"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.staticTexts.matching(identifier: "today-target").firstMatch.exists)
    }

    func testOnboardingResumesPersistedStepAfterRelaunch() {
        var app = launch(arguments: ["-ui-health-denied"])
        app.buttons["Continue"].tap()
        XCTAssertTrue(app.staticTexts["Connect the pieces you already have."].waitForExistence(timeout: 3))
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = ["-ui-testing", "-ui-health-denied", "-ui-keep-state"]
        app.launch()

        XCTAssertTrue(app.staticTexts["Connect the pieces you already have."].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["Your health stays yours."].exists)
    }

    func testAggressivePaceRequiresAcknowledgment() {
        let app = launch(arguments: ["-ui-health-available"])
        advanceToPace(in: app)
        app.buttons["2 lb per week"].tap()
        app.buttons["Choose this pace"].tap()

        XCTAssertTrue(app.staticTexts["An aggressive pace"].waitForExistence(timeout: 3))
        app.buttons["Start with this target"].tap()
        XCTAssertTrue(app.staticTexts["An aggressive pace"].exists)

        app.buttons["I understand this pace is aggressive"].tap()
        app.buttons["Start with this target"].tap()
        XCTAssertTrue(app.staticTexts["Today"].waitForExistence(timeout: 3))
    }

    func testBelowRestingPaceIsNotRecommendedAndOffersSlowerChoice() {
        let app = launch(arguments: ["-ui-health-below-resting"])
        advanceToPace(in: app)
        app.buttons["1 lb per week"].tap()
        app.buttons["Choose this pace"].tap()

        XCTAssertTrue(app.staticTexts["Below your resting needs"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["Recommended"].exists)
        app.buttons["Choose 0.5 lb per week"].tap()

        XCTAssertTrue(app.staticTexts["Choose a pace you can live with."].waitForExistence(timeout: 3))
        app.buttons["Choose this pace"].tap()
        XCTAssertTrue(app.staticTexts["A steady pace"].waitForExistence(timeout: 3))
    }

    private func launch(arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-ui-testing", "-ui-reset"] + arguments
        app.launch()
        return app
    }

    private func advanceToPace(in app: XCUIApplication) {
        XCTAssertTrue(app.staticTexts["Your health stays yours."].waitForExistence(timeout: 3))
        app.buttons["Continue"].tap()
        app.buttons["Connect Apple Health"].tap()
        XCTAssertTrue(app.staticTexts["Your Health picture is ready."].waitForExistence(timeout: 3))
        app.buttons["Review details"].tap()
        app.buttons["Use these details"].tap()
        XCTAssertTrue(app.staticTexts["Choose a pace you can live with."].waitForExistence(timeout: 3))
    }
}
