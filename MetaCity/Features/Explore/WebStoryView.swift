import SwiftUI
import WebKit

/// The Island Story, full screen: the game's own page (`web/island/`) in a web view of its own. The
/// district engine keeps its page for the districts and is left alone; it gets no frames while this
/// covers it. The story has its own HUD and quit button, so the app adds nothing over it.
struct WebStoryView: View {
    let onClose: () -> Void

    @StateObject private var session = WebStorySession()

    var body: some View {
        ZStack {
            Color.metacityBackground.ignoresSafeArea()
            WebStoryHost(webView: session.webView)
                .ignoresSafeArea()
            if session.failed {
                VStack(spacing: Spacing.lg) {
                    EmptyStateView(systemImage: "figure.walk", title: "The story did not load",
                                   message: "Try again, or go back to the district.",
                                   actionTitle: "Try again") { session.start() }
                    Button("Back to the district", action: onClose)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(Color.metacityTextSecondary)
                        .accessibilityIdentifier("story-close")
                }
                .background(Color.metacityBackground)
            }
        }
        .onAppear {
            session.onQuit = onClose
            session.start()
        }
    }
}

/// Loads the story page and notices when the page quits.
@MainActor
final class WebStorySession: NSObject, ObservableObject {
    @Published private(set) var failed = false
    /// Called when the page asks to leave the story.
    var onQuit: () -> Void = {}

    let webView: WKWebView
    private let city: WebCity

    init(city: WebCity = .shared) {
        self.city = city
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(WebCitySchemeHandler(city: city), forURLScheme: WebCity.scheme)
        let view = WKWebView(frame: UIScreen.main.bounds, configuration: configuration)
        view.isOpaque = false
        view.backgroundColor = UIColor(Color.metacityBackground)
        view.scrollView.isScrollEnabled = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.accessibilityIdentifier = "web-story"
        #if DEBUG
        view.isInspectable = true
        #endif
        webView = view
        super.init()
        view.navigationDelegate = self
        view.uiDelegate = self
    }

    func start() {
        guard let url = city.storyURL else {
            failed = true
            return
        }
        failed = false
        webView.load(URLRequest(url: url))
    }
}

extension WebStorySession: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        guard url.scheme == WebCity.scheme else {
            openOutside(url)
            return .cancel
        }
        // Quitting goes back to the viewer, in the folder above the game's: that ends the story here instead.
        if action.targetFrame?.isMainFrame != false, !WebCity.isStory(url) {
            onQuit()
            return .cancel
        }
        return .allow
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        failed = true
    }

    /// A page that lost its process shows nothing: start the story again, it resumes from its save.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        start()
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { openOutside(url) }
        return nil
    }

    /// The story links nowhere; anything else the page asks for opens in Safari, never in the story.
    private func openOutside(_ url: URL) {
        if url.scheme == "https" { UIApplication.shared.open(url) }
    }
}

private struct WebStoryHost: UIViewRepresentable {
    let webView: WKWebView

    func makeUIView(context: Context) -> WKWebView { webView }

    func updateUIView(_ view: WKWebView, context: Context) {}
}
