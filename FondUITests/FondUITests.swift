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

    func testMinimumPaceBelowRestingResumesAndStartsAtMaintenance() {
        var app = launch(arguments: ["-ui-health-min-rate-below-resting"])
        advanceToPace(in: app)
        app.buttons["0.25 lb per week"].tap()
        app.buttons["Choose this pace"].tap()

        XCTAssertTrue(app.staticTexts["Below your resting needs"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.staticTexts["No supported loss pace stays above your resting needs with today’s data."].exists)
        capture("minimum-rate-safety")
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = [
            "-ui-testing",
            "-ui-health-min-rate-below-resting",
            "-ui-keep-state"
        ]
        app.launch()

        XCTAssertTrue(app.staticTexts["Below your resting needs"].waitForExistence(timeout: 3))
        app.buttons["Start at maintenance"].tap()
        XCTAssertTrue(app.staticTexts["Today"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.staticTexts.matching(identifier: "today-target").firstMatch.exists)
        capture("today-maintenance-start")
    }

    func testProfileEntryAtAccessibilityTextSizeKeepsContentReadable() {
        let app = launch(arguments: [
            "-ui-health-denied",
            "-UIPreferredContentSizeCategoryName",
            "UICTContentSizeCategoryAccessibilityXXXL"
        ])
        app.buttons["Continue"].tap()
        app.buttons["Connect Apple Health"].tap()
        XCTAssertTrue(app.staticTexts["We’ll start with a few details."].waitForExistence(timeout: 3))
        app.buttons["Enter details"].tap()

        XCTAssertTrue(app.buttons["Use these details"].exists)
        let height = app.textFields["Height in inches"]
        let weight = app.textFields["Weight in pounds"]
        for _ in 0..<8 where !weight.isHittable {
            app.swipeUp()
        }
        XCTAssertTrue(height.exists)
        XCTAssertTrue(weight.isHittable)
        capture("profile-accessibility-xxxl")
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
    private func capture(
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        do {
            let repository = URL(fileURLWithPath: #filePath)
                .deletingLastPathComponent()
                .deletingLastPathComponent()
            let directory = repository
                .appending(path: ".superpowers/sdd/task-5-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }

}
