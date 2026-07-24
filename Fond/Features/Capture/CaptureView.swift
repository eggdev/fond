import PhotosUI
import SwiftUI
import UIKit

enum MealOccasion: String, CaseIterable, Identifiable, Sendable {
    case breakfast = "Breakfast"
    case lunch = "Lunch"
    case dinner = "Dinner"
    case snack = "Snack"

    var id: Self { self }
}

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
    let mealStore: MealStore
    let recipeStore: RecipeStore
    let captureSource: CaptureSource
    let barcodeLookup: any BarcodeLookingUp
    let didSave: (Meal) -> Void
    let openManual: () -> Void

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
        Group {
            switch model.phase {
            case .awaitingConfirmation, .confirmed:
                if model.nutritionLabel == nil {
                    AnalysisConfirmationView(
                        model: model,
                        didConfirm: publishConfirmedMeal,
                        didSaveRecipe: { recipe in
                            recipes.removeAll { $0.id == recipe.id }
                            recipes.insert(recipe, at: 0)
                        }
                    )
                } else {
                    NutritionLabelConfirmationView(
                        model: model,
                        didConfirm: publishConfirmedMeal,
                        didSaveRecipe: { recipe in
                            recipes.removeAll { $0.id == recipe.id }
                            recipes.insert(recipe, at: 0)
                        }
                    )
                }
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
        .navigationTitle("Capture meal")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.paper, for: .navigationBar)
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
                    openManual: {
                        barcodePresentation = nil
                        dismiss()
                        openManual()
                    }
                )
            }
            .presentationBackground(AppPalette.paper)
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


    private var captureMenu: some View {
        ZStack {
            AppPalette.paper.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    if !isDescriptionFocused {
                        Text(captureChapter)
                            .font(.caption.weight(.semibold))
                            .tracking(1.4)
                            .foregroundStyle(AppPalette.moss)

                        VStack(alignment: .leading, spacing: 12) {
                            Text(captureTitle)
                                .editorialTitle()
                                .accessibilityAddTraits(.isHeader)
                            Text(captureSubtitle)
                                .editorialBody()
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
                            .foregroundStyle(AppPalette.error)
                            .accessibilityLabel("Error: \(message)")
                    }

                    VStack(alignment: .leading, spacing: 12) {
                        sectionLabel("OTHER WAYS TO LOG")
                        Button {
                            barcodePresentation = BarcodeCapturePresentation(
                                model: BarcodeViewModel(
                                    lookup: barcodeLookup,
                                    mealStore: mealStore
                                )
                            )
                        } label: {
                            Label("Scan a product barcode", systemImage: "barcode.viewfinder")
                        }
                        .buttonStyle(.bordered)
                        .tint(AppPalette.moss)
                        .accessibilityHint("Scans a package barcode or lets you enter its digits")
                        .accessibilityIdentifier("capture-scan-barcode")
                        Button("Enter manually") {
                            dismiss()
                            openManual()
                        }
                        .buttonStyle(.bordered)
                        .tint(AppPalette.ink)
                        .accessibilityIdentifier("capture-enter-manually")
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
                                                .foregroundStyle(AppPalette.secondaryInk)
                                        }
                                        Spacer()
                                        Text("\(recipe.items.reduce(0) { $0 + $1.calories }.formatted(.number.precision(.fractionLength(0)))) kcal")
                                            .font(.body.monospacedDigit().weight(.medium))
                                    }
                                    .foregroundStyle(AppPalette.ink)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .padding(.vertical, 8)
                                .accessibilityLabel("Use \(recipe.name)")
                                .accessibilityIdentifier("use-recipe-\(recipe.id.uuidString)")
                                Divider().foregroundStyle(AppPalette.rule)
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
                .padding(.horizontal, FondTheme.Spacing.page)
                .padding(.top, 12)
                .padding(.bottom, 10)
                .background(AppPalette.paper)
                .overlay(alignment: .top) {
                    Rectangle()
                        .fill(AppPalette.rule)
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
        .background(AppPalette.rule.opacity(0.45))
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
                                .foregroundStyle(isSelected ? Color.white : AppPalette.ink)
                                .background(isSelected ? AppPalette.moss : AppPalette.paper)
                                .clipShape(RoundedRectangle(cornerRadius: 9))
                                .overlay {
                                    RoundedRectangle(cornerRadius: 9)
                                        .stroke(AppPalette.rule, lineWidth: isSelected ? 0 : 1)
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
                        .foregroundStyle(AppPalette.secondaryInk)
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
                .background(AppPalette.paper)
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .overlay {
                    RoundedRectangle(cornerRadius: 10)
                        .stroke(AppPalette.rule, lineWidth: 1)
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
                .disabled(
                    captureSource == .system
                        && !UIImagePickerController.isSourceTypeAvailable(.camera)
                )
                .accessibilityHint("Opens the camera with the selected framing guide")
                .accessibilityIdentifier("capture-camera")

#if DEBUG
                if captureSource == .deterministic {
                    Button {
                        Task { await submitDeterministicImage() }
                    } label: {
                        Label("Choose from library", systemImage: "photo.on.rectangle")
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.bordered)
                    .tint(AppPalette.moss)
                    .accessibilityIdentifier("capture-library")
                } else {
                    systemPhotoPicker
                }
#else
                systemPhotoPicker
#endif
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
        .tint(AppPalette.moss)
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
            .foregroundStyle(isSelected ? Color.white : AppPalette.ink)
            .background(isSelected ? AppPalette.moss : AppPalette.paper)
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
                .foregroundStyle(AppPalette.terracotta)
                .frame(width: 32)
                Text(
                    inputMode == .mealPhoto
                        ? "Keep the whole plate or bowl in view. Include drinks, sauces, and sides when they belong to the meal."
                        : "Hold the camera square to the complete Nutrition Facts panel. Keep serving size and macros sharp."
                )
                .editorialBody()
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
        EditorialScaffold(
            chapter: model.isConfigurationUnavailable
                ? "SAVED · ANALYSIS UNAVAILABLE"
                : (model.isOffline ? "SAVED · OFFLINE" : "SAVED · RETRY NEEDED")
        ) {
            VStack(alignment: .leading, spacing: 12) {
                Image(systemName: model.isConfigurationUnavailable
                      ? "wrench.and.screwdriver"
                      : (model.isOffline ? "wifi.slash" : "arrow.clockwise.circle"))
                    .font(.largeTitle)
                    .foregroundStyle(AppPalette.terracotta)
                    .accessibilityHidden(true)
                Text(retryTitle)
                    .editorialTitle()
                    .accessibilityAddTraits(.isHeader)
                Text(model.errorMessage ?? "The local draft remains available for another attempt.")
                    .editorialBody()
            }
        } action: {
            if model.isConfigurationUnavailable {
                Button("Enter manually") {
                    dismiss()
                    openManual()
                }
                .primaryActionStyle()
                .accessibilityIdentifier("analysis-enter-manually")
            } else {
                Button("Retry now") {
                    Task { await model.retryNow() }
                }
                .primaryActionStyle()
                .accessibilityIdentifier("analysis-retry-now")
            }
        }
        .accessibilityIdentifier(model.isOffline ? "analysis-offline" : "analysis-retry")
    }

    private func statusView(
        chapter: String,
        title: String,
        body: String,
        symbol: String
    ) -> some View {
        EditorialScaffold(chapter: chapter) {
            VStack(alignment: .leading, spacing: 14) {
                ProgressView()
                    .tint(AppPalette.terracotta)
                    .accessibilityLabel("Analyzing saved meal")
                Text(title)
                    .editorialTitle()
                    .accessibilityAddTraits(.isHeader)
                Text(body).editorialBody()
            }
        } action: {
            Color.clear.frame(height: 1)
        }
    }

    private func beginCameraCapture() {
#if DEBUG
        if captureSource == .deterministic {
            Task { await submitDeterministicImage() }
            return
        }
#endif
        isShowingCamera = true
    }

#if DEBUG
    private func submitDeterministicImage() async {
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: 320, height: 240))
        let image = renderer.image { context in
            UIColor(red: 0.76, green: 0.48, blue: 0.24, alpha: 1).setFill()
            context.fill(CGRect(x: 0, y: 0, width: 320, height: 240))
        }
        await model.submit(
            image: image,
            mode: analysisMode,
            hints: submissionHints
        )
    }
#endif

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
        recipes = (try? recipeStore.fetchAll()) ?? []
    }

    private func use(_ recipe: Recipe) {
        let now = Date.now
        let meal = Meal(
            id: UUID(),
            consumedAt: now,
            localDay: LocalDay.identifier(for: now),
            mode: .manual,
            state: .confirmed,
            items: recipe.items.map { $0.mealItem() },
            calorieRange: nil,
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: now
        )
        do {
            try mealStore.saveConfirmed(meal)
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
            .foregroundStyle(AppPalette.moss)
    }
}
