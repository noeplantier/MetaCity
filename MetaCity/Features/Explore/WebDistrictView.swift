import SwiftUI
import WebKit

/// Drives the one web view that draws every reference district. The page stays loaded: changing
/// district only asks it for another one, and off screen it gets no animation frames, so it rests.
@MainActor
final class WebDistrictEngine: NSObject, ObservableObject {
    static let shared = WebDistrictEngine()

    enum Phase: Equatable {
        case loading
        case ready(districtId: String)
        case failed
    }

    /// Where to take the camera, in metres east and south of the district's anchor.
    struct Spot: Equatable {
        var x: Float
        var z: Float
        /// A landmark or place of interest the viewer may know by name; it then shows its card.
        var name: String?
    }

    @Published private(set) var phase: Phase = .loading

    private let city: WebCity
    private var cached: WKWebView?
    private var wanted: String?
    private var pageState: PageState = .none
    private var pendingSpot: Spot?
    private var nativeCard = false

    private enum PageState { case none, loading, up }

    init(city: WebCity = .shared) {
        self.city = city
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(freeMemory),
                                               name: UIApplication.didReceiveMemoryWarningNotification, object: nil)
    }

    var webView: WKWebView {
        if let cached { return cached }
        let view = makeWebView()
        cached = view
        return view
    }

    func show(_ districtId: String) {
        guard city.covers(districtId), wanted != districtId || phase == .failed else { return }
        wanted = districtId
        pendingSpot = nil
        phase = .loading
        switch pageState {
        case .up:
            switchDistrict()
        case .loading:
            break   // `didFinish` asks for whatever is wanted by then
        case .none:
            guard let url = city.pageURL(for: districtId) else { return }
            pageState = .loading
            webView.load(URLRequest(url: url))
        }
    }

    /// Loads the page ahead of the first visit: opening a district then takes about a second
    /// instead of the ten a cold start needs (Debug build, simulator).
    func prepare(_ districtId: String) {
        guard pageState == .none, wanted == nil else { return }
        show(districtId)
    }

    func look(at spot: Spot) {
        pendingSpot = spot
        moveCamera()
    }

    /// While a native card lies over the page, the page's own card gives way to it.
    func showNativeCard(_ shown: Bool) {
        nativeCard = shown
        guard case .ready = phase else { return }   // applied again once the district is up
        webView.evaluateJavaScript("document.body.classList.toggle('app-card', \(shown))")
    }

    func retry() {
        guard let districtId = wanted else { return }
        pageState = .none
        wanted = nil
        show(districtId)
    }

    // MARK: - Talking to the page (`window.metacity`, the viewer's own interface)

    private func switchDistrict() {
        guard let districtId = wanted, let path = city.path(for: districtId) else { return }
        // The page first opens the district named in its address; wait for that, then ask for ours.
        let script = """
        window.wantedByApp = path;
        const until = Date.now() + 30000;
        while (!window.metacity?.state.district) {
            if (Date.now() > until) return null;
            await new Promise(done => setTimeout(done, 50));
        }
        if (window.wantedByApp !== path) return null;
        if (window.metacity.state.district !== district) await window.metacity.open(path);
        return window.metacity.state.district;
        """
        webView.callAsyncJavaScript(script, arguments: ["path": path, "district": districtId],
                                    in: nil, in: .page) { [weak self] result in
            guard let self, self.wanted == districtId else { return }
            if case .success(let value) = result, value as? String == districtId {
                self.phase = .ready(districtId: districtId)
                self.showNativeCard(self.nativeCard)
                self.moveCamera()
            } else {
                self.phase = .failed
            }
        }
    }

    private func moveCamera() {
        guard case .ready = phase, let spot = pendingSpot else { return }
        pendingSpot = nil
        let script = """
        if (name && window.metacity.visit(name)) return;
        window.metacity.setMode('overview');
        window.metacity.look({ x, y: 0, z, dist: 280, elevation: 0.62 });
        if (name) {     // the viewer's own card says what is in view
            const part = id => document.getElementById(id);
            part('card-tag').textContent = 'Adresse';
            part('card-title').textContent = name;
            part('card-text').textContent = '';
            part('card').hidden = false;
        }
        """
        webView.callAsyncJavaScript(script, arguments: ["name": spot.name ?? "", "x": Double(spot.x), "z": Double(spot.z)],
                                    in: nil, in: .page, completionHandler: nil)
    }

    // MARK: - The web view

    /// The viewer's own city and district menus give way to the app's navigation, and its remaining
    /// buttons move below the app's header. Its drawing is left exactly as on the web.
    private static let chrome = """
    const style = document.createElement('style');
    style.textContent = `
        :root { --top: calc(env(safe-area-inset-top) + 172px) !important; }
        #where, #find, #install, #offline, body.app-card #card { display: none !important; }
        header { justify-content: flex-end !important; }`;
    document.head.appendChild(style);
    """

    private func makeWebView() -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(WebCitySchemeHandler(city: city), forURLScheme: WebCity.scheme)
        configuration.userContentController.addUserScript(
            WKUserScript(source: Self.chrome, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let view = WKWebView(frame: UIScreen.main.bounds, configuration: configuration)
        view.isOpaque = false
        view.backgroundColor = UIColor(Color.metacityBackground)
        view.scrollView.isScrollEnabled = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.navigationDelegate = self
        view.uiDelegate = self
        view.accessibilityIdentifier = "web-district"
        #if DEBUG
        view.isInspectable = true
        #endif
        return view
    }

    /// Off screen, the page and its geometry are not worth keeping when memory runs short.
    @objc private func freeMemory() {
        guard let cached, cached.window == nil else { return }
        self.cached = nil
        pageState = .none
        wanted = nil
        phase = .loading
    }
}

extension WebDistrictEngine: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        pageState = .up
        switchDistrict()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        pageState = .none
        phase = .failed
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard let districtId = wanted else { return }
        pageState = .none
        wanted = nil
        show(districtId)
    }

    /// The view only ever shows the bundled viewer; its credit links open in Safari.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if url.scheme == WebCity.scheme { return .allow }
        openOutside(url)
        return .cancel
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { openOutside(url) }
        return nil
    }

    private func openOutside(_ url: URL) {
        if url.scheme == "https" { UIApplication.shared.open(url) }
    }
}

/// A reference district inside the native screen.
struct WebDistrictView: View {
    /// A camera request: `token` tells two requests for the same spot apart.
    struct Move: Equatable {
        var token: Int
        var spot: WebDistrictEngine.Spot
    }

    private struct Request: Equatable {
        var districtId: String
        var flight: Move?
        var venue: Move?
    }

    /// Height of the page's mode bar, for native cards that sit above it.
    static let modeBarHeight: CGFloat = 60

    let districtId: String
    /// The latest search result to fly to.
    var flight: Move?
    /// The place of interest chosen in the native screens.
    var venue: Move?
    /// Whether a native card is shown over the page.
    var nativeCard = false

    @ObservedObject private var engine = WebDistrictEngine.shared
    /// The last request served, so that coming back to the tab leaves the camera where it was.
    @State private var served: Request?

    var body: some View {
        ZStack {
            WebDistrictHost(engine: engine)
            if engine.phase == .failed {
                EmptyStateView(systemImage: "cube.transparent", title: "The 3D view did not load",
                               message: "Try again, or go back and choose another district.",
                               actionTitle: "Try again") { engine.retry() }
                    .background(Color.metacityBackground)
            }
        }
        .onChange(of: Request(districtId: districtId, flight: flight, venue: venue), initial: true) { _, request in
            engine.show(request.districtId)
            guard request != served else { return }
            if let flight = request.flight, flight != served?.flight { engine.look(at: flight.spot) }
            if let venue = request.venue, venue != served?.venue { engine.look(at: venue.spot) }
            served = request
        }
        .onChange(of: nativeCard, initial: true) { _, shown in engine.showNativeCard(shown) }
    }
}

private struct WebDistrictHost: UIViewRepresentable {
    let engine: WebDistrictEngine

    func makeUIView(context: Context) -> UIView { UIView() }

    func updateUIView(_ container: UIView, context: Context) {
        let web = engine.webView
        guard web.superview !== container else { return }
        web.translatesAutoresizingMaskIntoConstraints = false
        container.addSubview(web)
        NSLayoutConstraint.activate([
            web.leadingAnchor.constraint(equalTo: container.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: container.trailingAnchor),
            web.topAnchor.constraint(equalTo: container.topAnchor),
            web.bottomAnchor.constraint(equalTo: container.bottomAnchor),
        ])
    }
}
