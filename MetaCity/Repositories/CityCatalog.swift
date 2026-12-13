import Foundation

/// Every district, point of interest, place and activity that ships with the app, in one
/// searchable list. Nothing is invented: each entry and its coordinates come from a bundled file.
/// Immutable once built, so any thread may read it.
struct CityCatalog: Sendable {

    struct Entry: Identifiable, Sendable {
        let item: SavedItem
        /// What it is, in words: "Café", "Sacred Site".
        let category: String
        let nameKey: String
        /// Name, category and location, folded for matching.
        let keywords: String
        var id: String { item.id }
    }

    /// Built on first use (about eighty small files); `HomeTabView` warms it up off the main thread.
    static let shared = CityCatalog(manifest: .shared)

    let entries: [Entry]
    private let positions: [String: Int]

    init(manifest: CityManifest) {
        var entries: [Entry] = []
        var positions: [String: Int] = [:]

        func add(_ item: SavedItem, category: String) {
            guard positions[item.id] == nil else { return }      // one venue listed by two districts
            positions[item.id] = entries.count
            let nameKey = item.name.searchKey
            entries.append(Entry(item: item, category: category, nameKey: nameKey,
                                 keywords: "\(nameKey) \(category.searchKey) \(item.subtitle.searchKey)"))
        }

        for city in manifest.allCities {
            for district in city.districts {
                add(SavedItem(kind: .district, itemId: district.id, name: district.displayName,
                              subtitle: city.displayName, cityId: city.id, districtId: district.id,
                              coordinate: district.anchor),
                    category: "District")
                for poi in Self.pois(in: district.id) {
                    add(SavedItem(kind: .poi, itemId: poi.id, name: poi.name,
                                  subtitle: "\(district.displayName) · \(city.displayName)",
                                  cityId: city.id, districtId: district.id,
                                  coordinate: GeoCoord(latitude: poi.latitude, longitude: poi.longitude)),
                        category: poi.category.displayName)
                }
            }

            for place in CityPlaces.load(for: city.id) {
                add(SavedItem(place: place, manifest: manifest), category: place.type.displayName)
            }

            // A city's own list, then its districts' lists, as the Activities screen merges them.
            let activities = CityActivities.load(for: city.id)
                + city.districts.flatMap { CityActivities.load(for: $0.id.lowercased()) }
            for activity in activities {
                add(SavedItem(kind: .activity, itemId: activity.id, name: activity.name,
                              subtitle: "\(activity.area) · \(city.displayName)",
                              cityId: city.id, districtId: activity.districtId,
                              coordinate: GeoCoord(latitude: activity.latitude, longitude: activity.longitude)),
                    category: activity.category.displayName)
            }
        }
        self.entries = entries
        self.positions = positions
    }

    /// The entry with this `SavedItem.id`.
    func entry(_ id: String) -> Entry? {
        positions[id].map { entries[$0] }
    }

    /// Entries matching every word of `query`: those matching by name first and, among equals,
    /// those of `cityId` (the city on screen).
    func search(_ query: String, kinds: Set<SavedItem.Kind> = Set(SavedItem.Kind.allCases),
                preferring cityId: String? = nil, limit: Int = 20) -> [Entry] {
        let key = query.searchKey
        let words = key.split(separator: " ")
        guard !words.isEmpty else { return [] }

        func rank(_ entry: Entry) -> Int {
            if entry.nameKey == key { return 0 }
            if entry.nameKey.hasPrefix(key) { return 1 }
            return entry.nameKey.contains(key) ? 2 : 3
        }
        let matches = entries.filter { entry in
            kinds.contains(entry.item.kind) && words.allSatisfy { entry.keywords.contains($0) }
        }
        func order(_ entry: Entry) -> (Int, Int, String, String) {
            (rank(entry), entry.item.cityId == cityId ? 0 : 1, entry.nameKey, entry.id)
        }
        return Array(matches.sorted { order($0) < order($1) }.prefix(limit))
    }

    // Decoded here rather than through `CangguPOICollection.load`, whose cache is main-thread only.
    private static func pois(in districtId: String) -> [CangguPOI] {
        guard let url = Bundle.main.url(forResource: "pois_\(districtId.lowercased())", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let collection = try? JSONDecoder().decode(CangguPOICollection.self, from: data)
        else { return [] }
        return collection.pois
    }
}
