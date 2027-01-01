import WebKit
import XCTest
@testable import IslandStory

/// What the app carries, what it lets the page read, and whether the game really comes up in it.
final class IslandStoryTests: XCTestCase {
    private let files = IslandFiles.shared

    func testTheWholeGameIsInTheApp() throws {
        struct Listed: Decodable { let version: String; let kept: [String: String] }
        let root = try XCTUnwrap(files.root), list = try JSONDecoder().decode(Listed.self, from: Data(contentsOf: root.appendingPathComponent("files.json")))
        XCTAssertTrue(list.version.hasPrefix("island-"))
        XCTAssertGreaterThan(list.kept.count, 200)
        for name in list.kept.keys { XCTAssertTrue(FileManager.default.fileExists(atPath: root.appendingPathComponent(name).path), name) }
    }

    func testNothingOutsideTheGameIsServed() throws {
        XCTAssertEqual(files.file(for: try XCTUnwrap(files.page()))?.lastPathComponent, "index.html")
        for address in ["island-story://app/../Info.plist", "island-story://app/%2e%2e/Info.plist", "island-story://app/js/../../Info.plist", "https://example.com/index.html"] {
            XCTAssertNil(files.file(for: try XCTUnwrap(URL(string: address))), address)
        }
    }

    func testEveryKindOfFileOfTheGameHasItsType() throws {
        let root = try XCTUnwrap(files.root), all = FileManager.default.enumerator(at: root, includingPropertiesForKeys: nil)?.compactMap { $0 as? URL } ?? []
        for kind in ["html", "js", "css", "json", "webmanifest", "png", "webp"] {
            let one = try XCTUnwrap(all.first { $0.pathExtension == kind }, kind)
            XCTAssertNotEqual(IslandFiles.contentType(of: one), "application/octet-stream", kind)
        }
    }

    /// The page starts, knows it is in the app, and has no way out into another one.
    @MainActor
    func testTheGameStartsInTheApp() async throws {
        let island = Island()
        let window = UIWindow(frame: UIScreen.main.bounds); window.addSubview(island.webView); window.isHidden = false
        island.start()
        XCTAssertFalse(island.failed)
        var said = ""
        for _ in 0 ..< 60 {
            try await Task.sleep(for: .seconds(1))
            said = (try? await island.webView.evaluateJavaScript("document.body.classList.contains('in-app') + ' ' + !document.getElementById('story-quit') + ' ' + document.body.classList.contains('story')") as? String) ?? ""
            if said == "true true true" { break }
        }
        XCTAssertEqual(said, "true true true", "in the app, no way out, the story has begun")
    }
}
