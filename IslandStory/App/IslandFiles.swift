import Foundation
import WebKit

/// The game as shipped inside the app: the very files of `web/island/`, served to its page under an address of their own.
struct IslandFiles: Sendable {
    static let shared = IslandFiles(root: Bundle.main.url(forResource: "island", withExtension: nil))
    static let scheme = "island-story"

    let root: URL?

    /// The page that opens the game, or nil when the app does not carry it. `query`: what a test asks of it.
    func page(query: String = "") -> URL? {
        guard let url = URL(string: "\(Self.scheme)://app/index.html\(query.isEmpty ? "" : "?" + query)"),
              let file = file(for: url), FileManager.default.fileExists(atPath: file.path) else { return nil }
        return url
    }

    /// The file an address points at, or nil for anything outside the game's folder.
    func file(for url: URL) -> URL? {
        guard url.scheme == Self.scheme, let root = root?.standardizedFileURL else { return nil }
        let file = root.appendingPathComponent(url.path.count > 1 ? String(url.path.dropFirst()) : "index.html").standardizedFileURL
        return file.path.hasPrefix(root.path + "/") ? file : nil
    }

    static func contentType(of file: URL) -> String {
        switch file.pathExtension {
        case "html": "text/html; charset=utf-8"
        case "js": "text/javascript; charset=utf-8"
        case "css": "text/css; charset=utf-8"
        case "json", "webmanifest": "application/json; charset=utf-8"
        case "png": "image/png"
        case "webp": "image/webp"
        default: "application/octet-stream"
        }
    }
}

/// Answers the page's requests from the bundle, away from the main thread: the island is read piece by piece while one walks.
final class IslandSchemeHandler: NSObject, WKURLSchemeHandler {
    private let files: IslandFiles
    private let queue = DispatchQueue(label: "island.files", qos: .userInitiated, attributes: .concurrent)
    private var stopped = Set<ObjectIdentifier>()

    init(files: IslandFiles) { self.files = files }

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        let id = ObjectIdentifier(task), files = files, request = task.request
        stopped.remove(id)
        queue.async {
            let answer = Self.read(request, files)
            DispatchQueue.main.async {
                guard self.stopped.remove(id) == nil else { return }
                guard let (response, data) = answer else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
                task.didReceive(response)
                task.didReceive(data)
                task.didFinish()
            }
        }
    }

    /// A page that is left asks for nothing more: answering it then would stop the app.
    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) { stopped.insert(ObjectIdentifier(task)) }

    private static func read(_ request: URLRequest, _ files: IslandFiles) -> (HTTPURLResponse, Data)? {
        guard let url = request.url, let file = files.file(for: url), let data = try? Data(contentsOf: file, options: .mappedIfSafe),
              let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                  "Content-Type": IslandFiles.contentType(of: file), "Content-Length": String(data.count), "Cache-Control": "no-store",
              ]) else { return nil }
        return (response, data)
    }
}
