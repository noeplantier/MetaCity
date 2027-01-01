import XCTest
@testable import MetaCity

/// The bundled web viewer and the app have to agree on what they share.
final class WebCityTests: XCTestCase {
    private let web = WebCity.shared
    private var districts: [DistrictEntry] { CityManifest.shared.allDistricts.filter { web.covers($0.id) } }

    func testTheViewerDrawsTheTwentyFiveDistricts() {
        XCTAssertEqual(web.districtIds.count, 25)
        XCTAssertEqual(Set(districts.map(\.id)), web.districtIds, "a viewer district the app does not know")
        XCTAssertEqual(Set(web.districtIds.compactMap { web.path(for: $0)?.components(separatedBy: "/").first }),
                       ["tokyo", "paris", "newyork", "london", "seoul", "busan"])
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

    /// Bali is an app of its own, MetaCity: Island Story (IslandStory/): nothing of it is left in this one.
    func testBaliIsNotInThisApp() throws {
        let root = try XCTUnwrap(web.root)
        XCTAssertFalse(FileManager.default.fileExists(atPath: root.appendingPathComponent("island").path), "the game is in the bundle")
        XCTAssertFalse(CityManifest.shared.islands.contains { $0.id == "bali" })
        XCTAssertFalse(CityManifest.shared.allCities.contains { $0.id == "denpasar" })
        for name in ["Canggu", "Seminyak", "Kuta", "Sanur", "Uluwatu"] {
            XCTAssertFalse(web.covers(name), name)
            XCTAssertNil(CangguPOICollection.load(for: name), name)
        }
    }

    /// What the app puts forward by name has to be in it.
    func testTheCitiesPutForwardAreInTheManifest() {
        let ids = Set(CityManifest.shared.allCities.map(\.id)), names = Set(CityManifest.shared.allCities.map(\.displayName))
        XCTAssertTrue(DiscoverViewModel.visibleCityIds.isSubset(of: ids))
        XCTAssertTrue(DiscoverViewModel.vitrineCityNames.isSubset(of: names), "\(DiscoverViewModel.vitrineCityNames.subtracting(names))")
        MainActor.assumeIsolated { XCTAssertTrue(Set(ActivitiesViewModel.vitrineCityIDs).isSubset(of: ids)) }
    }
}
