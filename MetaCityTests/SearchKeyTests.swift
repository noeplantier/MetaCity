import XCTest
@testable import MetaCity

/// Search compared `name.lowercased().contains(query.lowercased())`, so typing "musee", "cafe" or
/// "eglise" found nothing even though 17% of the bundled activity names, 13% of place names, 8% of
/// POI names and 626 building names carry an accent. `String.searchKey` folds both sides before
/// comparing.
final class SearchKeyTests: XCTestCase {

    // MARK: - The key

    func test_keyIgnoresCaseAccentsLigaturesAndPunctuation() {
        let expectations: [(input: String, key: String)] = [
            ("Musée d'Orsay", "musee dorsay"),
            ("Musée d\u{2019}Orsay", "musee dorsay"),                 // typographic apostrophe
            ("Basilique du Sacré-Cœur", "basilique du sacre coeur"),
            ("Malasaña", "malasana"),
            ("  La   Défense  ", "la defense"),
            ("ＳＨＩＢＵＹＡ", "shibuya"),                                // full-width, from a Japanese keyboard
            ("Straße", "strasse"),
            ("ÆTHER", "aether"),
            ("Saint\u{2013}Germain\u{2014}des-Prés", "saint germain des pres"),
            ("Shibuya 109", "shibuya 109"),
            ("渋谷", "渋谷"),                                            // CJK is left alone
            ("", ""), (" - ", ""), ("'", ""),
        ]
        for (input, key) in expectations {
            XCTAssertEqual(input.searchKey, key, "searchKey of \(input.debugDescription)")
        }
    }

    func test_typedQueriesFindTheNamesTheyMean() {
        let hits: [(typed: String, name: String)] = [
            ("musee", "Musée du Louvre"),
            ("MUSEE DU", "Musée du Louvre"),
            ("sacre coeur", "Basilique du Sacré-Cœur"),
            ("coeur", "Basilique du Sacré-Cœur"),
            ("dorsay", "Musée d'Orsay"),
            ("d'orsay", "Musée d\u{2019}Orsay"),
            ("saint germain", "Saint-Germain-des-Prés"),
            ("saint-germain", "Saint Germain des Prés"),
            ("eglise", "Église Saint-Sulpice"),
            ("malasana", "Malasaña"),
            ("la defense", "La Défense"),
            ("cafe de flore", "Café de Flore"),
            ("shibuya", "ＳＨＩＢＵＹＡ 109"),
            ("ビル", "渋谷駅前ビル"),
        ]
        for (typed, name) in hits {
            XCTAssertTrue(name.searchKey.contains(typed.searchKey), "\"\(typed)\" should find \"\(name)\"")
        }
        // Folding must not turn it into "match everything".
        let misses: [(typed: String, name: String)] = [
            ("orsay", "Musée du Louvre"), ("cafe", "Musée du Louvre"), ("louvre", "Musée d'Orsay"),
            ("saint germain", "Saint-Sulpice"),
            ("ヒル", "渋谷駅前ビル"),                 // accent folding must not erase kana voiced marks (ビ ≠ ヒ)
        ]
        for (typed, name) in misses {
            XCTAssertFalse(name.searchKey.contains(typed.searchKey), "\"\(typed)\" should not find \"\(name)\"")
        }
    }

    // MARK: - Every real name

    private func collectNames(_ object: Any, into names: inout [String]) {
        if let dict = object as? [String: Any] {
            if let name = dict["name"] as? String { names.append(name) }
            for value in dict.values { collectNames(value, into: &names) }
        } else if let array = object as? [Any] {
            for value in array { collectNames(value, into: &names) }
        }
    }

    private func plainSpelling(_ name: String) -> String {
        // ICU's own transform — independent of `folding`, which `searchKey` is built on.
        name.applyingTransform(.stripDiacritics, reverse: false) ?? name
    }

    func test_everyAccentedNameInTheBundleIsFoundByItsPlainSpelling() throws {
        var names: [String] = []
        let resources = try XCTUnwrap(Bundle.main.resourceURL)
        for url in try FileManager.default.contentsOfDirectory(at: resources, includingPropertiesForKeys: nil)
        where url.pathExtension == "json" {
            let file = url.lastPathComponent
            guard file.hasPrefix("pois_") || file.hasPrefix("places_") || file.hasPrefix("activities_") else { continue }
            collectNames(try JSONSerialization.jsonObject(with: Data(contentsOf: url)), into: &names)
        }
        names += CityManifest.shared.allCities.map(\.displayName)
        names += CityManifest.shared.allDistricts.map(\.displayName)
        let contentNames = names.count

        var checked = 0
        var failures: [String] = []
        for name in names {
            let plain = plainSpelling(name)
            guard plain != name else { continue }              // only the accented ones
            checked += 1
            if !name.searchKey.contains(plain.searchKey) { failures.append(name) }
        }

        // The 3D search goes through the per-district key cache rather than `searchKey` directly.
        var buildingsChecked = 0
        for entry in CityManifest.shared.allDistricts where entry.dataBundled {
            guard let district = District.load(named: entry.id) else { continue }
            let keys = district.buildingNameKeys
            XCTAssertEqual(keys.count, district.buildings.count, "\(entry.id): one key per building")
            for (index, building) in district.buildings.enumerated() {
                guard let name = building.name else {
                    XCTAssertNil(keys[index], "\(entry.id): unnamed building must have no key")
                    continue
                }
                let plain = plainSpelling(name)
                guard plain != name else { continue }
                buildingsChecked += 1
                if keys[index]?.contains(plain.searchKey) != true { failures.append("\(entry.id): \(name)") }
            }
        }

        XCTAssertGreaterThan(contentNames, 400, "Expected hundreds of POI/place/activity names, found \(contentNames)")
        XCTAssertGreaterThan(checked, 50, "Expected dozens of accented content names, checked \(checked)")
        XCTAssertGreaterThan(buildingsChecked, 400, "Expected ~600 accented building names, checked \(buildingsChecked)")
        XCTAssertTrue(failures.isEmpty,
                      "\(failures.count) names are not found by their plain spelling, e.g. \(failures.prefix(8))")
    }

    // MARK: - Through the real view models

    @MainActor
    func test_districtSearchFindsAccentedPOIsAndBuildingsFromPlainSpelling() throws {
        let vm = DiscoverViewModel()
        let saintGermain = try XCTUnwrap(CityManifest.shared.district(id: "SaintGermain"))

        let cases: [(typed: String, expected: String)] = [
            ("cafe de flore", "Café de Flore"),
            ("musee d'orsay", "Musée d'Orsay"),
            ("musee dorsay", "Musée d'Orsay"),
            ("eglise saint sulpice", "Église Saint-Sulpice"),      // hyphen typed as a space
        ]
        for (typed, expected) in cases {
            vm.districtSearchQuery = typed
            let names = vm.searchResults(in: saintGermain).map(\.name)
            XCTAssertTrue(names.contains(expected), "\"\(typed)\" in Saint-Germain gave \(names)")
        }
        vm.districtSearchQuery = "orsay zzz"
        XCTAssertTrue(vm.searchResults(in: saintGermain).isEmpty)
    }

    @MainActor
    func test_globalSearchFindsAccentedDistrictsAndPlaces() {
        let vm = DiscoverViewModel()

        vm.globalSearchQuery = "malasana"
        XCTAssertTrue(vm.globalDistrictResults.map(\.name).contains("Malasaña"),
                      "district results: \(vm.globalDistrictResults.map(\.name))")

        vm.globalSearchQuery = "la defense"
        XCTAssertTrue(vm.globalDistrictResults.map(\.name).contains("La Défense"))

        vm.globalSearchQuery = "musee"
        let places = vm.globalPlaceResults
        XCTAssertFalse(places.isEmpty, "\"musee\" matched no building or POI")
        for result in places {
            XCTAssertTrue(result.name.searchKey.contains("musee"), "\"\(result.name)\" does not contain \"musee\"")
        }
    }

    /// Searching every district used to decode all of them on the main thread.
    @MainActor
    func test_globalSearchDecodesNoDistrictUntilAResultIsTapped() throws {
        // A building of the district listed last, where the old scan did the most work.
        let index = BuildingNameIndex.buildings
        let district = try XCTUnwrap(CityManifest.shared.allDistricts.last { index[$0.id]?.isEmpty == false })
        let target = try XCTUnwrap(index[district.id]?.max { $0.name.count < $1.name.count })

        // Tapping a result records a visit: leave the simulator app's history as it was.
        let defaults = UserDefaults.standard
        let recents = defaults.stringArray(forKey: "recent_districts")
        let reveal = defaults.object(forKey: "reveal_\(district.id)")
        addTeardownBlock {
            defaults.set(recents, forKey: "recent_districts")
            defaults.set(reveal, forKey: "reveal_\(district.id)")
        }

        District.removeAllCached()
        let vm = DiscoverViewModel()
        vm.globalSearchQuery = target.name
        let hit = vm.globalPlaceResults.first { result in
            if case .building(target.osmID, _, _) = result.kind { return true }
            return false
        }
        vm.globalSearchQuery = "qqzzxxqq"
        XCTAssertTrue(vm.globalPlaceResults.isEmpty)
        XCTAssertEqual(District.cachedNames, [], "typing decoded district files")

        // Tapping the result decodes that one district and selects that building.
        vm.selectGlobalSearchResult(try XCTUnwrap(hit, "'\(target.name)' of \(district.id) was not found"))
        XCTAssertEqual(vm.selectedBuilding?.osmID, target.osmID)
        XCTAssertEqual(District.cachedNames, [district.id])
    }

    /// A building result has to fly to its building, and that fly-to must not follow the user into
    /// the next district, whose 3D view is new and would act on it.
    @MainActor
    func test_buildingResultFliesToTheBuildingAndTheFlyToStaysInItsDistrict() throws {
        let manifest = CityManifest.shared
        let shibuya = try XCTUnwrap(manifest.district(id: "Shibuya"))
        let ginza = try XCTUnwrap(manifest.district(id: "Ginza"))
        let tokyo = try XCTUnwrap(manifest.allCities.first { $0.districts.contains { $0.id == shibuya.id } })
        let listed = try XCTUnwrap(BuildingNameIndex.buildings[shibuya.id]?.first)
        let defaults = UserDefaults.standard
        let history = ["recent_districts", "reveal_\(shibuya.id)", "reveal_\(ginza.id)"].map { ($0, defaults.object(forKey: $0)) }
        addTeardownBlock { history.forEach { defaults.set($0.1, forKey: $0.0) } }

        let vm = DiscoverViewModel()
        vm.selectGlobalSearchResult(GlobalSearchResult(
            id: "b", name: listed.name, subtitle: "", icon: "building.fill",
            kind: .building(osmID: listed.osmID, shibuya, tokyo)))
        let building = try XCTUnwrap(vm.selectedBuilding)
        XCTAssertEqual(vm.searchFlyToken, 1, "the camera is not told to fly to the building")
        guard case .building(let target) = vm.searchFlyTarget else { return XCTFail("the camera is not given the building") }
        XCTAssertEqual(target.osmID, listed.osmID)

        vm.selectDistrict(ginza, in: tokyo)
        XCTAssertEqual(vm.searchFlyToken, 0, "Ginza's camera would fly to a point of Shibuya")
    }

    /// Picking a building in the district's own search bar works like tapping it, including from
    /// street mode, where the walking camera would otherwise hide the fly-to.
    @MainActor
    func test_districtSearchPickSelectsTheBuildingAndLeavesStreetMode() throws {
        let manifest = CityManifest.shared
        let shibuya = try XCTUnwrap(manifest.district(id: "Shibuya"))
        let tokyo = try XCTUnwrap(manifest.allCities.first { $0.districts.contains { $0.id == shibuya.id } })
        let building = try XCTUnwrap(District.load(named: shibuya.id)?.buildings.first { $0.name != nil })
        let defaults = UserDefaults.standard
        let history = ["recent_districts", "reveal_\(shibuya.id)"].map { ($0, defaults.object(forKey: $0)) }
        addTeardownBlock { history.forEach { defaults.set($0.1, forKey: $0.0) } }

        let vm = DiscoverViewModel()
        vm.selectDistrict(shibuya, in: tokyo)
        vm.setViewPreset(.human)
        vm.selectSearchResult(DistrictSearchResult(
            id: "b", name: building.name ?? "", subtitle: nil, kind: .building(building), localCentroid: .zero))

        XCTAssertEqual(vm.activeViewPreset, .overview)
        XCTAssertEqual(vm.selectedBuilding?.osmID, building.osmID)
        XCTAssertEqual(vm.searchFlyToken, 1)
    }

    @MainActor
    func test_activitiesSearchIgnoresAccentsAndDashes() throws {
        let paris = try XCTUnwrap(CityManifest.shared.city(id: "paris"))
        let vm = ActivitiesViewModel(preselectedCity: paris)
        vm.allActivities = CityActivities.load(for: "paris")
        XCTAssertFalse(vm.allActivities.isEmpty)

        // "Visite RA — Hôtel de Ville"
        vm.searchText = "visite ra hotel de ville"
        XCTAssertTrue(vm.filteredActivities.contains { $0.name.contains("Hôtel de Ville") },
                      "got \(vm.filteredActivities.map(\.name))")
        vm.searchText = "zzzz"
        XCTAssertTrue(vm.filteredActivities.isEmpty)
    }

    @MainActor
    func test_placesSearchIgnoresAccents() async throws {
        let paris = try XCTUnwrap(CityManifest.shared.city(id: "paris"))
        let vm = PlacesViewModel()
        vm.loadPlaces(for: paris)
        // Loading is asynchronous (it parses off the main thread).
        for _ in 0..<60 where !vm.places.contains(where: { $0.cityId == "paris" }) {
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertTrue(vm.places.contains { $0.cityId == "paris" }, "Paris places never loaded")

        vm.searchText = "musee du louvre"
        XCTAssertTrue(vm.filteredPlaces.contains { $0.name == "Musée du Louvre" },
                      "got \(vm.filteredPlaces.map(\.name))")
    }
}
