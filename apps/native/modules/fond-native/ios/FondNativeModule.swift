import ExpoModulesCore
import UIKit

public final class FondNativeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FondNative")

    Function("insets") { () -> [String: Double] in
      let read: () -> [String: Double] = {
        let insets = Self.keyWindow()?.safeAreaInsets ?? .zero
        return [
          "top": Double(insets.top),
          "bottom": Double(insets.bottom),
          "left": Double(insets.left),
          "right": Double(insets.right)
        ]
      }
      return Thread.isMainThread ? read() : DispatchQueue.main.sync(execute: read)
    }

    Function("windowSize") { () -> [String: Double] in
      let read: () -> [String: Double] = {
        let bounds = Self.keyWindow()?.bounds ?? UIScreen.main.bounds
        return [
          "width": Double(bounds.width),
          "height": Double(bounds.height)
        ]
      }
      return Thread.isMainThread ? read() : DispatchQueue.main.sync(execute: read)
    }

    Function("haptic") { (kind: String) in
      DispatchQueue.main.async {
        switch kind {
        case "light":
          let generator = UIImpactFeedbackGenerator(style: .light)
          generator.prepare()
          generator.impactOccurred()
        case "medium":
          let generator = UIImpactFeedbackGenerator(style: .medium)
          generator.prepare()
          generator.impactOccurred()
        case "heavy":
          let generator = UIImpactFeedbackGenerator(style: .heavy)
          generator.prepare()
          generator.impactOccurred()
        case "selection":
          let generator = UISelectionFeedbackGenerator()
          generator.prepare()
          generator.selectionChanged()
        case "success":
          let generator = UINotificationFeedbackGenerator()
          generator.prepare()
          generator.notificationOccurred(.success)
        case "warning":
          let generator = UINotificationFeedbackGenerator()
          generator.prepare()
          generator.notificationOccurred(.warning)
        case "error":
          let generator = UINotificationFeedbackGenerator()
          generator.prepare()
          generator.notificationOccurred(.error)
        default:
          let generator = UIImpactFeedbackGenerator(style: .light)
          generator.prepare()
          generator.impactOccurred()
        }
      }
    }

    AsyncFunction("resizePhotoBase64") { (uri: String, maxDimension: Double, quality: Double) -> [String: Any]? in
      let fileURL: URL
      if let parsed = URL(string: uri), parsed.isFileURL {
        fileURL = parsed
      } else {
        fileURL = URL(fileURLWithPath: uri)
      }
      guard let image = UIImage(contentsOfFile: fileURL.path) else {
        return nil
      }

      let limit = CGFloat(max(64, maxDimension))
      let jpegQuality = CGFloat(min(1.0, max(0.1, quality)))
      let pixelWidth = image.size.width * image.scale
      let pixelHeight = image.size.height * image.scale
      let longest = max(pixelWidth, pixelHeight)
      guard longest > 0 else {
        return nil
      }

      let targetSize: CGSize
      if longest > limit {
        let scale = limit / longest
        targetSize = CGSize(
          width: max(1, (pixelWidth * scale).rounded()),
          height: max(1, (pixelHeight * scale).rounded())
        )
      } else {
        targetSize = CGSize(
          width: max(1, pixelWidth.rounded()),
          height: max(1, pixelHeight.rounded())
        )
      }

      let format = UIGraphicsImageRendererFormat()
      format.scale = 1.0
      format.opaque = true
      let renderer = UIGraphicsImageRenderer(size: targetSize, format: format)
      let rendered = renderer.image { _ in
        image.draw(in: CGRect(origin: .zero, size: targetSize))
      }
      guard let data = rendered.jpegData(compressionQuality: jpegQuality) else {
        return nil
      }

      return [
        "base64": data.base64EncodedString(),
        "mimeType": "image/jpeg",
        "width": Int(targetSize.width),
        "height": Int(targetSize.height)
      ]
    }

    View(TabBarView.self) {
      Events("onSelectTab", "onAction")

      Prop("items") { (view: TabBarView, items: [TabItem]) in
        view.items = items
      }

      Prop("selected") { (view: TabBarView, selected: String?) in
        view.selected = selected
      }

      Prop("action") { (view: TabBarView, action: TabBarAction?) in
        view.action = action
      }

      Prop("showLabels") { (view: TabBarView, showLabels: Bool?) in
        view.showLabels = showLabels ?? true
      }

      OnViewDidUpdateProps { (view: TabBarView) in
        view.apply()
      }
    }
  }

  private static func keyWindow() -> UIWindow? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    for scene in scenes where scene.activationState == .foregroundActive {
      if let key = scene.windows.first(where: \.isKeyWindow) {
        return key
      }
    }
    return scenes.flatMap(\.windows).first(where: \.isKeyWindow) ?? scenes.flatMap(\.windows).first
  }
}
