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

private enum CaptureInputMode: String, CaseIterable, Identifiable {
    case mealPhoto
    case mealDescription
    case nutritionLabel

    var id: Self { self }
}

private struct BarcodeCapturePresentation: Identifiable {
    let id = UUID()
    let model: BarcodeViewModel
}

struct CaptureView: View {
    @Bindable var model: AnalysisViewModel
    let captureCamera: any CaptureCameraProviding
    let didSave: (Meal) -> Void
    let openFoodSearch: () -> Void
    let foodSearch: any FoodSearching

    @Environment(\.dismiss) private var dismiss
    @State private var inputMode: CaptureInputMode = .mealPhoto
    @State private var context = MealCaptureContext()
    @State private var photoItem: PhotosPickerItem?
    @State private var isShowingCamera = false
    @State private var barcodePresentation: BarcodeCapturePresentation?
    @State private var recipes: [Recipe] = []
    @State private var captureError: String?
    @State private var isShowingDiscardConfirmation = false
    @FocusState private var isDescriptionFocused: Bool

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
        .sheet(isPresented: $isShowingCamera) {
            CameraPicker(
                onImage: { image in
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
        .fullScreenCover(item: $barcodePresentation) { presentation in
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
        .task { reloadRecipes() }
        .onChange(of: photoItem) { _, newItem in
            guard let newItem else { return }
            let mode = analysisMode
            let hints = submissionHints
            Task { await loadPhoto(newItem, mode: mode, hints: hints) }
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
                VStack(alignment: .leading, spacing: 28) {
                    if !isDescriptionFocused {
                        Text(captureChapter)
                            .font(.caption.weight(.semibold))
                            .tracking(1.4)
                            .foregroundStyle(FondColor.State.optimal)

                        VStack(alignment: .leading, spacing: 12) {
                            Text(captureTitle)
                                .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                                .accessibilityAddTraits(.isHeader)
                            Text(captureSubtitle)
                                .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                        }
                    }

                    captureModeSelector

                    switch inputMode {
                    case .mealPhoto:
                        mealContextEditor(isRequired: false)
                        framingGuide
                    case .mealDescription:
                        mealContextEditor(isRequired: true)
                    case .nutritionLabel:
                        framingGuide
                    }

                    if let message = captureError ?? model.errorMessage {
                        Text(message)
                            .font(.footnote)
                            .foregroundStyle(FondColor.State.needsCare)
                            .accessibilityLabel("Error: \(message)")
                    }

                    VStack(alignment: .leading, spacing: 12) {
                        sectionLabel("OTHER WAYS TO LOG")
                        Button {
                            barcodePresentation = BarcodeCapturePresentation(
                                model: model.makeBarcodeViewModel()
                            )
                        } label: {
                            Label("Scan a product barcode", systemImage: "barcode.viewfinder")
                        }
                        .buttonStyle(.bordered)
                        .tint(FondColor.State.optimal)
                        .accessibilityHint("Scans a package barcode or lets you enter its digits")
                        .accessibilityIdentifier("capture-scan-barcode")
                        Button("Search for a food") {
                            dismiss()
                            openFoodSearch()
                        }
                        .buttonStyle(.bordered)
                        .tint(FondColor.textPrimary)
                        .accessibilityIdentifier("capture-search-food")
                    }

                    if inputMode != .nutritionLabel, !recipes.isEmpty {
                        VStack(alignment: .leading, spacing: 12) {
                            sectionLabel("YOUR RECIPES")
                            ForEach(recipes) { recipe in
                                Button {
                                    use(recipe)
                                } label: {
                                    HStack(alignment: .firstTextBaseline) {
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(recipe.name)
                                                .font(.body.weight(.semibold))
                                            Text("\(recipe.items.count) item\(recipe.items.count == 1 ? "" : "s")")
                                                .font(.caption)
                                                .foregroundStyle(FondColor.textSecondary)
                                        }
                                        Spacer()
                                        Text("\(recipe.items.reduce(0) { $0 + $1.calories }.formatted(.number.precision(.fractionLength(0)))) kcal")
                                            .font(.body.monospacedDigit().weight(.medium))
                                    }
                                    .foregroundStyle(FondColor.textPrimary)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .padding(.vertical, 8)
                                .accessibilityLabel("Use \(recipe.name)")
                                .accessibilityIdentifier("use-recipe-\(recipe.id.uuidString)")
                                Divider().foregroundStyle(FondColor.border)
                            }
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 24)
                .padding(.top, 26)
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
                .padding(.top, 12)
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
    }

    private var captureChapter: String {
        switch inputMode {
        case .mealPhoto:
            "CAPTURE · MEAL PHOTO"
        case .mealDescription:
            "CAPTURE · DESCRIBE A MEAL"
        case .nutritionLabel:
            "CAPTURE · NUTRITION LABEL"
        }
    }

    private var captureTitle: String {
        switch inputMode {
        case .mealPhoto:
            "Show the whole meal."
        case .mealDescription:
            "Tell Fond what you had."
        case .nutritionLabel:
            "Read the full label."
        }
    }

    private var captureSubtitle: String {
        switch inputMode {
        case .mealPhoto:
            "Add details the photo cannot show, then take a new photo or choose one from your library."
        case .mealDescription:
            "Describe the foods, drinks, portions, and preparation you remember. Fond will estimate the meal for you."
        case .nutritionLabel:
            "Take a new photo or choose one you already have. Fond saves a private local copy before analysis begins."
        }
    }

    private var analysisMode: MealCaptureMode {
        inputMode == .nutritionLabel ? .nutritionLabel : .meal
    }
    private var submissionHints: String? {
        context.analysisHints(for: analysisMode)
    }

    private var captureModeSelector: some View {
        HStack(spacing: 4) {
            captureModeButton(.mealPhoto, title: "Photo", symbol: "camera")
            captureModeButton(.mealDescription, title: "Describe", symbol: "text.alignleft")
            captureModeButton(.nutritionLabel, title: "Label", symbol: "doc.text.viewfinder")
        }
        .padding(4)
        .background(FondColor.border.opacity(0.45))
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }

    private func mealContextEditor(isRequired: Bool) -> some View {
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
                    sectionLabel(
                        isRequired
                            ? "WHAT DID YOU HAVE?"
                            : "DETAILS THE PHOTO CAN’T SHOW"
                    )
                    Spacer()
                    Text(isRequired ? "Required" : "Optional")
                        .font(.caption)
                        .foregroundStyle(FondColor.textSecondary)
                }
                TextField(
                    isRequired
                        ? "e.g. turkey sandwich, apple, and sparkling water"
                        : "e.g. dressing on the side, half the rice",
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
                .accessibilityLabel(
                    isRequired
                        ? "What did you have? Required"
                        : "Details the photo can’t show. Optional"
                )
                .accessibilityHint(
                    isRequired
                        ? "Describe foods, drinks, portions, and preparation."
                        : "Add preparation, portions, sauces, or sides that are not clear in the photo."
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

    @ViewBuilder
    private var focusedCaptureAction: some View {
        if inputMode == .mealDescription {
            Button(action: submitDescription) {
                Label("Analyze description", systemImage: "sparkles")
                    .frame(maxWidth: .infinity)
            }
            .primaryActionStyle()
            .disabled(isDescriptionEmpty)
            .accessibilityIdentifier("capture-analyze-description")
        } else {
            Button {
                isDescriptionFocused = false
            } label: {
                Label("Done adding details", systemImage: "checkmark")
                    .frame(maxWidth: .infinity)
            }
            .primaryActionStyle()
        }
    }

    @ViewBuilder
    private var captureActions: some View {
        if inputMode == .mealDescription {
            Button(action: submitDescription) {
                Label("Analyze description", systemImage: "sparkles")
                    .frame(maxWidth: .infinity)
            }
            .primaryActionStyle()
            .disabled(isDescriptionEmpty)
            .accessibilityHint("Saves this description and estimates the meal")
            .accessibilityIdentifier("capture-analyze-description")
        } else {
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
    }

    private var isDescriptionEmpty: Bool {
        context.details.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private func submitDescription() {
        guard let hints = context.analysisHints else { return }
        isDescriptionFocused = false
        Task { await model.submitText(hints: hints) }
    }

    private func requestDismiss() {
        isDescriptionFocused = false
        if model.phase == .idle, context.analysisHints != nil {
            isShowingDiscardConfirmation = true
        } else {
            dismiss()
        }
    }

    private var systemPhotoPicker: some View {
        PhotosPicker(selection: $photoItem, matching: .images) {
            Label("Choose from library", systemImage: "photo.on.rectangle")
                .frame(maxWidth: .infinity, minHeight: 44)
        }
        .buttonStyle(.bordered)
        .tint(FondColor.State.optimal)
        .accessibilityIdentifier("capture-library")
    }

    private func captureModeButton(
        _ option: CaptureInputMode,
        title: String,
        symbol: String
    ) -> some View {
        let isSelected = inputMode == option
        return Button {
            captureError = nil
            isDescriptionFocused = false
            inputMode = option
        } label: {
            VStack(spacing: 5) {
                Image(systemName: isSelected ? "checkmark.circle.fill" : symbol)
                    .font(.body.weight(.semibold))
                Text(title)
                    .font(.caption.weight(.semibold))
            }
            .frame(maxWidth: .infinity, minHeight: 48)
            .foregroundStyle(isSelected ? Color.white : FondColor.textPrimary)
            .background(isSelected ? FondColor.State.optimal : FondColor.canvas)
            .clipShape(RoundedRectangle(cornerRadius: 9))
        }
        .buttonStyle(.plain)
        .accessibilityValue(isSelected ? "Selected" : "Not selected")
        .accessibilityIdentifier(captureModeIdentifier(option))
    }

    private func captureModeIdentifier(_ option: CaptureInputMode) -> String {
        switch option {
        case .mealPhoto:
            "capture-mode-meal"
        case .mealDescription:
            "capture-mode-description"
        case .nutritionLabel:
            "capture-mode-label"
        }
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
