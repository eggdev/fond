import PhotosUI
import SwiftUI
import UIKit

struct MealCaptureContext: Equatable, Sendable {
    var occasion: MealOccasion?
    var details: String

    init(occasion: MealOccasion? = nil, details: String = "") {
        self.occasion = occasion
        self.details = details
    }

    var analysisHints: String? {
        let normalizedDetails = details.trimmingCharacters(in: .whitespacesAndNewlines)
        var evidence: [String] = []
        if let occasion {
            evidence.append("Meal occasion: \(occasion.rawValue).")
        }
        if !normalizedDetails.isEmpty {
            evidence.append("User description: \(normalizedDetails)")
        }
        return evidence.isEmpty ? nil : evidence.joined(separator: " ")
    }

    func analysisHints(for mode: MealCaptureMode) -> String? {
        mode == .nutritionLabel ? nil : analysisHints
    }
}

enum CaptureInitialRoute: Equatable, Sendable {
    case photo
    case barcode
    case nutritionLabel

    fileprivate var inputMode: CaptureInputMode {
        switch self {
        case .photo: .mealPhoto
        case .barcode: .barcode
        case .nutritionLabel: .nutritionLabel
        }
    }

    fileprivate var opensCamera: Bool {
        self == .photo || self == .nutritionLabel
    }
}

private enum CaptureInputMode: String, CaseIterable, Identifiable {
    case mealPhoto
    case barcode
    case nutritionLabel
    case search

    var id: Self { self }

    /// Whether picking this tool should act immediately rather than waiting for
    /// a second confirming tap.
    var actsOnSelection: Bool { self == .barcode }

    var title: String {
        switch self {
        case .mealPhoto: "Photo"
        case .barcode: "Scan"
        case .nutritionLabel: "Label"
        case .search: "Search"
        }
    }

    var symbol: String {
        switch self {
        case .mealPhoto: "camera"
        case .barcode: "barcode.viewfinder"
        case .nutritionLabel: "doc.text.viewfinder"
        case .search: "magnifyingglass"
        }
    }

    var identifier: String {
        switch self {
        case .mealPhoto: "capture-mode-photo"
        case .barcode: "capture-mode-barcode"
        case .nutritionLabel: "capture-mode-label"
        case .search: "capture-mode-search"
        }
    }
}

private struct BarcodeCapturePresentation: Identifiable {
    let id = UUID()
    let model: BarcodeViewModel
}

struct CaptureView: View {
    @Bindable var model: AnalysisViewModel
    let captureCamera: any CaptureCameraProviding
    let initialRoute: CaptureInitialRoute?
    let didSave: (Meal) -> Void
    let openFoodSearch: () -> Void
    let foodSearch: any FoodSearching

    @Environment(\.dismiss) private var dismiss
    @State private var inputMode: CaptureInputMode
    @State private var context = MealCaptureContext()
    @State private var photoItem: PhotosPickerItem?
    @State private var isShowingCamera = false
    @State private var isShowingPhotoPicker = false
    @State private var barcodePresentation: BarcodeCapturePresentation?
    @State private var recipes: [Recipe] = []
    @State private var captureError: String?
    @State private var isShowingDiscardConfirmation = false
    @State private var hasStartedInitialRoute = false
    @State private var didSubmitDirectMedia = false
    @FocusState private var isDescriptionFocused: Bool

    init(
        model: AnalysisViewModel,
        captureCamera: any CaptureCameraProviding,
        initialRoute: CaptureInitialRoute? = nil,
        didSave: @escaping (Meal) -> Void,
        openFoodSearch: @escaping () -> Void,
        foodSearch: any FoodSearching
    ) {
        self.model = model
        self.captureCamera = captureCamera
        self.initialRoute = initialRoute
        self.didSave = didSave
        self.openFoodSearch = openFoodSearch
        self.foodSearch = foodSearch
        _inputMode = State(initialValue: initialRoute?.inputMode ?? .mealPhoto)
    }

    var body: some View {
        content
        .navigationTitle("Capture meal")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(FondColor.canvas, for: .navigationBar)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button(model.phase == .idle ? "Cancel" : "Done") {
                    requestDismiss()
                }
            }
        }
        .sheet(isPresented: $isShowingCamera, onDismiss: handleCameraDismissal) {
            CameraPicker(
                onImage: { image in
                    didSubmitDirectMedia = initialRoute != nil
                    isShowingCamera = false
                    let mode = analysisMode
                    let hints = submissionHints
                    Task {
                        await model.submit(
                            image: image,
                            mode: mode,
                            hints: hints
                        )
                    }
                },
                onCancel: { isShowingCamera = false }
            )
            .ignoresSafeArea()
        }
        .fullScreenCover(
            item: $barcodePresentation,
            onDismiss: handleBarcodeDismissal
        ) { presentation in
            NavigationStack {
                BarcodeCaptureView(
                    model: presentation.model,
                    didSave: { meal in
                        barcodePresentation = nil
                        didSave(meal)
                        dismiss()
                    },
                    openFoodSearch: {
                        barcodePresentation = nil
                        dismiss()
                        openFoodSearch()
                    }
                )
            }
            .presentationBackground(FondColor.canvas)
        }
        .photosPicker(
            isPresented: $isShowingPhotoPicker,
            selection: $photoItem,
            matching: .images
        )
        .task {
            reloadRecipes()
            startInitialRouteIfNeeded()
        }
        .onChange(of: photoItem) { _, newItem in
            guard let newItem else { return }
            didSubmitDirectMedia = initialRoute != nil
            let mode = analysisMode
            let hints = submissionHints
            Task { await loadPhoto(newItem, mode: mode, hints: hints) }
        }
        .onChange(of: isShowingPhotoPicker) { wasShowing, isShowing in
            guard wasShowing, !isShowing, initialRoute != nil else { return }
            Task { @MainActor in
                await Task.yield()
                guard photoItem == nil else { return }
                dismiss()
            }
        }
        .alert(
            "Discard this meal?",
            isPresented: $isShowingDiscardConfirmation
        ) {
            Button("Keep Editing", role: .cancel) {}
            Button("Discard", role: .destructive) { dismiss() }
        } message: {
            Text("Your meal details have not been analyzed or saved.")
        }
    }

    /// Split out of `body` so the type checker has a budget to work in: the
    /// phase switch plus the sheet, cover, task, and alert chain below tipped
    /// over the limit as a single expression.
    @ViewBuilder
    private var content: some View {
        switch model.phase {
        case .awaitingConfirmation, .confirmed:
            confirmation
        case .processing:
            statusView(
                chapter: "SAVED · ANALYZING",
                title: model.isTextOnly ? "Estimating the meal." : "Reading the photo.",
                body: model.isTextOnly
                    ? "Your description is saved locally. Keep Fond open or return later; the draft survives either way."
                    : "The local photo is already safe. Keep Fond open or return later; the draft survives either way.",
                symbol: model.isTextOnly ? "text.alignleft" : "viewfinder"
            )
        case .waitingForRetry, .manualRetryRequired:
            retryView
        case .idle:
            captureMenu
        }
    }

    @ViewBuilder
    private var confirmation: some View {
        if model.nutritionLabel == nil {
            AnalysisConfirmationView(
                model: model,
                didConfirm: publishConfirmedMeal,
                didSaveRecipe: rememberRecipe,
                foodSearch: foodSearch
            )
        } else {
            NutritionLabelConfirmationView(
                model: model,
                didConfirm: publishConfirmedMeal,
                didSaveRecipe: rememberRecipe
            )
        }
    }

    private func rememberRecipe(_ recipe: Recipe) {
        recipes.removeAll { $0.id == recipe.id }
        recipes.insert(recipe, at: 0)
    }


    private var captureMenu: some View {
        ZStack {
            FondColor.canvas.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                    if initialRoute == nil {
                        captureModeSelector
                    }

                    switch inputMode {
                    case .mealPhoto:
                        framingGuide
                        mealContextEditor
                    case .nutritionLabel:
                        framingGuide
                    case .barcode:
                        scanRestart
                    case .search:
                        EmptyView()
                    }

                    if let message = captureError ?? model.errorMessage {
                        Text(message)
                            .fondType(FondTypography.body())
                            .foregroundStyle(FondColor.State.needsCare)
                            .fixedSize(horizontal: false, vertical: true)
                            .accessibilityLabel("Error: \(message)")
                    }

                    if initialRoute?.opensCamera == true, !captureCamera.isAvailable {
                        Text("The camera isn’t available. Choose a photo from your library or cancel.")
                            .fondType(FondTypography.metadata())
                            .foregroundStyle(FondColor.textSecondary)
                            .fixedSize(horizontal: false, vertical: true)
                            .accessibilityIdentifier("capture-camera-unavailable")
                    }

                    if inputMode != .nutritionLabel, !recipes.isEmpty, !isDescriptionFocused {
                        savedMeals
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, FondMetrics.Space.gutter)
                .padding(.top, FondMetrics.Space.step16)
                .padding(.bottom, 40)
            }
            .scrollDismissesKeyboard(.interactively)
            .safeAreaInset(edge: .bottom) {
                Group {
                    if isDescriptionFocused {
                        focusedCaptureAction
                    } else {
                        captureActions
                    }
                }
                .padding(.horizontal, FondMetrics.Space.gutter)
                .padding(.top, FondMetrics.Space.step12)
                .padding(.bottom, 10)
                .background(FondColor.canvas)
                .overlay(alignment: .top) {
                    Rectangle()
                        .fill(FondColor.border)
                        .frame(height: 1)
                        .allowsHitTesting(false)
                }
            }
        }
        // Search is the whole surface when chosen, rather than another sheet on
        // top of this one.
        .overlay {
            if inputMode == .search {
                FoodSearchView(
                    search: foodSearch,
                    remainingBefore: nil,
                    onConfirm: { item in
                        logSearched(item)
                    },
                    onUnavailable: { inputMode = .mealPhoto }
                )
                .background(FondColor.canvas.ignoresSafeArea())
            }
        }
    }

    /// Selecting Scan opens the scanner straight away. This is only the way
    /// back in after the scanner is dismissed without a result.
    private var scanRestart: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            Text("Point the camera at a product barcode.")
                .fondType(FondTypography.body())
                .foregroundStyle(FondColor.textBodyWarm)
            Button("Scan again") { presentBarcodeScanner() }
                .outlinedActionStyle()
                .accessibilityIdentifier("capture-scan-barcode")
        }
    }

    private var savedMeals: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            SectionHeader("Saved meals", metadata: "ONE TAP TO LOG")
            FondCard(padding: 0) {
                VStack(spacing: 0) {
                    ForEach(Array(recipes.enumerated()), id: \.element.id) { index, recipe in
                        Button { use(recipe) } label: {
                            HStack(alignment: .firstTextBaseline, spacing: FondMetrics.Space.step12) {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(recipe.name)
                                        .fondType(FondTypography.rowTitle())
                                        .foregroundStyle(FondColor.textPrimary)
                                    Text("\(recipe.items.count) item\(recipe.items.count == 1 ? "" : "s")")
                                        .fondType(FondTypography.metadata())
                                        .foregroundStyle(FondColor.textTertiary)
                                }
                                Spacer(minLength: FondMetrics.Space.step8)
                                CalorieValueText(
                                    kilocalories: recipe.items.reduce(0) { $0 + $1.calories }
                                )
                            }
                            .padding(FondMetrics.Space.step16)
                            .frame(minHeight: FondMetrics.minimumTapTarget)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Use \(recipe.name)")
                        .accessibilityIdentifier("use-recipe-\(recipe.id.uuidString)")
                        if index < recipes.count - 1 {
                            FondDivider()
                        }
                    }
                }
            }
        }
    }

    private var analysisMode: MealCaptureMode {
        inputMode == .nutritionLabel ? .nutritionLabel : .meal
    }

    private var submissionHints: String? {
        context.analysisHints(for: analysisMode)
    }

    /// The tool row. Picking a tool is the action — Scan opens the scanner, it
    /// does not reveal a button that says Scan.
    ///
    /// Wrapped rather than scrolled: a tool you have to swipe to find is a tool
    /// you do not know exists, which is the failure this row was meant to fix.
    private var captureModeSelector: some View {
        LazyVGrid(
            columns: Array(
                repeating: GridItem(.flexible(), spacing: FondMetrics.Space.step8),
                count: 3
            ),
            spacing: FondMetrics.Space.step8
        ) {
            ForEach(CaptureInputMode.allCases) { option in
                captureModeButton(option)
            }
        }
    }

    private func select(_ option: CaptureInputMode) {
        isDescriptionFocused = false
        captureError = nil
        inputMode = option
        if option.actsOnSelection {
            presentBarcodeScanner()
        }
    }

    private func presentBarcodeScanner() {
        barcodePresentation = BarcodeCapturePresentation(
            model: model.makeBarcodeViewModel()
        )
    }

    private func startInitialRouteIfNeeded() {
        guard !hasStartedInitialRoute,
              model.phase == .idle,
              let initialRoute else { return }
        hasStartedInitialRoute = true

        switch initialRoute {
        case .photo, .nutritionLabel:
            if captureCamera.isAvailable {
                beginCameraCapture()
            }
        case .barcode:
            presentBarcodeScanner()
        }
    }

    private func handleCameraDismissal() {
        guard initialRoute?.opensCamera == true,
              !didSubmitDirectMedia,
              model.phase == .idle else { return }
        dismiss()
    }

    private func handleBarcodeDismissal() {
        guard initialRoute == .barcode, model.phase == .idle else { return }
        dismiss()
    }

    private func logSearched(_ item: MealItem) {
        do {
            let meal = try model.confirmSearchedItem(item)
            didSave(meal)
            dismiss()
        } catch {
            inputMode = .mealPhoto
            captureError = "That food could not be logged."
        }
    }

    private var mealContextEditor: some View {
        VStack(alignment: .leading, spacing: 16) {
            VStack(alignment: .leading, spacing: 10) {
                sectionLabel("MEAL")
                LazyVGrid(
                    columns: [GridItem(.flexible()), GridItem(.flexible())],
                    spacing: 8
                ) {
                    ForEach(MealOccasion.allCases) { occasion in
                        let isSelected = context.occasion == occasion
                        Button {
                            context.occasion = isSelected ? nil : occasion
                        } label: {
                            Text(occasion.rawValue)
                                .font(.callout.weight(.semibold))
                                .frame(maxWidth: .infinity, minHeight: 40)
                                .foregroundStyle(isSelected ? Color.white : FondColor.textPrimary)
                                .background(isSelected ? FondColor.State.optimal : FondColor.canvas)
                                .clipShape(RoundedRectangle(cornerRadius: 9))
                                .overlay {
                                    RoundedRectangle(cornerRadius: 9)
                                        .stroke(FondColor.border, lineWidth: isSelected ? 0 : 1)
                                }
                        }
                        .buttonStyle(.plain)
                        .accessibilityValue(isSelected ? "Selected" : "Not selected")
                        .accessibilityIdentifier(
                            "capture-occasion-\(occasion.rawValue.lowercased())"
                        )
                    }
                }
            }

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    sectionLabel("DETAILS THE PHOTO CAN’T SHOW")
                    Spacer()
                    Text("Optional")
                        .font(.caption)
                        .foregroundStyle(FondColor.textSecondary)
                }
                TextField(
                    "e.g. dressing on the side, half the rice",
                    text: $context.details,
                    axis: .vertical
                )
                .lineLimit(3...6)
                .focused($isDescriptionFocused)
                .padding(12)
                .background(FondColor.canvas)
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .overlay {
                    RoundedRectangle(cornerRadius: 10)
                        .stroke(FondColor.border, lineWidth: 1)
                }
                .accessibilityIdentifier("capture-meal-description")
                .accessibilityLabel("Details the photo can’t show. Optional")
                .accessibilityHint(
                    "Add preparation, portions, sauces, or sides that are not clear in the photo."
                )
                .onChange(of: context.details) { _, value in
                    context.details = Self.prefix(value, maximumUTF16Count: 1_500)
                }
            }
        }
    }

    private static func prefix(_ value: String, maximumUTF16Count: Int) -> String {
        guard value.utf16.count > maximumUTF16Count else { return value }
        var units = 0
        var end = value.startIndex
        while end < value.endIndex {
            let next = value.index(after: end)
            let characterUnits = value[end..<next].utf16.count
            guard units + characterUnits <= maximumUTF16Count else { break }
            units += characterUnits
            end = next
        }
        return String(value[..<end])
    }

    private var focusedCaptureAction: some View {
        Button {
            isDescriptionFocused = false
        } label: {
            Label("Done adding details", systemImage: "checkmark")
                .frame(maxWidth: .infinity)
        }
        .primaryActionStyle()
    }

    private var captureActions: some View {
        VStack(spacing: 12) {
            Button {
                beginCameraCapture()
            } label: {
                Label("Take a photo", systemImage: "camera.fill")
                    .frame(maxWidth: .infinity)
            }
            .primaryActionStyle()
            .disabled(!captureCamera.isAvailable)
            .accessibilityHint("Opens the camera with the selected framing guide")
            .accessibilityIdentifier("capture-camera")

            systemPhotoPicker
        }
    }


    private func requestDismiss() {
        isDescriptionFocused = false
        if initialRoute != nil {
            dismiss()
        } else if model.phase == .idle, context.analysisHints != nil {
            isShowingDiscardConfirmation = true
        } else {
            dismiss()
        }
    }

    private var systemPhotoPicker: some View {
        Button {
            photoItem = nil
            isShowingPhotoPicker = true
        } label: {
            Label("Choose from library", systemImage: "photo.on.rectangle")
                .frame(maxWidth: .infinity, minHeight: 44)
        }
        .buttonStyle(.bordered)
        .tint(FondColor.State.optimal)
        .accessibilityIdentifier("capture-library")
    }

    private func captureModeButton(_ option: CaptureInputMode) -> some View {
        let isSelected = inputMode == option
        return Button {
            select(option)
        } label: {
            HStack(spacing: 6) {
                Image(systemName: option.symbol)
                    .font(.system(size: 13, weight: .semibold))
                Text(option.title)
                    .fondType(FondTypography.actionLabel(size: 14))
            }
            .padding(.horizontal, FondMetrics.Space.step12)
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .foregroundStyle(isSelected ? FondColor.canvas : FondColor.textPrimary)
            .background(isSelected ? FondColor.brass : FondColor.surface)
            .clipShape(Capsule())
            .overlay {
                Capsule()
                    .stroke(isSelected ? .clear : FondColor.borderStrong, lineWidth: 1)
                    .allowsHitTesting(false)
            }
        }
        .buttonStyle(.plain)
        .accessibilityValue(isSelected ? "Selected" : "Not selected")
        .accessibilityIdentifier(option.identifier)
    }

    private var framingGuide: some View {
        VStack(alignment: .leading, spacing: 10) {
            sectionLabel(
                inputMode == .mealPhoto ? "FRAME THE WHOLE MEAL" : "FRAME THE FULL LABEL"
            )
            HStack(alignment: .top, spacing: 14) {
                Image(
                    systemName: inputMode == .mealPhoto
                        ? "circle.dashed"
                        : "rectangle.dashed"
                )
                .font(.title2)
                .foregroundStyle(FondColor.brass)
                .frame(width: 32)
                Text(
                    inputMode == .mealPhoto
                        ? "Keep the whole plate or bowl in view. Include drinks, sauces, and sides when they belong to the meal."
                        : "Hold the camera square to the complete Nutrition Facts panel. Keep serving size and macros sharp."
                )
                .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier(
            inputMode == .mealPhoto ? "capture-meal-framing" : "capture-label-framing"
        )
    }

    private var retryTitle: String {
        if model.isConfigurationUnavailable {
            return "Private analysis isn’t available."
        }
        if model.isTextOnly {
            return model.isOffline
                ? "The description is safe offline."
                : "The description is waiting."
        }
        return model.isOffline ? "The photo is safe offline." : "The photo is waiting."
    }

    private var retryView: some View {
        FondScaffold(
            chapter: model.isConfigurationUnavailable
                ? "SAVED · ANALYSIS UNAVAILABLE"
                : (model.isOffline ? "SAVED · OFFLINE" : "SAVED · RETRY NEEDED")
        ) {
            VStack(alignment: .leading, spacing: 12) {
                Image(systemName: model.isConfigurationUnavailable
                      ? "wrench.and.screwdriver"
                      : (model.isOffline ? "wifi.slash" : "arrow.clockwise.circle"))
                    .font(.largeTitle)
                    .foregroundStyle(FondColor.brass)
                    .accessibilityHidden(true)
                Text(retryTitle)
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(model.errorMessage ?? "The local draft remains available for another attempt.")
                    .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
            }
            // Scoped to the message rather than the whole scaffold: an
            // identifier on the container overrides the ones its children
            // declare, which would swallow the action button's own.
            .accessibilityIdentifier(model.isOffline ? "analysis-offline" : "analysis-retry")
        } action: {
            if model.isConfigurationUnavailable {
                Button("Search for a food") {
                    dismiss()
                    openFoodSearch()
                }
                .primaryActionStyle()
                .accessibilityIdentifier("analysis-search-food")
            } else {
                Button("Retry now") {
                    Task { await model.retryNow() }
                }
                .primaryActionStyle()
                .accessibilityIdentifier("analysis-retry-now")
            }
        }
    }

    private func statusView(
        chapter: String,
        title: String,
        body: String,
        symbol: String
    ) -> some View {
        FondScaffold(chapter: chapter) {
            VStack(alignment: .leading, spacing: 14) {
                ProgressView()
                    .tint(FondColor.brass)
                    .accessibilityLabel("Analyzing saved meal")
                Text(title)
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(body).fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
            }
        } action: {
            Color.clear.frame(height: 1)
        }
    }

    private func beginCameraCapture() {
        switch captureCamera.beginCapture() {
        case .presentSystemCamera:
            isShowingCamera = true
        case .submit(let image):
            didSubmitDirectMedia = initialRoute != nil
            Task {
                await model.submit(
                    image: image,
                    mode: analysisMode,
                    hints: submissionHints
                )
            }
        }
    }

    private func loadPhoto(
        _ item: PhotosPickerItem,
        mode: MealCaptureMode,
        hints: String?
    ) async {
        do {
            guard let data = try await item.loadTransferable(type: Data.self) else {
                captureError = "The selected photo could not be opened."
                return
            }
            captureError = nil
            await model.submit(
                imageData: data,
                mode: mode,
                hints: hints
            )
        } catch {
            captureError = "The selected photo could not be opened."
        }
    }

    private func publishConfirmedMeal() {
        guard let meal = model.meal else { return }
        didSave(meal)
    }

    private func reloadRecipes() {
        recipes = (try? model.recipes()) ?? []
    }

    private func use(_ recipe: Recipe) {
        do {
            let meal = try model.confirm(recipe: recipe)
            didSave(meal)
            dismiss()
        } catch {
            captureError = "This recipe could not be added to today."
        }
    }

    private func sectionLabel(_ text: String) -> some View {
        Text(text)
            .font(.caption.weight(.semibold))
            .tracking(1.15)
            .foregroundStyle(FondColor.State.optimal)
    }
}
