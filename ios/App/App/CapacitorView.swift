import SwiftUI
import Capacitor

/// The web view, as a SwiftUI view. It hosts AppBridgeViewController rather
/// than a plain CAPBridgeViewController, because that subclass registers the
/// app's own NativeQuranAudio plugin.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        AppBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
