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

    func testManualMealLifecyclePersistsAndCompletionIsReversible() {
        let app = launch(arguments: ["-ui-completed"])
        XCTAssertTrue(app.staticTexts["Eat for the day you’re in."].waitForExistence(timeout: 3))

        app.buttons["Log a meal"].tap()
        XCTAssertTrue(app.staticTexts["Log what you know."].waitForExistence(timeout: 3))
        captureTask6("manual-entry")

        let name = app.textFields["manual-meal-name"]
        name.tap()
        name.typeText("Dinner\n")
        let calories = app.textFields["manual-meal-calories"]
        calories.typeText("650")
        app.buttons["Done"].tap()
        XCTAssertTrue(app.buttons["Save meal"].isHittable)
        captureTask6("manual-entry-filled")
        app.buttons["Save meal"].tap()

        XCTAssertTrue(app.staticTexts["650 kcal"].waitForExistence(timeout: 3))
        for _ in 0..<4 {
            app.swipeDown()
        }
        captureTask6("today-with-meal")

        app.tabBars.buttons["History"].tap()
        XCTAssertTrue(app.staticTexts["Dinner"].waitForExistence(timeout: 3))
        app.buttons["Edit Dinner"].tap()
        XCTAssertTrue(app.buttons["Save changes"].waitForExistence(timeout: 3))
        let editedCalories = app.textFields["manual-meal-calories"]
        editedCalories.tap()
        let deleteKey = app.keys.matching(NSPredicate(format: "label == 'Delete'")).firstMatch
        for _ in 0..<3 {
            deleteKey.tap()
        }
        editedCalories.typeText("700")
        app.buttons["Save changes"].tap()

        app.tabBars.buttons["Today"].tap()
        XCTAssertTrue(app.staticTexts["700 kcal"].waitForExistence(timeout: 3))

        app.tabBars.buttons["History"].tap()
        XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label == 'Edit Dinner'")).count, 1)
        app.buttons["Mark day complete"].tap()
        XCTAssertTrue(app.buttons["Mark day incomplete"].waitForExistence(timeout: 3))
        let historyHeader = app.staticTexts["Days you can stand behind."]
        for _ in 0..<4 where !historyHeader.isHittable {
            app.swipeDown()
        }
        captureTask6("history-complete")
        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.staticTexts["A pattern needs complete days."].waitForExistence(timeout: 3))
        captureTask6("trends-empty")

        app.terminate()
        app.launchArguments = ["-ui-testing", "-ui-reset", "-ui-keep-state", "-ui-completed"]
        app.launch()
        XCTAssertTrue(app.staticTexts["700 kcal"].waitForExistence(timeout: 3))

        app.tabBars.buttons["History"].tap()
        XCTAssertTrue(app.buttons["Mark day incomplete"].waitForExistence(timeout: 3))
        app.buttons["Mark day incomplete"].tap()
        XCTAssertTrue(app.buttons["Mark day complete"].waitForExistence(timeout: 3))
        app.buttons["Delete Dinner"].tap()
        XCTAssertTrue(app.buttons["Delete meal"].waitForExistence(timeout: 2))
        app.buttons["Delete meal"].tap()
        XCTAssertFalse(app.staticTexts["Dinner"].waitForExistence(timeout: 1))

        app.tabBars.buttons["Today"].tap()
        XCTAssertTrue(app.staticTexts["Nothing logged yet"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["700 kcal"].exists)
    }

    func testTrackerKeepsCoreActionsReachableAtAccessibilityTextSize() {
        let app = launch(arguments: [
            "-ui-completed",
            "-UIPreferredContentSizeCategoryName",
            "UICTContentSizeCategoryAccessibilityXXXL",
            "-UIAccessibilityReduceMotionEnabled",
            "YES"
        ])

        XCTAssertTrue(app.staticTexts["Eat for the day you’re in."].waitForExistence(timeout: 3))
        XCTAssertTrue(app.tabBars.buttons["Today"].isHittable)
        app.buttons["Log a meal"].tap()
        XCTAssertTrue(app.textFields["manual-meal-name"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.textFields["manual-meal-calories"].exists)
        XCTAssertTrue(app.buttons["Save meal"].exists)
        XCTAssertTrue(app.buttons["Cancel"].isHittable)
        app.buttons["Cancel"].tap()
        XCTAssertTrue(app.tabBars.buttons["History"].isHittable)
        XCTAssertTrue(app.tabBars.buttons["Trends"].isHittable)
    }

    func testTargetExplanationDisclosesEveryInput() {
        let app = launch(arguments: [
            "-ui-completed",
            "-AppleInterfaceStyle",
            "Dark"
        ])

        XCTAssertTrue(app.buttons["today-target-explanation"].waitForExistence(timeout: 3))
        app.buttons["today-target-explanation"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["today-target-explanation-details"].waitForExistence(timeout: 3))
        for label in [
            "Estimated maintenance",
            "Planned daily deficit",
            "Activity baseline",
            "Activity credit",
            "Last calibration",
            "Safety check",
        ] {
            XCTAssertTrue(app.staticTexts[label].exists, "\(label) should be disclosed")
        }
        XCTAssertTrue(app.staticTexts["Not calibrated yet"].exists)
        let scrollView = app.scrollViews.firstMatch
        scrollView.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.75))
            .press(
                forDuration: 0.1,
                thenDragTo: scrollView.coordinate(
                    withNormalizedOffset: CGVector(dx: 0.5, dy: 0.48)
                )
            )
        captureTask7("today-target-explanation")
    }

    func testLiveCoachGuidanceUsesShortSleepAsContextOnly() {
        let app = launch(arguments: ["-ui-completed", "-ui-poor-sleep"])

        XCTAssertTrue(app.descendants(matching: .any)[
            "today-guidance-expectMoreHunger"
        ].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts[
            "Sleep was shorter than your recent baseline."
        ].exists)
        XCTAssertTrue(app.staticTexts["2,200 kcal"].exists)
    }

    func testLegacyTargetExplanationMarksMissingEvidenceNotRecorded() {
        let app = launch(arguments: ["-ui-completed", "-ui-legacy-target"])

        XCTAssertTrue(app.buttons["today-target-explanation"].waitForExistence(timeout: 3))
        app.buttons["today-target-explanation"].tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(
            format: "label == 'Estimated resting floor' AND value == 'Not recorded'"
        )).firstMatch.exists)
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(
            format: "label == 'Activity baseline' AND value == 'Not recorded'"
        )).firstMatch.exists)
    }

    func testTrendsShowsEligibleEvidenceAndAccessibleChartSummary() {
        let app = launch(arguments: [
            "-ui-completed",
            "-ui-trends-eligible",
            "-AppleInterfaceStyle",
            "Dark"
        ])

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        let chart = app.descendants(matching: .any)["weight-trend-chart"]
        XCTAssertTrue(chart.exists)
        XCTAssertEqual(chart.label, "Smoothed weight trend")
        XCTAssertTrue(app.staticTexts["Eligible"].exists)
        XCTAssertTrue(app.staticTexts["+100 kcal"].exists)
        captureTask7("trends-eligible")
        let textualSummary = app.staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH 'Smoothed weight moved'")
        ).firstMatch
        for _ in 0..<3 where !textualSummary.exists {
            app.swipeUp()
        }
        XCTAssertTrue(textualSummary.exists)
    }

    func testTrendsShowsReasonedHold() {
        let app = launch(arguments: [
            "-ui-completed",
            "-ui-trends-hold",
            "-AppleInterfaceStyle",
            "Dark"
        ])

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        let eligibility = app.staticTexts["Target held"]
        for _ in 0..<5 where !eligibility.isHittable {
            app.swipeUp()
        }
        XCTAssertTrue(eligibility.isHittable)
        XCTAssertTrue(app.staticTexts["No change"].exists)
        XCTAssertTrue(app.staticTexts.matching(
            NSPredicate(format: "label CONTAINS '14 complete days'")
        ).firstMatch.exists)
        captureTask7("trends-ineligible-hold")
    }

    func testTrendsEvidenceRemainsReachableAtAccessibilitySize() {
        let app = launch(arguments: [
            "-ui-completed",
            "-ui-trends-hold",
            "-UIPreferredContentSizeCategoryName",
            "UICTContentSizeCategoryAccessibilityXXXL",
            "-UIAccessibilityReduceMotionEnabled",
            "YES"
        ])

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        let eligibility = app.staticTexts["Target held"]
        for _ in 0..<12 where !eligibility.isHittable {
            app.swipeUp()
        }
        XCTAssertTrue(eligibility.isHittable)
        XCTAssertTrue(app.staticTexts.matching(
            NSPredicate(format: "label CONTAINS '14 complete days'")
        ).firstMatch.exists)
    }

    func testTrendsEmptyStateDirectsTheNextAction() {
        let app = launch(arguments: ["-ui-completed"])

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-empty"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts["A pattern needs complete days."].exists)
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

    private func captureTask6(
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        do {
            let repository = URL(fileURLWithPath: #filePath)
                .deletingLastPathComponent()
                .deletingLastPathComponent()
            let directory = repository
                .appending(path: ".superpowers/sdd/task-6-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }

    private func captureTask7(
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        do {
            let repository = URL(fileURLWithPath: #filePath)
                .deletingLastPathComponent()
                .deletingLastPathComponent()
            let directory = repository
                .appending(path: ".superpowers/sdd/task-7-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }

}
