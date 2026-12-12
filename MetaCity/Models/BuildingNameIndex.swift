import Foundation

/// The name of every named building in every district that ships, prebuilt by
/// `tools/build_building_name_index.py`.
///
/// Global search used to get these by decoding district files as you typed: up to 91 MB of JSON on
/// the main thread (about 1.6 s on a Mac) for a query that only matched late in the list, or not at
/// all. Geometry is now only decoded for a district that is actually shown. `ContentIntegrityTests`
/// fails if this index falls out of step with the district files.
enum BuildingNameIndex {
    /// Stored as a two-element array, `[osmID, name]`, to keep the file small.
    struct Building: Decodable {
        let osmID: String
        let name: String

        init(from decoder: Decoder) throws {
            var pair = try decoder.unkeyedContainer()
            osmID = try pair.decode(String.self)
            name = try pair.decode(String.self)
        }
    }

    /// Named buildings in file order, keyed by district resource name like `District.load(named:)`.
    static let buildings: [String: [Building]] = {
        guard let url = Bundle.main.url(forResource: "building_names", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let decoded = try? JSONDecoder().decode([String: [Building]].self, from: data) else { return [:] }
        return decoded
    }()

    private static var searchKeyCache: [String: [String]] = [:]

    /// `searchKey` of each of the district's named buildings, parallel to `buildings[districtId]`.
    /// Folded on first use and kept, so that typing does not refold 10,000 names per keystroke.
    static func searchKeys(for districtId: String) -> [String] {
        if let cached = searchKeyCache[districtId] { return cached }
        let keys = buildings[districtId]?.map { $0.name.searchKey } ?? []
        searchKeyCache[districtId] = keys
        return keys
    }
}
