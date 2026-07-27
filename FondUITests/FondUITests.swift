import XCTest

@MainActor
final class FondUITests: XCTestCase {
    private let verificationStorageID = UUID().uuidString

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
        XCTAssertTrue(
            app.staticTexts["Choose the range you want to live in."].waitForExistence(timeout: 3)
        )
        app.buttons["save-target-weight-range"].tap()

        XCTAssertTrue(app.staticTexts["Choose a pace you can live with."].waitForExistence(timeout: 3))
        app.buttons["1 lb per week"].tap()
        app.buttons["Choose this pace"].tap()

        XCTAssertTrue(app.staticTexts["A steady pace"].waitForExistence(timeout: 3))
        app.buttons["Start with this target"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 6))
        XCTAssertTrue(app.descendants(matching: .any).matching(identifier: "today-target").firstMatch.exists)
    }

    func testOnboardingResumesPersistedStepAfterRelaunch() {
        var app = launch(arguments: ["-ui-health-denied"])
        app.buttons["Continue"].tap()
        XCTAssertTrue(app.staticTexts["Connect the pieces you already have."].waitForExistence(timeout: 3))
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-health-denied", "-ui-keep-state"]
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
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 6))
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
        app.launchArguments = verificationArguments + [
            "-ui-health-min-rate-below-resting",
            "-ui-keep-state"
        ]
        app.launch()

        XCTAssertTrue(app.staticTexts["Below your resting needs"].waitForExistence(timeout: 3))
        app.buttons["Start at maintenance"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 6))
        XCTAssertTrue(app.descendants(matching: .any).matching(identifier: "today-target").firstMatch.exists)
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
            scrollContentUp(in: app)
        }
        XCTAssertTrue(height.exists)
        XCTAssertTrue(weight.isHittable)
        capture("profile-accessibility-xxxl")
    }

    func testLoggedMealLifecyclePersistsAndCompletionIsReversible() {
        let app = launch(arguments: ["-ui-completed"])
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 3))

        openFoodSearch(in: app)
        captureTask6("food-search")

        let query = app.textFields["food-search-query"]
        query.tap()
        query.typeText("chicken thigh")
        app.buttons["food-search-submit"].tap()
        let result = app.descendants(matching: .any)["food-search-result-0"].firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 6))
        result.tap()

        let portionConfirm = app.buttons["portion-confirm"]
        XCTAssertTrue(portionConfirm.waitForExistence(timeout: 6))
        XCTAssertTrue(portionConfirm.isHittable)
        // The catalogue's default portion is 100 g, and the button commits to
        // what that costs before it is tapped.
        XCTAssertEqual(portionConfirm.label, "Log 209 kcal")
        captureTask6("portion-step")
        portionConfirm.tap()

        XCTAssertTrue(app.staticTexts["209 kcal"].waitForExistence(timeout: 3))
        for _ in 0..<4 {
            app.swipeDown()
        }
        captureTask6("today-with-meal")

        selectFondTab("Today", in: app)
        XCTAssertTrue(app.staticTexts["Chicken thigh, cooked"].waitForExistence(timeout: 3))
        // Rows open the editor on tap now, rather than exposing a separate
        // "Edit <name>" button the way the History list did.
        app.staticTexts["Chicken thigh, cooked"].tap()
        let save = app.buttons["logged-meal-save"]
        XCTAssertTrue(save.waitForExistence(timeout: 3))
        // Amounts move in steps rather than being typed: one tap takes 100 g
        // down to 90 g, and the nutrition follows from the catalogue.
        let decrement = app.buttons["analysis-item-decrement-0"]
        scrollToHittable(decrement, in: app)
        decrement.tap()
        XCTAssertTrue(app.staticTexts["188 kcal"].waitForExistence(timeout: 3))
        scrollToHittable(save, in: app)
        save.tap()

        selectFondTab("Today", in: app)
        XCTAssertTrue(app.staticTexts["188 kcal"].waitForExistence(timeout: 3))

        selectFondTab("Today", in: app)
        XCTAssertEqual(
            app.staticTexts.matching(NSPredicate(format: "label == 'Chicken thigh, cooked'")).count,
            1
        )
        app.buttons["Mark day complete"].tap()
        XCTAssertTrue(app.buttons["Mark day incomplete"].waitForExistence(timeout: 3))
        let historyHeader = app.descendants(matching: .any)["today-target"]
        for _ in 0..<4 where !historyHeader.isHittable {
            app.swipeDown()
        }
        captureTask6("history-complete")
        selectFondTab("Trends", in: app)
        XCTAssertTrue(app.staticTexts["Trends"].waitForExistence(timeout: 3))
        captureTask6("trends-empty")

        app.terminate()
        app.launchArguments = verificationArguments + [
            "-ui-reset", "-ui-keep-state", "-ui-completed"
        ]
        app.launch()
        XCTAssertTrue(app.staticTexts["188 kcal"].waitForExistence(timeout: 3))

        selectFondTab("Today", in: app)
        XCTAssertTrue(app.buttons["Mark day incomplete"].waitForExistence(timeout: 3))
        app.buttons["Mark day incomplete"].tap()
        XCTAssertTrue(app.buttons["Mark day complete"].waitForExistence(timeout: 3))
        // Delete is reachable from the row's context menu as well as the swipe.
        app.staticTexts["Chicken thigh, cooked"].press(forDuration: 1.1)
        let deleteAction = app.buttons.matching(NSPredicate(format: "label == 'Delete'")).firstMatch
        XCTAssertTrue(deleteAction.waitForExistence(timeout: 4))
        deleteAction.tap()
        let confirmDelete = app.alerts.buttons["Delete"]
        XCTAssertTrue(confirmDelete.waitForExistence(timeout: 3))
        confirmDelete.tap()
        XCTAssertFalse(app.staticTexts["Chicken thigh, cooked"].waitForExistence(timeout: 2))

        selectFondTab("Today", in: app)
        XCTAssertTrue(app.descendants(matching: .any)["today-entries-empty"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["188 kcal"].exists)
    }

    func testTrackerKeepsCoreActionsReachableAtAccessibilityTextSize() {
        let app = launch(arguments: [
            "-ui-completed",
            "-UIPreferredContentSizeCategoryName",
            "UICTContentSizeCategoryAccessibilityXXXL",
            "-UIAccessibilityReduceMotionEnabled",
            "YES"
        ])

        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.descendants(matching: .any)["quick-log-composer"].isHittable)
        XCTAssertTrue(app.buttons["quick-log-menu"].isHittable)
        openFoodSearch(in: app)
        XCTAssertTrue(app.textFields["food-search-query"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.buttons["food-search-submit"].exists)
        let cancel = app.buttons["food-search-cancel"]
        XCTAssertTrue(cancel.isHittable)
        cancel.tap()
        revealFondTabs(in: app)
        XCTAssertTrue(app.tabBars.buttons["Library"].isHittable)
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
        XCTAssertTrue(app.staticTexts["Target 2,200"].exists)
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

        selectFondTab("Trends", in: app)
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
            scrollContentUp(in: app)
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

        selectFondTab("Trends", in: app)
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        let eligibility = app.staticTexts["Target held"]
        for _ in 0..<5 where !eligibility.isHittable {
            scrollContentUp(in: app)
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

        selectFondTab("Trends", in: app)
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        let eligibility = app.staticTexts["Target held"]
        for _ in 0..<24 where !eligibility.isHittable {
            app.scrollViews.firstMatch.swipeUp()
        }
        XCTAssertTrue(eligibility.isHittable)
        XCTAssertTrue(app.staticTexts.matching(
            NSPredicate(format: "label CONTAINS '14 complete days'")
        ).firstMatch.exists)
    }

    func testPhotoCandidateCorrectionConfirmationAndRecipeReuse() {
        // Reduce motion: the amount dropdowns are SwiftUI menus, and their
        // presentation animation otherwise keeps the app from ever going idle.
        let app = launch(arguments: [
            "-ui-completed", "-UIAccessibilityReduceMotionEnabled", "YES"
        ])
        openPhotoCapture(in: app)
        captureTask10("01-direct-photo")

        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["analysis-calorie-range"].exists)
        XCTAssertTrue(app.descendants(matching: .any)["analysis-hidden-calorie-prompts"].exists)
        XCTAssertEqual(app.staticTexts["analysis-item-name-0"].label, "Chicken grain bowl")
        XCTAssertTrue(app.staticTexts["low confidence"].exists)
        captureTask10("02-meal-candidate")

        let itemCalories = app.staticTexts["analysis-item-calories-0"]
        XCTAssertEqual(itemCalories.label, "510 kcal")
        // Calories are read-only: the estimate is corrected by saying how much
        // was eaten, and "1 bowl" becomes half a bowl more through the
        // fraction dropdown a counted unit deserves.
        chooseAmount(
            "analysis-item-amount-0-fraction-half",
            fromMenu: "analysis-item-amount-0-fraction",
            in: app
        )
        XCTAssertEqual(app.buttons["analysis-item-amount-0-whole"].value as? String, "1")
        XCTAssertEqual(app.buttons["analysis-item-amount-0-fraction"].value as? String, "one half")
        XCTAssertTrue(app.staticTexts["765 kcal"].waitForExistence(timeout: 4))
        captureTask10("03-meal-correction")

        scrollToHittable(app.buttons["Confirm meal"], in: app)
        app.buttons["Confirm meal"].tap()
        XCTAssertTrue(app.staticTexts["This meal is yours."].waitForExistence(timeout: 4))
        XCTAssertFalse(app.staticTexts["430–620 kcal"].exists)
        XCTAssertEqual(app.staticTexts["analysis-item-calories-0"].label, "765 kcal")

        for _ in 0..<4 {
            app.swipeDown()
        }
        captureTask10("04-meal-confirmed")

        let recipeName = app.textFields["recipe-name"]
        scrollToHittable(recipeName, in: app)
        recipeName.tap()
        recipeName.typeText("Post-run bowl\n")
        scrollToHittable(app.buttons["Save as recipe"], in: app)
        app.buttons["Save as recipe"].tap()
        XCTAssertTrue(app.staticTexts["Saved Post-run bowl"].waitForExistence(timeout: 3))
        captureTask10("05-recipe-saved")

        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["765 kcal"].waitForExistence(timeout: 4))
        selectFondTab("Library", in: app)
        XCTAssertTrue(app.staticTexts["Post-run bowl"].waitForExistence(timeout: 5))
        captureTask10("06-recipe-preserved")
    }

    func testNutritionLabelServingMathStaysLocal() {
        // Reduce motion: see the note on the photo-correction test above.
        let app = launch(arguments: [
            "-ui-completed", "-UIAccessibilityReduceMotionEnabled", "YES"
        ])
        openNutritionLabelCapture(in: app)
        captureTask10("07-direct-label")

        XCTAssertTrue(app.staticTexts["Count what you ate."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["label-extracted-serving"].exists)
        let wholeServings = app.buttons["label-consumed-servings-whole"]
        let fractionServings = app.buttons["label-consumed-servings-fraction"]
        XCTAssertTrue(wholeServings.waitForExistence(timeout: 3))
        XCTAssertEqual(wholeServings.value as? String, "1")
        XCTAssertEqual(fractionServings.value as? String, "no fraction")
        captureTask10("08-label-candidate")

        // The dropdowns are the only way to change an amount now, and they
        // refuse to land on a portion nobody could have eaten: no whole
        // servings and no fraction snaps to the smallest real portion rather
        // than logging nothing.
        chooseAmount(
            "label-consumed-servings-whole-0",
            fromMenu: "label-consumed-servings-whole",
            in: app
        )
        chooseAmount(
            "label-consumed-servings-fraction-none",
            fromMenu: "label-consumed-servings-fraction",
            in: app
        )
        XCTAssertEqual(wholeServings.value as? String, "0")
        XCTAssertEqual(fractionServings.value as? String, "one eighth")
        XCTAssertEqual(app.staticTexts["label-total-calories"].label, "20 kcal")

        // Two and a half servings, and the local total follows every pick
        // without a separate "apply" action.
        chooseAmount(
            "label-consumed-servings-whole-2",
            fromMenu: "label-consumed-servings-whole",
            in: app
        )
        chooseAmount(
            "label-consumed-servings-fraction-half",
            fromMenu: "label-consumed-servings-fraction",
            in: app
        )
        XCTAssertEqual(wholeServings.value as? String, "2")
        XCTAssertEqual(fractionServings.value as? String, "one half")
        XCTAssertTrue(app.staticTexts["400 kcal"].waitForExistence(timeout: 3))
        captureTask10("09-label-servings")

        app.buttons["Confirm label meal"].tap()
        XCTAssertTrue(app.staticTexts["The label is counted."].waitForExistence(timeout: 4))
        captureTask10("10-label-confirmed")

        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["400 kcal"].waitForExistence(timeout: 4))
    }


    func testUnavailableAnalyzerPreservesPhotoAndOffersFoodSearch() {
        let app = launch(arguments: ["-ui-completed", "-ui-analysis-unavailable"])
        openPhotoCapture(in: app)

        let searchForFood = app.buttons["analysis-search-food"]
        XCTAssertTrue(searchForFood.waitForExistence(timeout: 5))
        searchForFood.tap()
        XCTAssertTrue(app.textFields["food-search-query"].waitForExistence(timeout: 5))
    }

    /// The headline promise: a mis-identified ingredient can be swapped, and
    /// only that row changes.
    func testCorrectingAnIngredientReplacesOnlyThatRowsNutrition() {
        let app = launch(arguments: ["-ui-completed"])
        openPhotoCapture(in: app)


        let correct = app.buttons["analysis-item-correct-0"]
        XCTAssertTrue(correct.waitForExistence(timeout: 8))
        let originalName = app.staticTexts["analysis-item-name-0"].label
        correct.tap()

        let field = app.textFields["food-search-query"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        XCTAssertTrue(app.keyboards.element.waitForExistence(timeout: 5))
        field.typeText("chicken thigh\n")

        let result = app.descendants(matching: .any)["food-search-result-0"].firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 6))
        result.tap()
        let use = app.buttons["portion-confirm"]
        XCTAssertTrue(use.waitForExistence(timeout: 6))
        use.tap()

        XCTAssertTrue(
            app.staticTexts["Chicken thigh, cooked"].waitForExistence(timeout: 6),
            "The corrected ingredient should take the catalogue food's name."
        )
        XCTAssertNotEqual(
            app.staticTexts["analysis-item-name-0"].label,
            originalName,
            "The corrected row should no longer read as the analyzer named it."
        )
        XCTAssertTrue(
            app.staticTexts["analysis-item-source-0"].label.contains("USDA"),
            "A corrected row must say where its nutrition now comes from."
        )
    }

    /// Search needs the network. Failing it must offer a way forward rather
    /// than a dead end.
    func testOfflineFoodSearchExplainsItselfAndOffersRetry() {
        let app = launch(arguments: ["-ui-completed", "-ui-food-search-offline"])
        openFoodSearch(in: app)

        let field = app.textFields["food-search-query"]
        field.tap()
        XCTAssertTrue(app.keyboards.element.waitForExistence(timeout: 5))
        field.typeText("chicken thigh\n")

        XCTAssertTrue(
            app.staticTexts["food-search-error"].waitForExistence(timeout: 6),
            "An offline search must say so."
        )
        XCTAssertTrue(app.buttons["food-search-retry"].exists, "Offline is retryable.")
    }

    /// A food the catalogue does not carry still has to be loggable.
    func testNoCatalogueMatchOffersAnEstimateWhenCorrectingAnIngredient() {
        let app = launch(arguments: ["-ui-completed", "-ui-food-search-empty"])
        openPhotoCapture(in: app)


        let correct = app.buttons["analysis-item-correct-0"]
        XCTAssertTrue(correct.waitForExistence(timeout: 8))
        correct.tap()

        let field = app.textFields["food-search-query"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        XCTAssertTrue(app.keyboards.element.waitForExistence(timeout: 5))
        field.typeText("grandma's casserole\n")

        XCTAssertTrue(
            app.staticTexts["food-search-empty"].waitForExistence(timeout: 6),
            "A no-match search must say so."
        )
        XCTAssertTrue(
            app.buttons["food-search-estimate"].exists,
            "A food no catalogue carries must still be loggable via an estimate."
        )
    }

    func testOfflineCaptureRelaunchesWithDurableDraftAndManualRetry() {
        var app = launch(arguments: ["-ui-completed", "-ui-analysis-offline"])
        openPhotoCapture(in: app)


        XCTAssertTrue(app.staticTexts["The photo is safe offline."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Retry now"].exists)
        captureTask10("11-offline-safe")
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-completed", "-ui-keep-state"]
        app.launch()
        XCTAssertTrue(app.staticTexts["The photo is safe offline."].waitForExistence(timeout: 5))
        captureTask10("12-offline-relaunch")

        app.buttons["Retry now"].tap()
        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        captureTask10("13-manual-retry")
        XCTAssertEqual(app.staticTexts["analysis-item-name-0"].label, "Chicken grain bowl")
    }

    func testCompletedCandidateRelaunchesForConfirmation() {
        var app = launch(arguments: ["-ui-completed"])
        openPhotoCapture(in: app)

        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["analysis-item-name-0"].label, "Chicken grain bowl")
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-completed", "-ui-keep-state"]
        app.launch()

        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["analysis-item-name-0"].label, "Chicken grain bowl")
        captureTask10("14-completed-candidate-relaunch")
    }

    /// The fallback under test only exists where no camera does, so this is a
    /// simulator-only property rather than one a phone can contradict.
    func testBarcodeCaptureOffersSimulatorFallbackAndRejectsInvalidGTIN() throws {
        try XCTSkipUnless(isSimulator, "A device has a real camera, so there is no fallback to offer.")
        let app = launch(arguments: ["-ui-completed"])
        openBarcodeCapture(in: app)

        XCTAssertTrue(app.staticTexts["Scan the package."].waitForExistence(timeout: 4))
        XCTAssertTrue(app.descendants(matching: .any)["barcode-camera-unavailable"].exists)
        let barcode = app.textFields["barcode-manual-input"]
        barcode.tap()
        barcode.typeText("123")
        app.buttons["barcode-manual-lookup"].tap()

        XCTAssertTrue(
            app.staticTexts[
                "Error: Enter a valid 8, 12, 13, or 14 digit barcode, including its check digit."
            ].waitForExistence(timeout: 3)
        )
    }

    private func openPhotoCapture(in app: XCUIApplication) {
        openDirectCapture(identifier: "quick-log-menu-photo", in: app)
    }

    private func openNutritionLabelCapture(in app: XCUIApplication) {
        openDirectCapture(identifier: "quick-log-menu-nutrition-label", in: app)
    }

    private func openBarcodeCapture(in app: XCUIApplication) {
        openDirectCapture(identifier: "quick-log-menu-scan", in: app)
    }

    private func openDirectCapture(identifier: String, in app: XCUIApplication) {
        openQuickLogMenu(in: app)
        let route = app.buttons[identifier]
        XCTAssertTrue(route.waitForExistence(timeout: 5))
        route.tap()
    }

    /// The Settings gear is gone; its content lives under Library › Preferences.
    private func openPreferences(in app: XCUIApplication) {
        selectFondTab("Library", in: app)
        let preferences = app.descendants(matching: .any)["library-preferences"].firstMatch
        XCTAssertTrue(preferences.waitForExistence(timeout: 5))
        preferences.tap()
        XCTAssertTrue(app.descendants(matching: .any)["settings-export-json"].waitForExistence(timeout: 5))
    }

    /// Today is identified by its hero rather than by a headline, since the
    /// redesign replaced the editorial title with the calorie card.
    private func assertOnToday(_ app: XCUIApplication, timeout: TimeInterval = 5) {
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: timeout))
    }


    func testSettingsRequiresExactTypedDeleteAndReturnsToOnboarding() {
        let app = launch(arguments: ["-ui-completed"])
        openPreferences(in: app)
        // Health availability lives on Library itself; goal pace moved to Plan.
        XCTAssertTrue(app.staticTexts["Preferences"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.descendants(matching: .any)["settings-units"].exists)
        XCTAssertTrue(app.descendants(matching: .any)["settings-image-policy"].exists)
        let reset = app.buttons["settings-reset"]
        for _ in 0..<2 { app.scrollViews.firstMatch.swipeUp() }
        XCTAssertTrue(reset.isHittable)
        reset.tap()

        let confirmation = app.textFields["settings-reset-confirmation"]
        XCTAssertTrue(confirmation.waitForExistence(timeout: 3))
        confirmation.tap()
        confirmation.typeText("delete")
        XCTAssertFalse(app.buttons["settings-reset-delete"].isEnabled)
        app.buttons["Cancel"].tap()
        XCTAssertFalse(confirmation.waitForExistence(timeout: 2))
        reset.tap()
        XCTAssertTrue(confirmation.waitForExistence(timeout: 3))
        confirmation.tap()
        confirmation.typeText("DELETE")
        XCTAssertTrue(app.buttons["settings-reset-delete"].isEnabled)
        app.buttons["settings-reset-delete"].tap()

        XCTAssertTrue(app.staticTexts["Your health stays yours."].waitForExistence(timeout: 5))
    }

    /// The custom floating tab bar this used to guard against is gone; the system
    /// tab bar and its accessory own their safe area, and content is meant to
    /// scroll underneath them.
    ///
    /// The property still worth holding is the one a person actually feels: the
    /// last thing on each tab can be scrolled to and tapped, rather than sitting
    /// permanently trapped behind the bar.
    func testLastContentOnEachTabRemainsReachableBehindTheTabBar() {
        let app = launch(arguments: ["-ui-completed", "-ui-trends-eligible"])
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 6))

        assertReachableAfterScrolling(
            app.descendants(matching: .any).matching(
                NSPredicate(format: "identifier BEGINSWITH 'today-complete-'")
            ).firstMatch,
            in: app,
            screen: "Today"
        )

        selectFondTab("Trends", in: app)
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 6))
        assertReachableAfterScrolling(
            app.staticTexts.matching(
                NSPredicate(format: "label BEGINSWITH 'Fond used at least 14 complete days'")
            ).firstMatch,
            in: app,
            screen: "Trends"
        )

        selectFondTab("Plan", in: app)
        assertReachableAfterScrolling(
            app.descendants(matching: .any)["plan-scheduling-soon"].firstMatch,
            in: app,
            screen: "Plan"
        )

        selectFondTab("Library", in: app)
        assertReachableAfterScrolling(
            app.descendants(matching: .any)["library-preferences"].firstMatch,
            in: app,
            screen: "Library"
        )
    }

    private func assertReachableAfterScrolling(
        _ element: XCUIElement,
        in app: XCUIApplication,
        screen: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        XCTAssertTrue(
            element.waitForExistence(timeout: 6),
            "\(screen): the last content element never appeared",
            file: file,
            line: line
        )
        for _ in 0..<10 where !element.isHittable {
            scrollContentUp(in: app)
        }
        XCTAssertTrue(
            element.isHittable,
            "\(screen): the last content element stays trapped behind the tab bar",
            file: file,
            line: line
        )
    }

    /// Drags the page up by roughly one screenful.
    ///
    /// Deliberately not `app.swipeUp()`: that gesture starts near the bottom
    /// edge, where a physical device reads an upward drag as the system Home
    /// gesture and backgrounds the app mid-test. A simulator is forgiving about
    /// this and a phone is not.
    ///
    /// Anchoring in the middle also keeps the drag off Today's date rail, which
    /// is a horizontal scroll view near the top; a gesture starting there
    /// scrolls the days instead of the page.
    private func scrollContentUp(in app: XCUIApplication) {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7))
            .press(
                forDuration: 0.05,
                thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3))
            )
    }

    /// The runner is compiled for whichever destination the suite targets, so
    /// this reports where the app under test is actually running.
    private var isSimulator: Bool {
#if targetEnvironment(simulator)
        true
#else
        false
#endif
    }

    func testTask11VisualMatrix() {
        let configurations: [(String, [String])] = [
            ("light-default", ["-AppleInterfaceStyle", "Light"]),
            ("dark-default", ["-AppleInterfaceStyle", "Dark"]),
            ("light-xxxl", [
                "-AppleInterfaceStyle",
                "Light",
                "-UIPreferredContentSizeCategoryName",
                "UICTContentSizeCategoryAccessibilityXXXL",
                "-UIAccessibilityReduceMotionEnabled",
                "YES",
            ]),
            ("dark-xxxl", [
                "-AppleInterfaceStyle",
                "Dark",
                "-UIPreferredContentSizeCategoryName",
                "UICTContentSizeCategoryAccessibilityXXXL",
                "-UIAccessibilityReduceMotionEnabled",
                "YES",
            ]),
        ]

        for (appearance, arguments) in configurations {
            XCUIDevice.shared.appearance = appearance.hasPrefix("dark") ? .dark : .light
            let prefix = "\(task11DeviceName)-\(appearance)"
            let app = launch(arguments: ["-ui-completed", "-ui-trends-eligible"] + arguments)
            XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 4))
            captureTask11("\(prefix)-today")

            selectFondTab("Today", in: app)
            XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 4))
            // The eligible-trends fixture marks some days complete, so the row
            // reads either way depending on the seeded state.
            let completion = app.buttons.matching(
                NSPredicate(format: "label BEGINSWITH 'Mark day '")
            ).firstMatch
            for _ in 0..<6 where !completion.exists { scrollContentUp(in: app) }
            XCTAssertTrue(completion.waitForExistence(timeout: 4))
            captureTask11("\(prefix)-history")

            selectFondTab("Trends", in: app)
            XCTAssertTrue(app.staticTexts["Trends"].waitForExistence(timeout: 4))
            XCTAssertTrue(app.descendants(matching: .any)["weight-trend-chart"].waitForExistence(timeout: 4))
            XCTAssertTrue(app.descendants(matching: .any)["weight-trend-chart-summary"].exists)
            captureTask11("\(prefix)-trends")

            selectFondTab("Today", in: app)
            openPhotoCapture(in: app)
            captureTask11("\(prefix)-capture")

            XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 6))
            captureTask11("\(prefix)-confirmation")
            app.buttons["Done"].tap()

            // The Settings gear is gone; Preferences lives under Library.
            openPreferences(in: app)
            XCTAssertTrue(app.staticTexts["Preferences"].waitForExistence(timeout: 4))
            captureTask11("\(prefix)-settings")
            if prefix == "iphone-17-pro-light-default" {
                let reset = app.buttons["settings-reset"]
                scrollToHittable(reset, in: app)
                reset.tap()
                let confirmation = app.textFields["settings-reset-confirmation"]
                XCTAssertTrue(confirmation.waitForExistence(timeout: 3))
                confirmation.tap()
                confirmation.typeText("DELETE")
                XCTAssertTrue(app.buttons["settings-reset-delete"].isEnabled)
                captureTask11("iphone-17-pro-light-default-settings-reset-confirmation")
                app.buttons["Cancel"].tap()
            }
            app.terminate()

            let onboarding = launch(arguments: ["-ui-health-denied"] + arguments)
            XCTAssertTrue(onboarding.staticTexts["Your health stays yours."].waitForExistence(timeout: 4))
            captureTask11("\(prefix)-onboarding")
            onboarding.terminate()
        }
    }

    func testTrendsEmptyStateDirectsTheNextAction() {
        let app = launch(arguments: ["-ui-completed"])

        selectFondTab("Trends", in: app)
        XCTAssertTrue(app.descendants(matching: .any)["trends-empty"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts["A pattern needs complete days."].exists)
    }

    private var task11DeviceName: String {
        let rawName = ProcessInfo.processInfo.environment["SIMULATOR_DEVICE_NAME"] ?? "simulator"
        return rawName.lowercased().replacingOccurrences(
            of: "[^a-z0-9]+",
            with: "-",
            options: .regularExpression
        ).trimmingCharacters(in: CharacterSet(charactersIn: "-"))
    }

    private var verificationArguments: [String] {
        ["-ui-testing", "-verification-storage-id", verificationStorageID]
    }

    private func launch(arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-reset"] + arguments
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
        XCTAssertTrue(
            app.staticTexts["Choose the range you want to live in."].waitForExistence(timeout: 3)
        )
        app.buttons["save-target-weight-range"].tap()
        XCTAssertTrue(app.staticTexts["Choose a pace you can live with."].waitForExistence(timeout: 3))
    }

    private func capture(_ name: String, task: Int) {
        captureScreenshot(named: name, into: ".superpowers/sdd/task-\(task)-screenshots")
    }

    private func capture(_ name: String) { capture(name, task: 5) }
    private func captureTask6(_ name: String) { capture(name, task: 6) }
    private func captureTask7(_ name: String) { capture(name, task: 7) }
    private func captureTask10(_ name: String) { capture(name, task: 10) }
    private func captureTask11(_ name: String) { capture(name, task: 11) }

}

/// The shared entry points into logging a food by name.
///
/// Every suite drives the same journey — the capture screen's Search tool, a
/// query, a match, then the portion step — so it lives once here rather than
/// retyped per test class.
@MainActor
extension XCTestCase {
    func scrollToHittable(
        _ element: XCUIElement,
        in app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let todayScroll = app.scrollViews["today-scroll"]
        let scrollView = todayScroll.isHittable
            ? todayScroll
            : app.scrollViews.allElementsBoundByIndex.first(where: \.isHittable)
                ?? app.scrollViews.firstMatch
        for _ in 0..<12 where !element.isHittable {
            scrollView.swipeUp()
        }
        XCTAssertTrue(element.isHittable, file: file, line: line)
    }

    /// Household amounts are picked, not stepped: tap the dropdown, then the
    /// option inside it. Both are buttons as far as XCUITest is concerned.
    func chooseAmount(
        _ optionIdentifier: String,
        fromMenu menuIdentifier: String,
        in app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let menu = app.buttons[menuIdentifier]
        scrollToHittable(menu, in: app, file: file, line: line)
        menu.tap()
        let option = app.buttons[optionIdentifier]
        XCTAssertTrue(option.waitForExistence(timeout: 3), file: file, line: line)
        option.tap()
    }

    func revealFondTabs(
        in app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let todayTab = app.tabBars.buttons["Today"]
        if todayTab.isHittable { return }

        let scrollView = app.scrollViews["today-scroll"]
        XCTAssertTrue(scrollView.waitForExistence(timeout: 6), file: file, line: line)
        let dragStart = scrollView.coordinate(
            withNormalizedOffset: CGVector(dx: 0.5, dy: 0.32)
        )
        let dragEnd = scrollView.coordinate(
            withNormalizedOffset: CGVector(dx: 0.5, dy: 0.05)
        )
        for _ in 0..<3 where !todayTab.isHittable {
            dragStart.press(forDuration: 0.05, thenDragTo: dragEnd)
        }
        XCTAssertTrue(
            todayTab.isHittable,
            "Scrolling Today did not reveal the native tabs.",
            file: file,
            line: line
        )
    }

    func selectFondTab(
        _ title: String,
        in app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        revealFondTabs(in: app, file: file, line: line)
        let tab = app.tabBars.buttons[title]
        XCTAssertTrue(tab.waitForExistence(timeout: 5), file: file, line: line)
        tab.tap()
    }

    func openQuickLogMenu(
        in app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let menu = app.buttons["quick-log-menu"]
        if !menu.exists {
            let compactLog = app.descendants(matching: .any)["log-pill"].firstMatch
            XCTAssertTrue(compactLog.waitForExistence(timeout: 5), file: file, line: line)
            compactLog.tap()
        }
        XCTAssertTrue(menu.waitForExistence(timeout: 5), file: file, line: line)
        menu.tap()
    }

    /// Opens catalogue search directly from the persistent composer menu.
    func openFoodSearch(
        in app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        openQuickLogMenu(in: app, file: file, line: line)
        let search = app.buttons["quick-log-menu-search"]
        XCTAssertTrue(search.waitForExistence(timeout: 4), file: file, line: line)
        search.tap()
        XCTAssertTrue(
            app.textFields["food-search-query"].waitForExistence(timeout: 5),
            "The food search screen did not open.",
            file: file,
            line: line
        )
        XCTAssertTrue(
            app.staticTexts["FIND A FOOD"].exists,
            "The food search chapter header is missing.",
            file: file,
            line: line
        )
    }

    /// Logs one catalogue food end to end: search, first match, portion step.
    ///
    /// `incrementing` taps the portion stepper before confirming, so a test
    /// that needs something other than the catalogue's default portion can say
    /// so in one argument.
    func logFoodBySearch(
        _ query: String,
        in app: XCUIApplication,
        incrementing steps: Int = 0,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        openFoodSearch(in: app, file: file, line: line)

        let field = app.textFields["food-search-query"]
        XCTAssertTrue(field.waitForExistence(timeout: 6), file: file, line: line)
        field.tap()
        // The screen takes focus itself as it settles. Typing before the
        // keyboard is up fails outright rather than retrying, so wait for it.
        XCTAssertTrue(
            app.keyboards.element.waitForExistence(timeout: 6),
            "The food search field never took keyboard focus.",
            file: file,
            line: line
        )
        // Submit with the keyboard's Search key rather than tapping the button.
        // Focusing the field scrolls the form, so a button tap resolved from an
        // earlier snapshot can land on stale coordinates; the return key cannot
        // miss, and it is how someone would actually search.
        field.typeText(query + "\n")

        let result = app.descendants(matching: .any)["food-search-result-0"].firstMatch
        XCTAssertTrue(
            result.waitForExistence(timeout: 6),
            "Nothing matched \"\(query)\" in the food catalogue.",
            file: file,
            line: line
        )
        result.tap()

        let confirm = app.buttons["portion-confirm"]
        XCTAssertTrue(
            confirm.waitForExistence(timeout: 6),
            "The portion step never appeared for \"\(query)\".",
            file: file,
            line: line
        )
        for _ in 0..<steps {
            app.buttons["portion-increment"].tap()
        }
        confirm.tap()
    }
}
