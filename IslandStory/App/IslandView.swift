import SwiftUI
import WebKit

/// The game, edge to edge. It has its own opening, interface and settings: the app adds the hands' touch and the share sheet.
struct IslandView: View {
    @StateObject private var island = Island()
    @Environment(\.scenePhase) private var phase

    var body: some View {
        ZStack {
            Color("Night")
            IslandHost(webView: island.webView)
            if island.failed {
                VStack(spacing: 18) {
                    Text("The island did not load").font(.title2.weight(.bold))
                    Button("Try again") { island.start() }
                        .buttonStyle(.borderedProminent)
                        .tint(Color(red: 0.79, green: 0.33, blue: 0.18))
                }
                .foregroundStyle(.white)
            }
        }
        .onAppear { island.start() }
        .onChange(of: phase) { _, now in if now == .background { island.rest() } }
    }
}

/// The page, and what it may ask of the phone it is on: a tap in the palm, and the sheet that saves or sends a picture.
@MainActor
final class Island: NSObject, ObservableObject {
    @Published private(set) var failed = false
    let webView: WKWebView
    private let files: IslandFiles
    private let light = UIImpactFeedbackGenerator(style: .light), firm = UIImpactFeedbackGenerator(style: .heavy), word = UINotificationFeedbackGenerator()

    init(files: IslandFiles = .shared) {
        self.files = files
        let set = WKWebViewConfiguration()
        set.setURLSchemeHandler(IslandSchemeHandler(files: files), forURLScheme: IslandFiles.scheme)
        set.allowsInlineMediaPlayback = true
        set.mediaTypesRequiringUserActionForPlayback = []
        webView = WKWebView(frame: UIScreen.main.bounds, configuration: set)
        webView.isOpaque = false
        webView.backgroundColor = UIColor(named: "Night")
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsLinkPreview = false
        webView.accessibilityIdentifier = "island"
        #if DEBUG
        webView.isInspectable = true
        #endif
        super.init()
        webView.navigationDelegate = self
        set.userContentController.add(Ear(self), name: "app")
    }

    func start() {
        guard let page = files.page(query: ProcessInfo.processInfo.environment["ISLAND_QUERY"] ?? "") else { failed = true; return }
        failed = false
        webView.load(URLRequest(url: page))
    }

    /// The app is put aside: the page writes down where one is, should it never come back.
    func rest() { webView.evaluateJavaScript("dispatchEvent(new Event('pagehide'))") }

    fileprivate func heard(_ body: Any) {
        guard let ask = body as? [String: Any] else { return }
        if let feel = ask["feel"] as? String { touch(feel, CGFloat((ask["hard"] as? Double) ?? 1)) }
        if let picture = ask["picture"] as? String { share(picture) }
    }

    private func touch(_ kind: String, _ hard: CGFloat) {
        switch kind {
        case "good", "pay": word.notificationOccurred(.success)
        case "refuse": word.notificationOccurred(.warning)
        case "knock", "fall": firm.impactOccurred(intensity: max(0.3, min(1, hard)))
        default: light.impactOccurred(intensity: max(0.3, min(1, hard)))
        }
    }

    /// A picture taken in the game, as a data address: whoever plays chooses where it goes.
    private func share(_ address: String) {
        guard let comma = address.firstIndex(of: ","), address.hasPrefix("data:image/"),
              let data = Data(base64Encoded: String(address[address.index(after: comma)...])), let image = UIImage(data: data) else { return }
        let sheet = UIActivityViewController(activityItems: [image], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = webView
        sheet.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.maxY - 60, width: 1, height: 1)
        webView.window?.rootViewController?.present(sheet, animated: true)
    }
}

extension Island: WKNavigationDelegate {
    /// Nothing but the game opens here.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        action.request.url?.scheme == IslandFiles.scheme || action.request.url?.scheme == "about" ? .allow : .cancel
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) { failed = true }

    /// A page that lost its process shows nothing: it starts again, from its save.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { start() }
}

/// What the page says to the app. Held weakly: the page would otherwise keep the whole of it alive.
private final class Ear: NSObject, WKScriptMessageHandler {
    private weak var island: Island?
    init(_ island: Island) { self.island = island }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) { island?.heard(message.body) }
}

private struct IslandHost: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
