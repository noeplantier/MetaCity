import XCTest
@testable import MetaCity

/// The bundled web viewer and the app have to agree on what they share.
final class WebCityTests: XCTestCase {
    private let web = WebCity.shared
    private var districts: [DistrictEntry] { CityManifest.shared.allDistricts.filter { web.covers($0.id) } }

    func testTheViewerDrawsTheThirtyDistricts() {
        XCTAssertEqual(web.districtIds.count, 30)
        XCTAssertEqual(Set(districts.map(\.id)), web.districtIds, "a viewer district the app does not know")
        XCTAssertEqual(Set(web.districtIds.compactMap { web.path(for: $0)?.components(separatedBy: "/").first }),
                       ["tokyo", "paris", "newyork", "london", "denpasar", "seoul", "busan"])
    }

    func testEveryDistrictShipsItsGeometryInTheApp() throws {
        for id in web.districtIds {
            for name in ["data/\(id).bin", "data/\(id).json"] {
                let file = try XCTUnwrap(web.file(for: XCTUnwrap(URL(string: "\(WebCity.scheme)://app/\(name)"))))
                XCTAssertTrue(FileManager.default.fileExists(atPath: file.path), name)
            }
        }
    }

    /// The app sends the camera to places in metres from its anchor: the viewer's must be the same.
    func testTheViewerAndTheAppMeasureFromTheSameAnchor() throws {
        struct Meta: Decodable { let anchor: [Double] }
        for district in districts {
            let file = try XCTUnwrap(web.root?.appendingPathComponent("data/\(district.id).json"))
            let anchor = try JSONDecoder().decode(Meta.self, from: Data(contentsOf: file)).anchor
            XCTAssertEqual(anchor[0], district.anchor.latitude, accuracy: 0.00001, district.id)
            XCTAssertEqual(anchor[1], district.anchor.longitude, accuracy: 0.00001, district.id)
        }
    }

    func testOnlyTheViewersOwnFilesAreServed() throws {
        let page = try XCTUnwrap(web.pageURL(for: "LeMarais"))
        XCTAssertEqual(web.file(for: page)?.lastPathComponent, "index.html")
        XCTAssertEqual(page.fragment, "paris/LeMarais")
        for address in ["\(WebCity.scheme)://app/../Info.plist", "\(WebCity.scheme)://app/%2e%2e/Info.plist",
                        "\(WebCity.scheme)://app/js/../../Info.plist", "https://example.com/index.html"] {
            XCTAssertNil(web.file(for: try XCTUnwrap(URL(string: address))), address)
        }
    }

    func testTheStoryOpensInCangguAndIsToldApartFromTheDistrictPage() throws {
        let story = try XCTUnwrap(web.storyURL)
        XCTAssertEqual(web.path(for: WebCity.storyDistrictId), "denpasar/Canggu")
        XCTAssertEqual(story.query, "town=Canggu")
        XCTAssertTrue(WebCity.isStory(story))
        XCTAssertTrue(web.file(for: story)?.path.hasSuffix("web/island/index.html") == true, "the query must not change the file served")
        // The road to another town stays in the game.
        XCTAssertTrue(WebCity.isStory(try XCTUnwrap(URL(string: "?town=Biaung", relativeTo: story)?.absoluteURL)))
        // Quitting is the page going back to the viewer, as js/story.js writes it: that one is not the story.
        let quit = try XCTUnwrap(URL(string: "../#denpasar/Canggu", relativeTo: story)?.absoluteURL)
        XCTAssertFalse(WebCity.isStory(quit))
        XCTAssertEqual(web.file(for: quit)?.lastPathComponent, "index.html")
        XCTAssertFalse(WebCity.isStory(try XCTUnwrap(web.pageURL(for: "Canggu"))))
        XCTAssertFalse(WebCity.isStory(try XCTUnwrap(URL(string: "\(WebCity.scheme)://app/index.html?story=1"))), "an old address is the viewer's")
    }

    func testTheStoryShipsItsFilesInTheApp() throws {
        for name in ["island/js/main.js", "island/js/story.js", "island/index.html", "island/data/Canggu.bin"] {
            let file = try XCTUnwrap(web.file(for: XCTUnwrap(URL(string: "\(WebCity.scheme)://app/\(name)"))))
            XCTAssertTrue(FileManager.default.fileExists(atPath: file.path), name)
        }
        let page = try String(contentsOf: XCTUnwrap(web.root).appendingPathComponent("island/index.html"), encoding: .utf8)
        for part in ["id=\"story\"", "id=\"story-quit\"", "id=\"story-talk\""] {
            XCTAssertTrue(page.contains(part), part)
        }
    }
}
