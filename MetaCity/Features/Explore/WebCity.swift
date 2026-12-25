import Foundation
import WebKit

/// The web 3D viewer (`web/`) as shipped inside the app: the very files of the public site, which
/// are the reference for what its districts look like. Nothing here duplicates them; which
/// districts the viewer draws is read from its own index.
struct WebCity: Sendable {
    static let shared = WebCity(root: Bundle.main.url(forResource: "web", withExtension: nil))

    static let scheme = "metacity-web"

    let root: URL?
    /// District id to the viewer's "city/district" address.
    private let paths: [String: String]

    init(root: URL?) {
        self.root = root
        var paths: [String: String] = [:]
        if let data = root.flatMap({ try? Data(contentsOf: $0.appendingPathComponent("data/index.json")) }),
           let index = try? JSONDecoder().decode(Index.self, from: data) {
            for city in index.cities {
                for district in city.districts { paths[district.id] = "\(city.id)/\(district.id)" }
            }
        }
        self.paths = paths
    }

    private struct Index: Decodable {
        struct City: Decodable {
            struct District: Decodable { let id: String }
            let id: String
            let districts: [District]
        }
        let cities: [City]
    }

    var districtIds: Set<String> { Set(paths.keys) }

    func covers(_ districtId: String) -> Bool { paths[districtId] != nil }

    func path(for districtId: String) -> String? { paths[districtId] }

    /// The page that opens on a district.
    func pageURL(for districtId: String) -> URL? {
        path(for: districtId).flatMap { URL(string: "\(Self.scheme)://app/index.html#\($0)") }
    }

    /// The district the story is told in. The page opens it by itself when asked for the story.
    static let storyDistrictId = "Canggu"

    /// The folder of the Island Story, a game of its own inside `web/` that shares no file with the viewer.
    private static let storyFolder = "/island/"

    /// The page that opens the Island Story, or nil when the app does not carry the game.
    var storyURL: URL? {
        guard let url = URL(string: "\(Self.scheme)://app\(Self.storyFolder)index.html?town=\(Self.storyDistrictId)"),
              let file = file(for: url), FileManager.default.fileExists(atPath: file.path) else { return nil }
        return url
    }

    /// Whether an address is one of the game's. One leaves the game by going back to the viewer, in the
    /// folder above, which is how the app knows it has been quit.
    static func isStory(_ url: URL) -> Bool {
        url.scheme == scheme && url.path.hasPrefix(storyFolder)
    }

    /// The file an address of the viewer points at, or nil for anything outside its folder.
    func file(for url: URL) -> URL? {
        guard url.scheme == Self.scheme, let root = root?.standardizedFileURL else { return nil }
        let relative = url.path.count > 1 ? String(url.path.dropFirst()) : "index.html"
        let file = root.appendingPathComponent(relative).standardizedFileURL
        return file.path.hasPrefix(root.path + "/") ? file : nil
    }

    static func contentType(of file: URL) -> String {
        switch file.pathExtension {
        case "html": "text/html; charset=utf-8"
        case "js": "text/javascript; charset=utf-8"
        case "css": "text/css; charset=utf-8"
        case "json", "webmanifest": "application/json; charset=utf-8"
        case "png": "image/png"
        default: "application/octet-stream"
        }
    }
}

/// Serves the bundled viewer to its web view, so that it works without a network.
final class WebCitySchemeHandler: NSObject, WKURLSchemeHandler {
    private let city: WebCity

    init(city: WebCity) { self.city = city }

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url, let file = city.file(for: url),
              let data = try? Data(contentsOf: file, options: .mappedIfSafe),
              let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                  "Content-Type": WebCity.contentType(of: file),
                  "Content-Length": String(data.count),
              ])
        else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    /// Every request is answered at once, so there is never one left to stop.
    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {}
}
