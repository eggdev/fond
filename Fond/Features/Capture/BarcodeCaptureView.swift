import SwiftUI

struct BarcodeCaptureView: View {
    @Bindable var model: BarcodeViewModel
    let didSave: (Meal) -> Void
    let openFoodSearch: () -> Void

    @Environment(\.dismiss) private var dismiss
    @FocusState private var isBarcodeFieldFocused: Bool
    @State private var scannerFailed = false

    var body: some View {
        Group {
            switch model.phase {
            case .entry:
                entryView
            case .lookingUp:
                lookupStatus
            case .confirmation:
                BarcodeConfirmationView(
                    model: model,
                    confirm: confirm,
                    cancel: { dismiss() }
                )
            case .saved:
                lookupStatus
            }
        }
        .navigationTitle("Scan barcode")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(FondColor.canvas, for: .navigationBar)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") { dismiss() }
                    .accessibilityHint("Closes barcode capture without saving")
            }
        }
        .task {
            if !BarcodeScannerView.isSupportedAndAvailable {
                scannerFailed = true
                model.reportCameraUnavailable()
            }
        }
    }

    private var entryView: some View {
        ZStack {
            FondColor.canvas.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    Text("CAPTURE · PRODUCT BARCODE")
                        .font(.caption.weight(.semibold))
                        .tracking(1.4)
                        .foregroundStyle(FondColor.State.optimal)

                    VStack(alignment: .leading, spacing: 8) {
                        Text("Scan the package.")
                            .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                            .accessibilityAddTraits(.isHeader)
                        Text("Fond looks up nutrition through its private catalog gateway. You will review the exact match before anything is saved.")
                            .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                    }

                    if !scannerFailed && BarcodeScannerView.isSupportedAndAvailable {
                        BarcodeScannerView(
                            onDetected: { barcode in
                                Task { await model.lookup(scannedBarcode: barcode) }
                            },
                            onUnavailable: {
                                scannerFailed = true
                                model.reportCameraUnavailable()
                            }
                        )
                        .frame(height: 300)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                        .overlay {
                            RoundedRectangle(cornerRadius: 16)
                                .stroke(FondColor.border, lineWidth: 1)
                                .allowsHitTesting(false)
                        }
                        .accessibilityLabel("Live camera barcode scanner")
                        .accessibilityHint("Hold an EAN, UPC, or GTIN package barcode in view")
                        .accessibilityIdentifier("barcode-camera-scanner")
                    } else {
                        Label("Camera scanner unavailable", systemImage: "camera.fill.badge.xmark")
                            .font(.body.weight(.semibold))
                            .foregroundStyle(FondColor.textSecondary)
                            .padding(.vertical, 18)
                            .frame(maxWidth: .infinity)
                            .background(FondColor.border.opacity(0.3))
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                            .accessibilityIdentifier("barcode-camera-unavailable")
                    }

                    manualEntry

                    if let message = model.errorMessage {
                        VStack(alignment: .leading, spacing: 12) {
                            Label(message, systemImage: errorSymbol)
                                .font(.footnote)
                                .foregroundStyle(FondColor.State.needsCare)
                                .accessibilityLabel("Error: \(message)")
                                .accessibilityIdentifier("barcode-error")

                            if model.canRetry {
                                Button("Try lookup again") {
                                    Task { await model.retry() }
                                }
                                .buttonStyle(.bordered)
                                .tint(FondColor.State.optimal)
                                .accessibilityIdentifier("barcode-retry")
                            }

                            if model.error == .notFound || model.error == .serviceUnavailable {
                                Button("Search for a food", action: openFoodSearch)
                                    .buttonStyle(.bordered)
                                    .tint(FondColor.textPrimary)
                                    .accessibilityIdentifier("barcode-search-food")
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
        }
    }

    private var manualEntry: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("ENTER THE DIGITS")
                .font(.caption.weight(.semibold))
                .tracking(1.15)
                .foregroundStyle(FondColor.State.optimal)
            TextField("8, 12, 13, or 14 digits", text: $model.manualBarcode)
                .keyboardType(.numberPad)
                .textContentType(.none)
                .font(.title3.monospacedDigit())
                .focused($isBarcodeFieldFocused)
                .padding(12)
                .background(FondColor.canvas)
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .overlay {
                    RoundedRectangle(cornerRadius: 10)
                        .stroke(FondColor.border, lineWidth: 1)
                }
                .accessibilityLabel("Barcode digits")
                .accessibilityHint("Enter the complete barcode including its check digit")
                .accessibilityIdentifier("barcode-manual-input")
                .onChange(of: model.manualBarcode) { _, value in
                    let filtered = value.filter(\.isNumber)
                    model.manualBarcode = String(filtered.prefix(14))
                    model.clearError()
                }
                .onSubmit { submitManual() }

            Button(action: submitManual) {
                Label("Look up barcode", systemImage: "barcode.viewfinder")
                    .frame(maxWidth: .infinity)
            }
            .primaryActionStyle()
            .disabled(model.manualBarcode.isEmpty)
            .accessibilityIdentifier("barcode-manual-lookup")
        }
    }

    private var lookupStatus: some View {
        ZStack {
            FondColor.canvas.ignoresSafeArea()
            VStack(spacing: 18) {
                ProgressView()
                    .tint(FondColor.brass)
                    .accessibilityLabel("Looking up barcode")
                Text(model.phase == .saved ? "Saving catalog food." : "Looking up the barcode.")
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .multilineTextAlignment(.center)
                Text("No meal is saved until you review and confirm the result.")
                    .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                    .multilineTextAlignment(.center)
            }
            .padding(24)
        }
    }

    private var errorSymbol: String {
        switch model.error {
        case .network:
            "wifi.slash"
        case .authentication:
            "lock.trianglebadge.exclamationmark"
        case .cameraUnavailable:
            "camera.fill.badge.xmark"
        default:
            "exclamationmark.triangle"
        }
    }

    private func submitManual() {
        isBarcodeFieldFocused = false
        Task { await model.lookupManualBarcode() }
    }

    private func confirm() {
        do {
            let meal = try model.confirm()
            didSave(meal)
            dismiss()
        } catch {
            // The model exposes a specific accessible recovery message in-place.
        }
    }
}
