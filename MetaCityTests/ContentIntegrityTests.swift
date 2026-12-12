import XCTest
@testable import MetaCity

/// Bundled content is decoded with `try?` at runtime, so a schema or vocabulary mismatch never
/// crashes — the screen just shows nothing. That once hid 36 broken files at the same time (19 POI
/// sets, 11 cities' place lists, 6 Tokyo districts, one city's activities, 5 override files).
///
/// These tests decode every bundled file with the real models and fail with the exact file and
/// coding path, so the next bad enum value or missing key is caught in CI instead of by a user
/// opening an empty screen.
final class ContentIntegrityTests: XCTestCase {

    // MARK: - Helpers

    private func bundledFiles(where matches: (String) -> Bool) -> [URL] {
        (Bundle.main.urls(forResourcesWithExtension: "json", subdirectory: nil) ?? [])
            .filter { matches($0.lastPathComponent) }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    private static func describe(_ error: Error) -> String {
        func path(_ context: DecodingError.Context) -> String {
            context.codingPath
                .map { $0.intValue.map { "[\($0)]" } ?? ".\($0.stringValue)" }
                .joined()
        }
        switch error {
        case DecodingError.keyNotFound(let key, let context):
            return "missing key '\(key.stringValue)' at \(path(context))"
        case DecodingError.typeMismatch(let type, let context):
            return "type mismatch (\(type)) at \(path(context)): \(context.debugDescription)"
        case DecodingError.valueNotFound(let type, let context):
            return "null for non-optional \(type) at \(path(context))"
        case DecodingError.dataCorrupted(let context):
            return "invalid value at \(path(context)): \(context.debugDescription)"
        default:
            return "\(error)"
        }
    }

    /// One human-readable line per file that does not decode as `T`.
    private func decodeFailures<T: Decodable>(_ type: T.Type, in files: [URL]) -> [String] {
        files.compactMap { url in
            do {
                _ = try JSONDecoder().decode(T.self, from: Data(contentsOf: url))
                return nil
            } catch {
                return "\(url.lastPathComponent): \(Self.describe(error))"
            }
        }
    }

    private func assertAllDecode<T: Decodable>(
        _ type: T.Type,
        prefix: String? = nil,
        suffix: String? = nil,
        atLeast minimum: Int,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let files = bundledFiles { name in
            (prefix == nil || name.hasPrefix(prefix!)) && (suffix == nil || name.hasSuffix(suffix!))
        }
        // Guards against a vacuous pass if the bundle lookup itself is broken.
        XCTAssertGreaterThanOrEqual(
            files.count, minimum,
            "Expected at least \(minimum) matching files, found \(files.count) — is the bundle lookup broken?",
            file: file, line: line
        )
        let failures = decodeFailures(type, in: files)
        XCTAssertTrue(
            failures.isEmpty,
            "\(failures.count) of \(files.count) file(s) fail to decode:\n" + failures.joined(separator: "\n"),
            file: file, line: line
        )
    }

    // MARK: - Decoding

    func test_poiFilesDecode() {
        assertAllDecode(CangguPOICollection.self, prefix: "pois_", atLeast: 30)
    }

    func test_activityFilesDecode() {
        assertAllDecode(CityActivities.self, prefix: "activities_", atLeast: 15)
    }

    func test_placeFilesDecode() {
        assertAllDecode(CityPlaces.self, prefix: "places_", atLeast: 12)
    }

    func test_contactFilesDecode() {
        assertAllDecode([TourismContact].self, prefix: "contacts_", atLeast: 3)
    }

    func test_authoredOverrideFilesDecode() {
        assertAllDecode(DistrictAuthoredOverrides.self, suffix: "_authored.json", atLeast: 25)
    }

    /// Every district the manifest advertises with the "3D" badge must actually decode — otherwise
    /// it opens an empty scene while still looking available.
    func test_everyBundled3DDistrictDecodes() {
        let entries = CityManifest.shared.allDistricts.filter(\.dataBundled)
        XCTAssertGreaterThan(entries.count, 20, "Manifest lists suspiciously few 3D districts")

        var failures: [String] = []
        for entry in entries {
            guard let url = Bundle.main.url(forResource: entry.id, withExtension: "json") else {
                failures.append("\(entry.id): marked dataBundled but \(entry.id).json is not in the bundle")
                continue
            }
            do {
                _ = try JSONDecoder().decode(District.self, from: Data(contentsOf: url))
            } catch {
                failures.append("\(entry.id).json: \(Self.describe(error))")
            }
        }
        XCTAssertTrue(
            failures.isEmpty,
            "\(failures.count) of \(entries.count) 3D districts fail to load:\n" + failures.joined(separator: "\n")
        )
    }

    /// A building extruded to zero (or NaN) height is a flat polygon lying on the ground: it z-fights
    /// with the road and ground meshes and shows up as shimmering noise. OSM occasionally carries
    /// `height=0`; the curation script should estimate those instead (Shinjuku had one).
    func test_everyBuildingInEvery3DDistrictHasAPositiveFiniteHeight() {
        var offenders: [String] = []
        for entry in CityManifest.shared.allDistricts where entry.dataBundled {
            guard let district = District.load(named: entry.id) else { continue }
            let bad = district.buildings.filter { !$0.heightMeters.isFinite || $0.heightMeters <= 0 }
            if !bad.isEmpty {
                offenders.append("\(entry.id): \(bad.count) building(s) with height <= 0, e.g. osmID \(bad[0].osmID)")
            }
        }
        XCTAssertTrue(offenders.isEmpty, offenders.joined(separator: "\n"))
    }

    // MARK: - Cross references

    /// An activity or place that links to a district ("Voir en 3D") must point at one that exists.
    /// Global search reads `building_names.json` instead of the district files, so a file added or
    /// edited without rebuilding the index would quietly go stale there.
    func test_buildingNameIndexMatchesTheDistrictFiles() {
        let indexed = BuildingNameIndex.buildings
        XCTAssertGreaterThan(indexed.count, 40, "building_names.json is missing or unreadable")

        var offenders: [String] = []
        for entry in CityManifest.shared.allDistricts where entry.dataBundled && indexed[entry.id] == nil {
            offenders.append("\(entry.id): not in the index")
        }
        for (id, listing) in indexed.sorted(by: { $0.key < $1.key }) {
            guard let district = District.load(named: id) else {
                offenders.append("\(id): in the index but \(id).json does not load")
                continue
            }
            let named = district.buildings.filter { $0.name?.isEmpty == false }
            if listing.map(\.osmID) != named.map(\.osmID) || listing.map(\.name) != named.compactMap(\.name) {
                offenders.append("\(id): out of date")
            }
            if Set(named.map(\.osmID)).count != named.count {
                offenders.append("\(id): two named buildings share an osmID, so a search result could open the wrong one")
            }
        }
        XCTAssertTrue(offenders.isEmpty, "Rebuild with: python3 tools/build_building_name_index.py\n" + offenders.joined(separator: "\n"))
    }

    func test_districtLinksInActivitiesAndPlacesResolve() {
        let manifest = CityManifest.shared
        var dangling: [String] = []

        for url in bundledFiles(where: { $0.hasPrefix("activities_") }) {
            // Decode failures are reported by test_activityFilesDecode; skip them here.
            guard let data = try? Data(contentsOf: url),
                  let bundle = try? JSONDecoder().decode(CityActivities.self, from: data) else { continue }
            for activity in bundle.activities {
                if let id = activity.districtId, manifest.district(id: id) == nil {
                    dangling.append("\(url.lastPathComponent): '\(activity.name)' → districtId '\(id)'")
                }
            }
        }
        for url in bundledFiles(where: { $0.hasPrefix("places_") }) {
            guard let data = try? Data(contentsOf: url),
                  let bundle = try? JSONDecoder().decode(CityPlaces.self, from: data) else { continue }
            for place in bundle.places {
                if let id = place.districtId, manifest.district(id: id) == nil {
                    dangling.append("\(url.lastPathComponent): '\(place.name)' → districtId '\(id)'")
                }
            }
        }
        XCTAssertTrue(dangling.isEmpty, "Links to districts that are not in the manifest:\n" + dangling.joined(separator: "\n"))
    }

    /// POIs, search results, the mini-map and the fly-to camera all convert lat/lon to scene metres
    /// relative to the *manifest* anchor, while the footprints are built relative to the anchor stored
    /// in each district file. If the two differ, everything geographic lands that far from its
    /// building. Menteng was 1 km off and Sudirman–Thamrin 500 m, so "Plaza Indonesia" framed empty
    /// ground.
    func test_manifestAnchorMatchesTheAnchorTheGeometryWasBuiltOn() {
        var offenders: [String] = []
        for entry in CityManifest.shared.allDistricts where entry.dataBundled {
            guard let url = Bundle.main.url(forResource: entry.id, withExtension: "json"),
                  let data = try? Data(contentsOf: url),
                  let district = try? JSONDecoder().decode(District.self, from: data) else { continue }
            let geometryAnchor = GeoCoord(latitude: district.anchorLatitude, longitude: district.anchorLongitude)
            let offset = geometryAnchor.sceneOffset(from: entry.anchor)
            let metres = (offset.x * offset.x + offset.z * offset.z).squareRoot()
            if metres > 3 {
                offenders.append("\(entry.id): manifest anchor is \(Int(metres.rounded())) m away from the anchor its geometry is built on")
            }
        }
        XCTAssertTrue(offenders.isEmpty, offenders.joined(separator: "\n"))
    }

    /// POI mode is one of the four camera presets, so a 3D district without POIs is a dead end:
    /// the list just says "Aucun POI disponible". Six districts (Hollywood, Fisherman's Wharf,
    /// West End, Malasaña, Vieux Bordeaux, Les Chartrons) shipped like that. Also proves each file is
    /// actually copied into the app bundle, under the name the production loader derives from the id.
    func test_every3DDistrictHasAtLeastThreePOIs() {
        var offenders: [String] = []
        for entry in CityManifest.shared.allDistricts where entry.dataBundled {
            let name = "pois_\(entry.id.lowercased())"
            guard let url = Bundle.main.url(forResource: name, withExtension: "json"),
                  let data = try? Data(contentsOf: url),
                  let collection = try? JSONDecoder().decode(CangguPOICollection.self, from: data) else {
                offenders.append("\(entry.id): no readable \(name).json in the bundle")
                continue
            }
            if collection.pois.count < 3 {
                offenders.append("\(entry.id): only \(collection.pois.count) POI(s)")
            }
        }
        XCTAssertTrue(offenders.isEmpty, offenders.joined(separator: "\n"))
    }

    /// Selection, favourites and fly-to all look a POI up by id, so a repeated id inside one district
    /// would make the second POI unreachable.
    func test_poiIdsAreUniqueWithinEachDistrict() {
        var offenders: [String] = []
        for url in bundledFiles(where: { $0.hasPrefix("pois_") }) {
            guard let data = try? Data(contentsOf: url),
                  let collection = try? JSONDecoder().decode(CangguPOICollection.self, from: data) else { continue }
            let repeated = Dictionary(grouping: collection.pois, by: \.id).filter { $0.value.count > 1 }.keys.sorted()
            if !repeated.isEmpty {
                offenders.append("\(url.lastPathComponent): repeated id(s) \(repeated.joined(separator: ", "))")
            }
        }
        XCTAssertTrue(offenders.isEmpty, offenders.joined(separator: "\n"))
    }

    /// A mistyped digit puts a POI hundreds of kilometres away — its beacon floats in the void and
    /// "fly to venue" sends the camera there. (Two Yogyakarta POIs had longitude 106.36 instead of
    /// 110.36, i.e. 441 km out.) A generous 4 km still allows POIs that sit just outside a district.
    func test_everyPOIIsNearItsDistrict() {
        var offenders: [String] = []
        for url in bundledFiles(where: { $0.hasPrefix("pois_") }) {
            guard let data = try? Data(contentsOf: url),
                  let collection = try? JSONDecoder().decode(CangguPOICollection.self, from: data),
                  let entry = CityManifest.shared.district(id: collection.districtId) else { continue }
            for poi in collection.pois {
                let offset = GeoCoord(latitude: poi.latitude, longitude: poi.longitude).sceneOffset(from: entry.anchor)
                let metres = (offset.x * offset.x + offset.z * offset.z).squareRoot()
                if metres > 4_000 {
                    offenders.append("\(url.lastPathComponent): '\(poi.name)' is \(Int(metres.rounded())) m from \(entry.id)")
                }
            }
        }
        XCTAssertTrue(offenders.isEmpty, offenders.joined(separator: "\n"))
    }

    /// A place's district decides its filter chip, the district named on its card and which 3D scene
    /// "Explorer en 3D" opens. Places with no district nearby carry none: Nobu Malibu was filed under
    /// Downtown LA, 40 km away, and teamLab Planets under Shibuya.
    func test_everyPlaceIsNearTheDistrictItIsFiledUnder() {
        var offenders: [String] = []
        var checked = 0
        for url in bundledFiles(where: { $0.hasPrefix("places_") }) {
            guard let data = try? Data(contentsOf: url),
                  let bundle = try? JSONDecoder().decode(CityPlaces.self, from: data) else { continue }
            for place in bundle.places {
                guard let id = place.districtId, let entry = CityManifest.shared.district(id: id) else { continue }
                checked += 1
                let offset = place.coordinate.sceneOffset(from: entry.anchor)
                let metres = (offset.x * offset.x + offset.z * offset.z).squareRoot()
                if metres > 4_000 {
                    offenders.append("\(url.lastPathComponent): '\(place.name)' is \(Int(metres.rounded())) m from \(id)")
                }
            }
        }
        XCTAssertGreaterThan(checked, 50, "too few places checked for this test to mean anything")
        XCTAssertTrue(offenders.isEmpty, offenders.joined(separator: "\n"))
    }

    /// A tower where the overview camera aims fills half the screen from the usual distance.
    func test_overviewStandsBackFromATowerAtItsAimPoint() throws {
        let roppongi = try XCTUnwrap(District.load(named: "Roppongi"))
        XCTAssertGreaterThan(roppongi.overviewDistance(base: 344), 450, "Mori Tower, 216 m, stands where the camera aims")
        let shibuya = try XCTUnwrap(District.load(named: "Shibuya"))
        XCTAssertEqual(shibuya.overviewDistance(base: 465), 465, "no tower at the aim point, so no change")
    }

    func test_authoredOverrideDistrictIdMatchesFileName() {
        var mismatches: [String] = []
        for url in bundledFiles(where: { $0.hasSuffix("_authored.json") }) {
            guard let data = try? Data(contentsOf: url),
                  let overrides = try? JSONDecoder().decode(DistrictAuthoredOverrides.self, from: data) else { continue }
            let expected = url.lastPathComponent.replacingOccurrences(of: "_authored.json", with: "")
            if overrides.districtId != expected {
                mismatches.append("\(url.lastPathComponent): districtId '\(overrides.districtId)', expected '\(expected)'")
            }
        }
        XCTAssertTrue(mismatches.isEmpty, mismatches.joined(separator: "\n"))
    }
}
