import Combine
import Foundation

/// What the user saved, and the collections they sorted it into.
///
/// The four id lists are the original storage and are kept as they were. Item details and
/// collections are stored next to them, so earlier favorites carry over untouched.
@MainActor
final class FavoritesStore: ObservableObject {
    static let shared = FavoritesStore()

    // Published sets — UI observes these for instant toggle feedback
    @Published private(set) var placeIds: Set<String> = []
    @Published private(set) var activityIds: Set<String> = []
    @Published private(set) var districtIds: Set<String> = []
    @Published private(set) var poiIds: Set<String> = []

    /// Details of saved items by `SavedItem.id`, for those the app's own files cannot describe.
    @Published private(set) var snapshots: [String: SavedItem] = [:]
    @Published private(set) var collections: [SavedCollection] = []

    private enum Key {
        static let places      = "fav_places"
        static let activities  = "fav_activities"
        static let districts   = "fav_districts"
        static let pois        = "fav_pois"
        static let snapshots   = "fav_snapshots_v1"
        static let collections = "fav_collections_v1"
    }

    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        load()
    }

    // MARK: - Saving

    func isSaved(_ kind: SavedItem.Kind, _ itemId: String) -> Bool {
        self[keyPath: Self.storage(kind).set].contains(itemId)
    }

    /// Saves or removes an item. Pass `snapshot` for anything that does not ship with the app.
    func toggle(_ kind: SavedItem.Kind, _ itemId: String, snapshot: SavedItem? = nil) {
        if isSaved(kind, itemId) {
            remove(kind, itemId)
            return
        }
        let (set, key) = Self.storage(kind)
        self[keyPath: set].insert(itemId)
        defaults.set(Array(self[keyPath: set]), forKey: key)
        if let snapshot {
            snapshots[snapshot.id] = snapshot
            persist(snapshots, key: Key.snapshots)
        }
    }

    /// Forgets an item, including its place in any collection.
    func remove(_ kind: SavedItem.Kind, _ itemId: String) {
        let (set, key) = Self.storage(kind)
        self[keyPath: set].remove(itemId)
        defaults.set(Array(self[keyPath: set]), forKey: key)

        let id = SavedItem.id(kind, itemId)
        if snapshots.removeValue(forKey: id) != nil { persist(snapshots, key: Key.snapshots) }
        for index in collections.indices { collections[index].itemIds.removeAll { $0 == id } }
        persist(collections, key: Key.collections)
    }

    var totalCount: Int { placeIds.count + activityIds.count + districtIds.count + poiIds.count }

    func count(_ kind: SavedItem.Kind) -> Int { self[keyPath: Self.storage(kind).set].count }

    /// Saved items with their details, by kind then name. `unavailable` lists those that neither a
    /// snapshot nor the app's files can describe any more.
    func saved(in catalog: CityCatalog = .shared)
        -> (items: [SavedItem], unavailable: [(kind: SavedItem.Kind, itemId: String)]) {
        var items: [SavedItem] = []
        var unavailable: [(kind: SavedItem.Kind, itemId: String)] = []
        for kind in SavedItem.Kind.allCases {
            var found: [SavedItem] = []
            for itemId in self[keyPath: Self.storage(kind).set].sorted() {
                let id = SavedItem.id(kind, itemId)
                if let item = catalog.entry(id)?.item ?? snapshots[id] {
                    found.append(item)
                } else {
                    unavailable.append((kind, itemId))
                }
            }
            items += found.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        }
        return (items, unavailable)
    }

    // MARK: - Collections

    /// Creates a collection, optionally with a first item. Nil when the name is blank.
    @discardableResult
    func createCollection(named name: String, adding itemId: String? = nil) -> UUID? {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        let collection = SavedCollection(id: UUID(), name: trimmed, itemIds: itemId.map { [$0] } ?? [])
        collections.append(collection)
        persist(collections, key: Key.collections)
        return collection.id
    }

    func deleteCollection(_ id: UUID) {
        collections.removeAll { $0.id == id }
        persist(collections, key: Key.collections)
    }

    /// Adds the item to the collection, or takes it out.
    func toggle(_ itemId: String, inCollection id: UUID) {
        guard let index = collections.firstIndex(where: { $0.id == id }) else { return }
        if collections[index].itemIds.contains(itemId) {
            collections[index].itemIds.removeAll { $0 == itemId }
        } else {
            collections[index].itemIds.append(itemId)
        }
        persist(collections, key: Key.collections)
    }

    // MARK: - Persistence

    private static func storage(_ kind: SavedItem.Kind)
        -> (set: ReferenceWritableKeyPath<FavoritesStore, Set<String>>, key: String) {
        switch kind {
        case .place:    (\.placeIds, Key.places)
        case .activity: (\.activityIds, Key.activities)
        case .district: (\.districtIds, Key.districts)
        case .poi:      (\.poiIds, Key.pois)
        }
    }

    private func load() {
        for kind in SavedItem.Kind.allCases {
            let (set, key) = Self.storage(kind)
            self[keyPath: set] = Set((defaults.array(forKey: key) as? [String]) ?? [])
        }
        snapshots = decode([String: SavedItem].self, key: Key.snapshots) ?? [:]
        collections = decode([SavedCollection].self, key: Key.collections) ?? []
    }

    private func decode<T: Decodable>(_ type: T.Type, key: String) -> T? {
        defaults.data(forKey: key).flatMap { try? JSONDecoder().decode(type, from: $0) }
    }

    private func persist<T: Encodable>(_ value: T, key: String) {
        defaults.set(try? JSONEncoder().encode(value), forKey: key)
    }
}

// MARK: - Convenience view modifier

import SwiftUI

/// A bookmark button that reflects and toggles a favorites state.
struct FavoriteButton: View {
    let id: String
    let kind: SavedItem.Kind
    /// Needed when the item may not ship with the app, such as a live search result.
    var snapshot: SavedItem? = nil
    @StateObject private var store = FavoritesStore.shared

    private var isFavorited: Bool { store.isSaved(kind, id) }

    var body: some View {
        Button {
            store.toggle(kind, id, snapshot: snapshot)
        } label: {
            Image(systemName: isFavorited ? "bookmark.fill" : "bookmark")
                .foregroundStyle(isFavorited ? Color.metacityPrimary : Color.metacityTextSecondary)
                .font(.body)
                .symbolEffect(.bounce, value: isFavorited)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(isFavorited ? "Remove from favorites" : "Add to favorites")
    }
}
