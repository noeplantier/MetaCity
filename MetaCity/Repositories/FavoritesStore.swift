import Combine
import Foundation

/// Persistent favorites store — saves place, activity, district, and POI IDs.
/// Lightweight: stores IDs only; callers resolve full objects from the manifest/JSON.
@MainActor
final class FavoritesStore: ObservableObject {
    static let shared = FavoritesStore()

    // Published sets — UI observes these for instant toggle feedback
    @Published private(set) var placeIds: Set<String> = []
    @Published private(set) var activityIds: Set<String> = []
    @Published private(set) var districtIds: Set<String> = []
    @Published private(set) var poiIds: Set<String> = []

    private enum Key {
        static let places     = "fav_places"
        static let activities = "fav_activities"
        static let districts  = "fav_districts"
        static let pois       = "fav_pois"
    }

    private init() { load() }

    // MARK: - Places

    func togglePlace(id: String) {
        if placeIds.contains(id) { placeIds.remove(id) } else { placeIds.insert(id) }
        persist(placeIds, key: Key.places)
    }

    func isPlaceFavorited(_ id: String) -> Bool { placeIds.contains(id) }

    // MARK: - Activities

    func toggleActivity(id: String) {
        if activityIds.contains(id) { activityIds.remove(id) } else { activityIds.insert(id) }
        persist(activityIds, key: Key.activities)
    }

    func isActivityFavorited(_ id: String) -> Bool { activityIds.contains(id) }

    // MARK: - Districts

    func toggleDistrict(id: String) {
        if districtIds.contains(id) { districtIds.remove(id) } else { districtIds.insert(id) }
        persist(districtIds, key: Key.districts)
    }

    func isDistrictFavorited(_ id: String) -> Bool { districtIds.contains(id) }

    // MARK: - POIs

    func togglePOI(id: String) {
        if poiIds.contains(id) { poiIds.remove(id) } else { poiIds.insert(id) }
        persist(poiIds, key: Key.pois)
    }

    func isPOIFavorited(_ id: String) -> Bool { poiIds.contains(id) }

    // MARK: - Counts

    var totalCount: Int { placeIds.count + activityIds.count + districtIds.count + poiIds.count }

    // MARK: - Persistence

    private func load() {
        placeIds     = loadSet(key: Key.places)
        activityIds  = loadSet(key: Key.activities)
        districtIds  = loadSet(key: Key.districts)
        poiIds       = loadSet(key: Key.pois)
    }

    private func loadSet(key: String) -> Set<String> {
        Set((UserDefaults.standard.array(forKey: key) as? [String]) ?? [])
    }

    private func persist(_ set: Set<String>, key: String) {
        UserDefaults.standard.set(Array(set), forKey: key)
    }
}

// MARK: - Convenience view modifier

import SwiftUI

/// A bookmark button that reflects and toggles a favorites state.
struct FavoriteButton: View {
    let id: String
    let kind: FavoriteKind
    @StateObject private var store = FavoritesStore.shared

    enum FavoriteKind { case place, activity, district, poi }

    private var isFavorited: Bool {
        switch kind {
        case .place:    return store.isPlaceFavorited(id)
        case .activity: return store.isActivityFavorited(id)
        case .district: return store.isDistrictFavorited(id)
        case .poi:      return store.isPOIFavorited(id)
        }
    }

    var body: some View {
        Button {
            switch kind {
            case .place:    store.togglePlace(id: id)
            case .activity: store.toggleActivity(id: id)
            case .district: store.toggleDistrict(id: id)
            case .poi:      store.togglePOI(id: id)
            }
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
