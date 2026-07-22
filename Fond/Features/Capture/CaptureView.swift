import PhotosUI
import SwiftUI
import UIKit

struct CaptureView: View {
    @Bindable var model: AnalysisViewModel
    let mealStore: MealStore
    let recipeStore: RecipeStore
    let localDay: String
    let captureSource: CaptureSource
    let didSave: (Meal) -> Void
    let openManual: () -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var mode: MealCaptureMode = .meal
    @State private var photoItem: PhotosPickerItem?
    @State private var isShowingCamera = false
    @State private var recipes: [Recipe] = []
    @State private var captureError: String?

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
                    title: "Reading the photo.",
                    body: "The local copy is already safe. Keep Fond open or return later; the draft survives either way.",
                    symbol: "viewfinder"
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
                Button("Done") { dismiss() }
            }
        }
        .sheet(isPresented: $isShowingCamera) {
            CameraPicker(
                onImage: { image in
                    isShowingCamera = false
                    Task { await model.submit(image: image, mode: mode, hints: nil) }
                },
                onCancel: { isShowingCamera = false }
            )
            .ignoresSafeArea()
        }
        .task { reloadRecipes() }
        .onChange(of: photoItem) { _, newItem in
            guard let newItem else { return }
            Task { await loadPhoto(newItem) }
        }
    }


    private var captureMenu: some View {
        ZStack {
            AppPalette.paper.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    Text("CAPTURE · CAMERA OR LIBRARY")
                        .font(.caption.weight(.semibold))
                        .tracking(1.4)
                        .foregroundStyle(AppPalette.moss)
            VStack(alignment: .leading, spacing: 12) {
                Text("Start with the evidence.")
                    .editorialTitle()
                    .accessibilityAddTraits(.isHeader)
                Text("Take a new photo or choose one you already have. Fond saves a private local copy before analysis begins.")
                    .editorialBody()
            }

            HStack(spacing: 4) {
                captureModeButton(.meal, title: "Meal", symbol: "fork.knife")
                captureModeButton(
                    .nutritionLabel,
                    title: "Nutrition label",
                    symbol: "doc.text.viewfinder"
                )
            }
            .padding(4)
            .background(AppPalette.rule.opacity(0.45))
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .accessibilityIdentifier("capture-mode")

            framingGuide


            if let message = captureError ?? model.errorMessage {
                Text(message)
                    .font(.footnote)
                    .foregroundStyle(AppPalette.error)
                    .accessibilityLabel("Error: \(message)")
            }

            VStack(alignment: .leading, spacing: 12) {
                sectionLabel("OTHER WAYS TO LOG")
                Button("Enter manually") {
                    dismiss()
                    openManual()
                }
                .buttonStyle(.bordered)
                .tint(AppPalette.ink)
                .accessibilityIdentifier("capture-enter-manually")
            }

            if !recipes.isEmpty {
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
                captureActions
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

    private var captureActions: some View {
        VStack(spacing: 12) {
            Button {
                beginCameraCapture()
            } label: {
                Label("Take a photo", systemImage: "camera.fill")
                    .frame(maxWidth: .infinity)
            }
            .primaryActionStyle()
            .disabled(captureSource == .system && !UIImagePickerController.isSourceTypeAvailable(.camera))
            .accessibilityHint("Opens the camera with the selected framing guide")
            .accessibilityIdentifier("capture-camera")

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
                PhotosPicker(selection: $photoItem, matching: .images) {
                    Label("Choose from library", systemImage: "photo.on.rectangle")
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.bordered)
                .tint(AppPalette.moss)
                .accessibilityIdentifier("capture-library")
            }
        }
    }

    private func captureModeButton(
        _ option: MealCaptureMode,
        title: String,
        symbol: String
    ) -> some View {
        let isSelected = mode == option
        return Button {
            mode = option
        } label: {
            Label(title, systemImage: isSelected ? "checkmark.circle.fill" : symbol)
                .font(.callout.weight(.semibold))
                .frame(maxWidth: .infinity, minHeight: 44)
                .foregroundStyle(isSelected ? Color.white : AppPalette.ink)
                .background(isSelected ? AppPalette.moss : AppPalette.paper)
                .clipShape(RoundedRectangle(cornerRadius: 9))
        }
        .buttonStyle(.plain)
        .accessibilityValue(isSelected ? "Selected" : "Not selected")
        .accessibilityIdentifier(
            option == .meal ? "capture-mode-meal" : "capture-mode-label"
        )
    }

    private var framingGuide: some View {
        VStack(alignment: .leading, spacing: 10) {
            sectionLabel(mode == .meal ? "FRAME THE WHOLE MEAL" : "FRAME THE FULL LABEL")
            HStack(alignment: .top, spacing: 14) {
                Image(systemName: mode == .meal ? "circle.dashed" : "rectangle.dashed")
                    .font(.title2)
                    .foregroundStyle(AppPalette.terracotta)
                    .frame(width: 32)
                Text(mode == .meal
                     ? "Keep the whole plate or bowl in view. Include drinks, sauces, and sides when they belong to the meal."
                     : "Hold the camera square to the complete Nutrition Facts panel. Keep serving size and macros sharp.")
                    .editorialBody()
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier(mode == .meal ? "capture-meal-framing" : "capture-label-framing")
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
                Text(model.isConfigurationUnavailable
                     ? "Photo analysis isn’t available."
                     : (model.isOffline ? "The photo is safe offline." : "The photo is waiting."))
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
                    .accessibilityLabel("Analyzing saved photo")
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
        if captureSource == .deterministic {
            Task { await submitDeterministicImage() }
        } else {
            isShowingCamera = true
        }
    }

    private func submitDeterministicImage() async {
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: 320, height: 240))
        let image = renderer.image { context in
            UIColor(red: 0.76, green: 0.48, blue: 0.24, alpha: 1).setFill()
            context.fill(CGRect(x: 0, y: 0, width: 320, height: 240))
        }
        await model.submit(image: image, mode: mode, hints: nil)
    }

    private func loadPhoto(_ item: PhotosPickerItem) async {
        do {
            guard let data = try await item.loadTransferable(type: Data.self) else {
                captureError = "The selected photo could not be opened."
                return
            }
            captureError = nil
            await model.submit(imageData: data, mode: mode, hints: nil)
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
            localDay: localDay,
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
