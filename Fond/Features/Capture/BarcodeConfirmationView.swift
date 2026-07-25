import SwiftUI

struct BarcodeConfirmationView: View {
    @Bindable var model: BarcodeViewModel
    let confirm: () -> Void
    let cancel: () -> Void

    var body: some View {
        ZStack {
            FondColor.canvas.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    Text("BARCODE · REVIEW")
                        .font(.caption.weight(.semibold))
                        .tracking(1.4)
                        .foregroundStyle(FondColor.State.optimal)

                    VStack(alignment: .leading, spacing: 8) {
                        Text("Confirm the catalog match.")
                            .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                            .accessibilityAddTraits(.isHeader)
                        if let barcode = model.barcode {
                            Text("Barcode \(barcode.rawValue)")
                                .font(.callout.monospacedDigit())
                                .foregroundStyle(FondColor.textSecondary)
                        }
                    }

                    if model.candidates.count > 1 {
                        candidatePicker
                        Text("Catalogs returned different exact matches. Fond never averages them. Choose the record that matches the package in hand.")
                            .font(.footnote)
                            .foregroundStyle(FondColor.textSecondary)
                            .fixedSize(horizontal: false, vertical: true)
                            .accessibilityIdentifier("barcode-provider-conflict")
                    }

                    if let candidate = model.selectedCandidate {
                        catalogDetails(candidate)
                        servingEditor(candidate)
                        nutritionSummary
                    }

                    if let message = model.errorMessage {
                        Label(message, systemImage: "exclamationmark.triangle")
                            .font(.footnote)
                            .foregroundStyle(FondColor.State.needsCare)
                            .accessibilityLabel("Error: \(message)")
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 24)
                .padding(.top, 26)
                .padding(.bottom, 130)
            }
            .safeAreaInset(edge: .bottom) {
                VStack(spacing: 10) {
                    Button(action: confirm) {
                        Label("Save confirmed food", systemImage: "checkmark.circle.fill")
                            .frame(maxWidth: .infinity)
                    }
                    .primaryActionStyle()
                    .disabled(!model.canConfirm)
                    .accessibilityHint("Saves one meal using the reviewed catalog nutrition")
                    .accessibilityIdentifier("barcode-confirm-save")

                    Button("Cancel", action: cancel)
                        .buttonStyle(.bordered)
                        .tint(FondColor.textPrimary)
                        .accessibilityHint("Closes barcode review without saving")
                        .accessibilityIdentifier("barcode-confirm-cancel")
                }
                .padding(.horizontal, 24)
                .padding(.top, 12)
                .padding(.bottom, 10)
                .background(FondColor.canvas)
                .overlay(alignment: .top) {
                    Rectangle().fill(FondColor.border).frame(height: 1)
                }
            }
        }
    }

    private var candidatePicker: some View {
        VStack(alignment: .leading, spacing: 10) {
            sectionLabel("MATCHES")
            ForEach(Array(model.candidates.enumerated()), id: \.offset) { index, candidate in
                Button {
                    model.selectCandidate(at: index)
                } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(candidate.name).font(.body.weight(.semibold))
                            Text(candidate.provider.displayName)
                                .font(.caption)
                                .foregroundStyle(FondColor.textSecondary)
                        }
                        Spacer()
                        Image(systemName: model.selectedCandidateIndex == index
                              ? "checkmark.circle.fill"
                              : "circle")
                            .foregroundStyle(FondColor.State.optimal)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityValue(model.selectedCandidateIndex == index ? "Selected" : "Not selected")
            }
        }
    }

    private func catalogDetails(_ candidate: BarcodeCandidate) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            sectionLabel("CATALOG FOOD")
            TextField("Food name", text: $model.editedName, axis: .vertical)
                .font(.title3.weight(.semibold))
                .lineLimit(1...3)
                .padding(12)
                .background(FondColor.canvas)
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .overlay {
                    RoundedRectangle(cornerRadius: 10)
                        .stroke(FondColor.border, lineWidth: 1)
                }
                .accessibilityLabel("Food name")
                .accessibilityIdentifier("barcode-food-name")

            LabeledContent("Source", value: candidate.provider.displayName)
            LabeledContent("Catalog serving", value: candidate.servingDescription)
            LabeledContent("Nutrition basis", value: candidate.nutrientBasis.displayName)
            if let mass = candidate.servingMassGrams {
                LabeledContent(
                    "Serving mass",
                    value: "\(mass.formatted(.number.precision(.fractionLength(0...2)))) g"
                )
            }
            if let volume = candidate.servingVolumeMilliliters {
                LabeledContent(
                    "Serving volume",
                    value: "\(volume.formatted(.number.precision(.fractionLength(0...2)))) ml"
                )
            }
            LabeledContent("Attribution", value: candidate.attribution)
            LabeledContent("License", value: candidate.license)
                .accessibilityHint(candidate.licenseURL)
            .font(.callout)
        }
    }

    private func servingEditor(_ candidate: BarcodeCandidate) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            sectionLabel("AMOUNT EATEN")
            TextField(
                "Serving quantity",
                value: $model.servingQuantity,
                format: .number.precision(.fractionLength(0...3))
            )
            .keyboardType(.decimalPad)
            .font(.title2.monospacedDigit().weight(.semibold))
            .padding(12)
            .background(FondColor.canvas)
            .clipShape(RoundedRectangle(cornerRadius: 10))
            .overlay {
                RoundedRectangle(cornerRadius: 10)
                    .stroke(FondColor.border, lineWidth: 1)
            }
            .accessibilityLabel("Serving quantity")
            .accessibilityHint("Changes calories and macros proportionally")
            .accessibilityIdentifier("barcode-serving-quantity")

            if let totals = model.scaledNutrition {
                if let mass = totals.consumedMassGrams {
                    Text("\(mass.formatted(.number.precision(.fractionLength(0...2)))) g total")
                        .font(.footnote)
                        .foregroundStyle(FondColor.textSecondary)
                } else if let volume = totals.consumedVolumeMilliliters {
                    Text("\(volume.formatted(.number.precision(.fractionLength(0...2)))) ml total")
                        .font(.footnote)
                        .foregroundStyle(FondColor.textSecondary)
                } else {
                    Text("\(model.servingQuantity.formatted()) serving quantity")
                        .font(.footnote)
                        .foregroundStyle(FondColor.textSecondary)
                }
            } else {
                Text("Enter a quantity greater than zero and no more than 100.")
                    .font(.footnote)
                    .foregroundStyle(FondColor.State.needsCare)
            }
        }
    }

    private var nutritionSummary: some View {
        VStack(alignment: .leading, spacing: 12) {
            sectionLabel("SCALED NUTRITION")
            if let nutrition = model.scaledNutrition {
                nutritionRow("Calories", value: nutrition.calories, unit: "kcal")
                nutritionRow("Protein", value: nutrition.proteinGrams, unit: "g")
                nutritionRow("Carbohydrate", value: nutrition.carbohydrateGrams, unit: "g")
                nutritionRow("Fat", value: nutrition.fatGrams, unit: "g")
                if let reconciliation = barcodeReconciliation,
                   reconciliation.status == .needsReview {
                    Label(
                        reconciliation.message,
                        systemImage: "exclamationmark.triangle"
                    )
                    .font(.footnote)
                    .foregroundStyle(FondColor.brass)
                    .accessibilityIdentifier("barcode-macro-reconciliation-warning")
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("barcode-scaled-nutrition")
    }

    private func nutritionRow(_ label: String, value: Double?, unit: String) -> some View {
        HStack {
            Text(label)
            Spacer()
            if let value {
                Text("\(value.formatted(.number.precision(.fractionLength(0...1)))) \(unit)")
                    .monospacedDigit()
            } else {
                Text("Not provided").foregroundStyle(FondColor.textSecondary)
            }
        }
        .font(.body)
    }

    private var barcodeReconciliation: MacroReconciliation? {
        guard let candidate = model.selectedCandidate,
              let item = try? candidate.mealItem(
                name: candidate.name,
                quantity: model.servingQuantity
              ) else {
            return nil
        }
        return MacroSummary.calculate(items: [item]).reconciliation
    }

    private func sectionLabel(_ text: String) -> some View {
        Text(text)
            .font(.caption.weight(.semibold))
            .tracking(1.15)
            .foregroundStyle(FondColor.State.optimal)
    }
}
