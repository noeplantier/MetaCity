import Foundation

@MainActor
final class ActivitiesViewModel: ObservableObject {

    // MARK: - City selection

    /// The 5 vitrine showcase cities — always shown as chips regardless of the focused Discover city.
    static let vitrineCityIDs: [String] = ["paris", "tokyo", "vancouver", "jakarta", "denpasar"]

    let availableCities: [CityEntry]

    @Published var selectedCity: CityEntry
    @Published var selectedCategory: ActivityCategory?
    @Published var selectedPriceRange: String?
    @Published var selectedDuration: DurationFilter?
    @Published var searchText: String = ""

    enum DurationFilter: String, CaseIterable, Identifiable {
        var id: String { rawValue }
        case short  = "< 1h"
        case medium = "1–3h"
        case halfDay = "Half day"
        case fullDay = "Full day"

        var label: String { rawValue }

        func matches(_ duration: String) -> Bool {
            let d = duration.lowercased()
            switch self {
            case .short:   return d.contains("15m") || d.contains("30m") || d.contains("45m") || d.contains("< 1") || d.contains("30 min")
            case .medium:  return d.contains("1") || d.contains("2") || d.contains("3h")
            case .halfDay: return d.contains("half") || d.contains("4h") || d.contains("3–4")
            case .fullDay: return d.contains("full") || d.contains("day") || d.contains("all day")
            }
        }
    }

    /// Set by `requestNavigation(to:)` when the user taps "Voir en 3D".
    /// `HomeTabView` observes this and routes to the Discover tab with the right district.
    /// Cleared by `clearPendingNavigation()` after the route is executed.
    @Published private(set) var pendingDistrictId: String? = nil

    @Published var allActivities: [ActivityEntry] = []

    var filteredActivities: [ActivityEntry] {
        var result = allActivities
        if let category = selectedCategory {
            result = result.filter { $0.category == category }
        }
        if let price = selectedPriceRange {
            result = result.filter { $0.priceRange == price }
        }
        if let dur = selectedDuration {
            result = result.filter { dur.matches($0.duration) }
        }
        let q = searchText.trimmingCharacters(in: .whitespaces).lowercased()
        if !q.isEmpty {
            result = result.filter {
                $0.name.lowercased().contains(q)
                    || $0.description.lowercased().contains(q)
                    || $0.area.lowercased().contains(q)
            }
        }
        return result.sorted { lhs, rhs in
            if lhs.tier == .premium, rhs.tier != .premium { return true }
            if lhs.tier != .premium, rhs.tier == .premium { return false }
            return lhs.name < rhs.name
        }
    }

    var presentPriceRanges: [String] {
        Array(Set(allActivities.map(\.priceRange))).sorted()
    }

    /// All categories that have at least one activity in the current city.
    var presentCategories: [ActivityCategory] {
        let used = Set(allActivities.map(\.category))
        return ActivityCategory.allCases.filter { used.contains($0) }
    }

    /// Count of all activities (unfiltered) per category.
    var countPerCategory: [ActivityCategory: Int] {
        Dictionary(grouping: allActivities, by: \.category).mapValues(\.count)
    }

    /// Top premium activity to spotlight at the top of the grid.
    var spotlightActivity: ActivityEntry? {
        allActivities.first(where: { $0.tier == .premium })
    }

    // MARK: - Init

    init(preselectedCity: CityEntry? = nil) {
        let manifest = CityManifest.shared
        let vitrineIDs = Set(Self.vitrineCityIDs)
        // Preserve ordering: vitrine cities first, then European/additional cities with activity data.
        let vitrine = Self.vitrineCityIDs.compactMap { manifest.city(id: $0) }
        let others = manifest.allCities.filter {
            !vitrineIDs.contains($0.id)
            && ["bandung", "yogyakarta", "london", "madrid", "bordeaux", "rome", "newyork", "losangeles", "sanfrancisco"].contains($0.id)
        }
        availableCities = vitrine + others

        let fallback = availableCities.first ?? manifest.allCities[0]
        if let city = preselectedCity, availableCities.contains(where: { $0.id == city.id }) {
            selectedCity = city
        } else {
            selectedCity = fallback
        }
        loadActivities(for: selectedCity)
    }

    // MARK: - Selection

    func selectCity(_ city: CityEntry) {
        guard city.id != selectedCity.id else { return }
        selectedCity = city
        selectedCategory = nil
        selectedPriceRange = nil
        selectedDuration = nil
        searchText = ""
        loadActivities(for: city)
    }

    func selectCategory(_ category: ActivityCategory?) {
        selectedCategory = (selectedCategory == category) ? nil : category
    }

    // MARK: - 3D Navigation

    /// Called when user taps "Voir en 3D" on an activity card.
    func requestNavigation(to districtId: String) {
        pendingDistrictId = districtId
    }

    /// Called by `HomeTabView` after it has acted on `pendingDistrictId`.
    func clearPendingNavigation() {
        pendingDistrictId = nil
    }

    // MARK: - Data loading

    private func loadActivities(for city: CityEntry) {
        Task {
            let cityId = city.id
            let districtIds = city.districts.map { $0.id.lowercased() }
            let loaded: [ActivityEntry] = await Task.detached(priority: .userInitiated) {
                var combined = CityActivities.load(for: cityId)
                for did in districtIds {
                    let extra = CityActivities.load(for: did)
                    let existing = Set(combined.map(\.id))
                    combined += extra.filter { !existing.contains($0.id) }
                }
                return combined
            }.value
            // Guard against stale city switch
            if self.selectedCity.id == cityId { self.allActivities = loaded }
        }
    }
}
