@testable import MetaCity
import XCTest

/// The catalog that search and saved items are built on, and the store that remembers what was
/// saved. The catalog is read from the app's own files.
@MainActor
final class CityCatalogTests: XCTestCase {

    private var catalog: CityCatalog { .shared }

    private func makeDefaults() -> UserDefaults {
        let name = "CityCatalogTests.\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: name)!
        addTeardownBlock { defaults.removePersistentDomain(forName: name) }
        return defaults
    }

    // MARK: - Catalog

    func testEveryKindIsListedOnceWithAName() {
        XCTAssertEqual(Set(catalog.entries.map(\.item.kind)), Set(SavedItem.Kind.allCases))
        XCTAssertEqual(Set(catalog.entries.map(\.id)).count, catalog.entries.count, "ids repeat")
        XCTAssertTrue(catalog.entries.allSatisfy { !$0.item.name.isEmpty })
    }

    func testEveryEntryHasCoordinates() {
        let missing = catalog.entries.filter { entry in
            guard let c = entry.item.coordinate else { return true }
            return c.latitude == 0 && c.longitude == 0
        }
        XCTAssertEqual(missing.map(\.id), [])
    }

    func testSearchIgnoresAccentsAndMatchesEveryWord() throws {
        let accented = try XCTUnwrap(catalog.entries.first { $0.item.name.contains("é") })
        let plain = accented.item.name.searchKey
        XCTAssertTrue(catalog.search(plain, limit: 50).contains { $0.id == accented.id }, plain)
        XCTAssertTrue(catalog.search("\(plain) zzzz").isEmpty, "one missing word must rule an entry out")
    }

    func testSearchCanBeNarrowedByKindAndPutsNamesFirst() {
        let results = catalog.search("shibuya", kinds: [.district, .poi])
        XCTAssertTrue(results.allSatisfy { [.district, .poi].contains($0.item.kind) })
        XCTAssertEqual(results.first?.nameKey, "shibuya")
        XCTAssertEqual(catalog.search("a", limit: 3).count, 3)
        XCTAssertTrue(catalog.search("   ").isEmpty)
    }

    func testTheCityOnScreenComesFirstAmongEqualMatches() throws {
        let elsewhere = try XCTUnwrap(catalog.search("mus", kinds: [.place]).first).item.cityId
        let other = try XCTUnwrap(catalog.search("mus", kinds: [.place], limit: 50)
            .first { $0.item.cityId != elsewhere && $0.nameKey.hasPrefix("mus") }).item.cityId

        let results = catalog.search("mus", kinds: [.place], preferring: other)

        XCTAssertEqual(results.first?.item.cityId, other)
    }

    func testADistrictCoversItsOwnAreaAndLittleMore() {
        let box = GeoBBox(south: 48.85, west: 2.35, north: 48.86, east: 2.37)
        XCTAssertTrue(box.covers(GeoCoord(latitude: 48.855, longitude: 2.36), margin: 300))
        XCTAssertTrue(box.covers(GeoCoord(latitude: 48.862, longitude: 2.36), margin: 300))    // ~220 m north
        XCTAssertFalse(box.covers(GeoCoord(latitude: 48.855, longitude: 2.3376), margin: 300)) // ~900 m west
    }

    @MainActor
    func testSearchingAnUncoveredPlacePinsItOnTheCityMap() throws {
        let eiffel = try XCTUnwrap(catalog.search("tour eiffel", kinds: [.place]).first).item
        let viewModel = DiscoverViewModel()

        viewModel.selectGlobalSearchResult(GlobalSearchResult(
            id: eiffel.id, name: eiffel.name, subtitle: eiffel.subtitle,
            icon: eiffel.kind.icon, kind: .catalog(eiffel)))

        XCTAssertEqual(viewModel.searchedPlace?.id, eiffel.id)
        XCTAssertNil(viewModel.selectedDistrict)
        viewModel.back()
        XCTAssertNil(viewModel.searchedPlace)
    }

    // MARK: - Saved items

    func testEarlierFavoritesCarryOver() throws {
        let poi = try XCTUnwrap(catalog.entries.first { $0.item.kind == .poi }).item
        let defaults = makeDefaults()
        defaults.set([poi.itemId], forKey: "fav_pois")       // as earlier builds stored them

        let saved = FavoritesStore(defaults: defaults).saved(in: catalog)

        XCTAssertEqual(saved.items.map(\.name), [poi.name])
        XCTAssertTrue(saved.unavailable.isEmpty)
    }

    func testALiveResultStaysReadableAfterRelaunch() {
        let defaults = makeDefaults()
        let live = SavedItem(kind: .place, itemId: "live_paris_test", name: "A live café", subtitle: "Paris",
                             cityId: "paris", districtId: nil,
                             coordinate: GeoCoord(latitude: 48.85, longitude: 2.35))
        FavoritesStore(defaults: defaults).toggle(.place, live.itemId, snapshot: live)

        let saved = FavoritesStore(defaults: defaults).saved(in: catalog)

        XCTAssertEqual(saved.items, [live])
    }

    func testAnUnknownIdIsReportedRatherThanShown() {
        let store = FavoritesStore(defaults: makeDefaults())
        store.toggle(.activity, "no_such_activity")

        let saved = store.saved(in: catalog)

        XCTAssertTrue(saved.items.isEmpty)
        XCTAssertEqual(saved.unavailable.map(\.itemId), ["no_such_activity"])
    }

    // MARK: - Collections

    func testCollectionsSurviveRelaunchAndForgetRemovedItems() throws {
        let defaults = makeDefaults()
        let store = FavoritesStore(defaults: defaults)
        store.toggle(.district, "Shibuya")
        let item = SavedItem.id(.district, "Shibuya")
        let id = try XCTUnwrap(store.createCollection(named: "  Tokyo trip ", adding: item))
        XCTAssertNil(store.createCollection(named: "   "))

        XCTAssertEqual(FavoritesStore(defaults: defaults).collections,
                       [SavedCollection(id: id, name: "Tokyo trip", itemIds: [item])])

        store.toggle(.district, "Shibuya")                    // un-save
        XCTAssertEqual(FavoritesStore(defaults: defaults).collections.first?.itemIds, [])
    }
}
