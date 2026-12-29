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

    Function("setAppearance") { (mode: String) in
      DispatchQueue.main.async {
        let style: UIUserInterfaceStyle
        switch mode {
        case "light":
          style = .light
        case "dark":
          style = .dark
        default:
          style = .unspecified
        }
        for scene in UIApplication.shared.connectedScenes {
          if let windowScene = scene as? UIWindowScene {
            for window in windowScene.windows {
              window.overrideUserInterfaceStyle = style
            }
          }
        }
      }
    }

    AsyncFunction("shareText") { (text: String) -> Bool in
      await MainActor.run {
        guard let root = Self.topViewController() else {
          return false
        }
        let activity = UIActivityViewController(activityItems: [text], applicationActivities: nil)
        if let popover = activity.popoverPresentationController {
          popover.sourceView = root.view
          popover.sourceRect = CGRect(
            x: root.view.bounds.midX,
            y: root.view.bounds.midY,
            width: 1,
            height: 1
          )
        }
        root.present(activity, animated: true)
        return true
      }
    }

    Function("getStorageItem") { (key: String) -> String? in
      UserDefaults.standard.string(forKey: "dev.eggdev.fond.storage.\(key)")
    }

    Function("setStorageItem") { (key: String, value: String) in
      UserDefaults.standard.set(value, forKey: "dev.eggdev.fond.storage.\(key)")
    }

    Function("healthStatus") { () -> [String: Any] in
      if #available(iOS 16.4, *) {
        return HealthKitBridge.status()
      }
      return ["available": false, "status": "unavailable", "authorized": false]
    }

    AsyncFunction("healthStatusAsync") { () -> [String: Any] in
      if #available(iOS 16.4, *) {
        return await HealthKitBridge.statusAsync()
      }
      return ["available": false, "status": "unavailable", "authorized": false]
    }

    AsyncFunction("requestHealthAccess") { () -> [String: Any] in
      if #available(iOS 16.4, *) {
        return await HealthKitBridge.requestAccess()
      }
      return ["available": false, "status": "unavailable", "authorized": false]
    }

    AsyncFunction("openHealthSettings") { () -> Bool in
      await MainActor.run {
        guard let url = URL(string: UIApplication.openSettingsURLString) else {
          return false
        }
        if UIApplication.shared.canOpenURL(url) {
          UIApplication.shared.open(url)
          return true
        }
        return false
      }
    }

    AsyncFunction("readHealthWindow") { (days: Int) -> [[String: Any]] in
      if #available(iOS 16.4, *) {
        return await HealthKitBridge.readWindow(days: days)
      }
      return []
    }

    AsyncFunction("writeHealthWeight") { (weightLb: Double, dateIso: String?) -> Bool in
      if #available(iOS 16.4, *) {
        return await HealthKitBridge.writeWeight(weightLb: weightLb, dateIso: dateIso)
      }
      return false
    }

    AsyncFunction("writeHealthWorkout") { (payload: [String: Any]) -> Bool in
      if #available(iOS 16.4, *) {
        return await HealthKitBridge.writeWorkout(payload)
      }
      return false
    }

    Function("speakCoachCue") { (text: String, interrupt: Bool) -> Bool in
      CoachAudioBridge.shared.speak(text, interrupt: interrupt)
    }

    Function("playCoachBeep") { (kind: String) -> Bool in
      CoachAudioBridge.shared.playBeep(kind)
    }

    Function("stopCoachAudio") { () -> Bool in
      CoachAudioBridge.shared.stop()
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

  private static func topViewController() -> UIViewController? {
    var controller = keyWindow()?.rootViewController
    while let presented = controller?.presentedViewController {
      controller = presented
    }
    return controller
  }
}
