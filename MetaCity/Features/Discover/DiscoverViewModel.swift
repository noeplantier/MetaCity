import Combine
import CoreLocation
import MapKit
import SwiftUI

/// Identifiable tuple used by `ForEach` to render one `VenueMapPin` per featured POI
/// when the user has a city focused on the world map.
struct VenuePOIPin: Identifiable {
    let poi: CangguPOI
    let district: DistrictEntry
    let city: CityEntry
    var id: String { poi.id }
}

/// A single result from the in-scene district search bar — either a named building or a POI.
struct DistrictSearchResult: Identifiable {
    enum Kind { case building(BuildingFootprint), poi(CangguPOI) }
    let id: String
    let name: String
    let subtitle: String?
    let kind: Kind
    /// Model-local position in metres from the district anchor — used to fly the camera.
    let localCentroid: SIMD3<Float>
}

/// What a search pick asks the 3D camera to go to. A building is framed like a tapped one.
enum SearchFlyTarget {
    case building(BuildingFootprint)
    case point(SIMD3<Float>)
}

/// 4-preset camera view selector — controls which camera mode the district 3D inspector is in.
/// OVERVIEW: default bird's-eye orbit; POI: points-of-interest panel in the mini-map;
/// DRONE: FPV cockpit at low altitude; HUMAN: street-level walk at 1.7m AGL.
enum ViewPreset: String, CaseIterable {
    case overview // OVERVIEW — bird's-eye at ~61°, districtDistance×0.60
    case focus    // POI — reveals the district's landmark list; camera stays at overview
    case drone    // DRONE — FPV cockpit, low altitude
    case human    // HUMAN — 1.7m AGL street-level walk (GTA style)

    var label: String {
        switch self {
        case .overview: return "OVERVIEW"
        case .focus:    return "POI"
        case .drone:    return "DRONE"
        case .human:    return "HUMAN"
        }
    }

    var icon: String {
        switch self {
        case .overview: return "viewfinder"
        case .focus:    return "mappin.and.ellipse"
        case .drone:    return "airplane"
        case .human:    return "figure.walk"
        }
    }
}

/// Data surfaced on the first-entry district reveal overlay (auto-dismissed after 3s).
struct DistrictRevealContext {
    let city: CityEntry
    let district: DistrictEntry
    let buildingCount: Int
    let roadCount: Int
    let activityCount: Int
}

/// A world-city autocomplete suggestion from MKLocalSearchCompleter.
struct WorldCitySuggestion: Identifiable {
    let id: String
    let title: String
    let subtitle: String
    /// True if this suggestion matches one of the 5 vitrine cities with bundled 3D data.
    let isVitrine: Bool
    /// Non-nil only when `isVitrine` is true and the city is in CityManifest.
    let matchedCity: CityEntry?
}

/// Delegate bridge so MKLocalSearchCompleter (NSObjectProtocol) can be owned by a @MainActor class.
private final class SearchCompleterBridge: NSObject, MKLocalSearchCompleterDelegate {
    var onResults: ([MKLocalSearchCompletion]) -> Void = { _ in }

    func completerDidUpdateResults(_ completer: MKLocalSearchCompleter) {
        onResults(completer.results)
    }

    func completer(_ completer: MKLocalSearchCompleter, didFailWithError error: Error) {}
}

/// A result from the global map search (cities, districts, buildings, POIs across all data).
struct GlobalSearchResult: Identifiable {
    enum Kind {
        case city(CityEntry)
        case district(DistrictEntry, CityEntry)
        /// Carries the id only: the district is decoded when the result is tapped, not while typing.
        case building(osmID: String, DistrictEntry, CityEntry)
        case poi(CangguPOI, DistrictEntry, CityEntry)
        /// A place or an activity from the city catalog.
        case catalog(SavedItem)
    }
    let id: String
    let name: String
    let subtitle: String
    let icon: String
    let kind: Kind
}

@MainActor
final class DiscoverViewModel: ObservableObject {

    // MARK: - State machine

    enum ExploreState: Equatable {
        case worldMap
        case cityFocused(CityEntry)
        case districtExplore(CityEntry, DistrictEntry)

        /// The district being explored in 3D, if any.
        var districtId: String? {
            if case .districtExplore(_, let district) = self { return district.id }
            return nil
        }

        static func == (lhs: ExploreState, rhs: ExploreState) -> Bool {
            switch (lhs, rhs) {
            case (.worldMap, .worldMap): return true
            case (.cityFocused(let a), .cityFocused(let b)): return a.id == b.id
            case (.districtExplore(let a, let d), .districtExplore(let b, let e)):
                return a.id == b.id && d.id == e.id
            default: return false
            }
        }
    }

    @Published private(set) var state: ExploreState = .worldMap {
        didSet {
            // Each district gets a fresh 3D view that counts fly-tos from zero, so one left over
            // from another district would send its camera to a spot in that district's coordinates.
            if selectedDistrict?.id != oldValue.districtId { searchFlyToken = 0 }
        }
    }
    @Published var cameraPosition: MapCameraPosition
    /// A searched place that no 3D district covers, pinned on the city map.
    @Published var searchedPlace: SavedItem?

    // District 3D inspector controls — owned here so the values survive
    // back-and-forth navigation without resetting every time.
    @Published var activeViewPreset: ViewPreset = .overview
    // DRONE telemetry — updated at ~5 fps by DistrictRealityView coordinator
    @Published var droneAltitude: Float = 30
    @Published var droneHeading: Float = 0
    @Published var droneSpeed: Float = 10
    @Published var isAutoRotating = false
    /// Whether the Island Story (Canggu) is open over the district.
    @Published var isStoryOpen = false
    @Published var rotationSpeed: Double = 1.0
    /// Bumped by `resetCamera()`. `DistrictRealityView` observes changes and flies the
    /// camera back to the default orbit position without requiring a gesture.
    @Published private(set) var cameraResetToken: Int = 0
    /// Bumped by `setViewPreset(.poi)` when a POI is already selected.
    /// Signals the coordinator to re-trigger `flyToVenue` for the current POI.
    @Published private(set) var poiFocusToken: Int = 0
    /// Bumped by `startBuildingOrbit()`. Signals the 3D coordinator to begin a smooth
    /// 360° orbit around the currently inspected building.
    @Published private(set) var buildingOrbitToken: Int = 0
    /// The building the user last tapped — drives the building info card overlay when no POI matches.
    @Published private(set) var selectedBuilding: BuildingFootprint? = nil
    /// The POI the user last selected — drives the VenueCard overlay and triggers flyTo.
    @Published private(set) var selectedVenuePOI: CangguPOI? = nil
    /// POI id to fly the camera to. Setting this to a non-nil value signals the coordinator
    /// to compute the approach position from the POI's lat/lon + approachBearing and call flyCamera.
    /// Set back to nil when the venue is dismissed — coordinator returns to orbit.
    @Published private(set) var venueTargetPOIId: String? = nil
    // MARK: - First-entry district reveal
    /// Non-nil only during the 3s wow-moment window after a district is opened for the first time.
    /// Keyed by `reveal_<districtId>` in UserDefaults so it only shows once per install.
    @Published private(set) var districtRevealContext: DistrictRevealContext? = nil
    // MARK: - District search bar
    /// Live query text from the search bar overlay. Two characters minimum before results appear.
    @Published var districtSearchQuery: String = ""
    /// Incremented on each search pick so `DistrictRealityView` detects a new fly-to request even
    /// when the target is unchanged.
    @Published private(set) var searchFlyToken: Int = 0
    /// Where the last search pick asked the camera to go.
    @Published private(set) var searchFlyTarget: SearchFlyTarget?
    /// What the camera is being sent to, when it has a name.
    private(set) var searchFlyTitle: String?

    // MARK: - Exploration history
    /// Ordered district IDs (most-recent first), capped at 8. Persisted across launches.
    @Published private(set) var recentDistrictIds: [String] = {
        (UserDefaults.standard.stringArray(forKey: "recent_districts") ?? [])
    }()

    // MARK: - Global map search bar
    @Published var globalSearchQuery: String = ""
    @Published var isGlobalSearchActive: Bool = false
    /// True while the speech recogniser is listening for voice input.
    @Published var isListening: Bool = false
    /// World-city autocomplete suggestions from MKLocalSearchCompleter.
    @Published private(set) var worldCitySuggestions: [WorldCitySuggestion] = []

    /// Cities with bundled 3D data that match `globalSearchQuery` from the very first character.
    /// Purely local — zero network, zero debounce. Used as the top "VILLES 3D" section of
    /// GlobalSearchDropdown so existing cities surface before MKLocalSearchCompleter fires.
    var instantCityResults: [GlobalSearchResult] {
        let q = globalSearchQuery.searchKey
        guard !q.isEmpty else { return [] }
        return visibleCities
            .filter { city in
                city.displayName.searchKey.contains(q) &&
                city.districts.contains(where: \.dataBundled)
            }
            .sorted { a, b in
                let aP = a.displayName.searchKey.hasPrefix(q)
                let bP = b.displayName.searchKey.hasPrefix(q)
                if aP != bP { return aP }
                return a.displayName < b.displayName
            }
            .map { city in
                let count = city.districts.filter(\.dataBundled).count
                let regionName = manifest.islands
                    .first(where: { $0.cities.contains(where: { $0.id == city.id }) })?
                    .displayName ?? ""
                return GlobalSearchResult(
                    id: "city_\(city.id)",
                    name: city.displayName,
                    subtitle: "\(regionName) · \(count) quartier\(count > 1 ? "s" : "") 3D",
                    icon: "building.2.fill",
                    kind: .city(city)
                )
            }
    }

    let manifest: CityManifest

    // Europe overview: 47°N/7°E at 3 200 km — Paris/London/Madrid/Rome all visible at a glance.
    private static let defaultCamera = MapCamera(
        centerCoordinate: CLLocationCoordinate2D(latitude: 47.0, longitude: 7.0),
        distance: 3_200_000,
        heading: 0,
        pitch: 0
    )

    private let searchCompleter = MKLocalSearchCompleter()
    private let searchCompleterBridge = SearchCompleterBridge()
    private var cancellables = Set<AnyCancellable>()

    /// All city IDs shown in the UI — Europe + Tokyo + North America + Indonesia (Phase 6 re-integration).
    static let visibleCityIds: Set<String> = [
        "paris", "bordeaux", "london", "madrid", "rome",
        "tokyo", "seoul", "busan", "newyork", "losangeles", "vancouver", "sanfrancisco",
        "jakarta", "bandung", "denpasar", "yogyakarta"
    ]

    /// Kept for any call-sites that haven't been renamed yet — aliases visibleCityIds.
    static var europeFocusCityIds: Set<String> { visibleCityIds }

    /// Display names of vitrine showcase cities — used for the "Vitrine disponible" badge.
    static let vitrineCityNames: Set<String> = ["Paris", "Londres", "Tokyo", "New York", "Madrid", "Rome", "Vancouver", "Jakarta", "Bali"]

    /// All cities visible in the Discover UI (map, globe, search).
    var visibleCities: [CityEntry] {
        manifest.allCities.filter { Self.visibleCityIds.contains($0.id) }
    }

    init(manifest: CityManifest = .shared) {
        self.manifest = manifest
        self.cameraPosition = .camera(DiscoverViewModel.defaultCamera)
        setupSearchCompleter(manifest: manifest)
        applyUITestOverrides(manifest: manifest)
    }

    private func setupSearchCompleter(manifest: CityManifest) {
        searchCompleter.delegate = searchCompleterBridge
        searchCompleter.resultTypes = .address
        searchCompleterBridge.onResults = { [weak self] results in
            guard let self else { return }
            let allCities = manifest.allCities
            self.worldCitySuggestions = results.prefix(6).compactMap { completion in
                let title = completion.title
                let subtitle = completion.subtitle
                // Accent-blind: Apple's completions spell "Málaga", our manifest may say "Malaga".
                let titleKey = title.searchKey
                let matched = allCities.first {
                    titleKey.contains($0.displayName.searchKey)
                }
                let isVitrine = Self.vitrineCityNames.contains(where: {
                    titleKey.contains($0.searchKey)
                }) || matched != nil
                return WorldCitySuggestion(
                    id: title + subtitle,
                    title: title,
                    subtitle: subtitle,
                    isVitrine: isVitrine,
                    matchedCity: matched
                )
            }
        }
        $globalSearchQuery
            .debounce(for: .milliseconds(180), scheduler: RunLoop.main)
            .sink { [weak self] query in
                guard let self else { return }
                if query.count >= 2 {
                    self.searchCompleter.queryFragment = query
                } else {
                    self.worldCitySuggestions = []
                }
            }
            .store(in: &cancellables)
    }

    /// Launch-flag overrides for `simctl launch` + `simctl io screenshot` visual verification
    /// without tap simulation. Three variants:
    /// - `UITEST_OPEN_CITY=<cityId>` → jumps to `cityFocused` (zooms map to city, shows district callout)
    /// - `UITEST_OPEN_DISTRICT=<districtId>` → jumps to `districtExplore` (shows full mesh)
    /// - `UITEST_OPEN_STORY=1` (with `UITEST_OPEN_DISTRICT=Canggu`) → opens the Island Story at once
    /// - `UITEST_NIGHT_MODE=1` → enables night mode immediately (avoids Toggle tap automation,
    ///   which is unreliable on this Simulator build — see CLAUDE.md / iOS Simulator quirks memory)
    private func applyUITestOverrides(manifest: CityManifest) {
        let env = ProcessInfo.processInfo.environment
        if let cityID = env["UITEST_OPEN_CITY"],
           let city = manifest.allCities.first(where: { $0.id == cityID }) {
            state = .cityFocused(city)
            cameraPosition = .camera(MapCamera(
                centerCoordinate: city.anchor.clLocationCoordinate,
                distance: city.mapZoomRadius, heading: 0, pitch: 15))
            return
        }
        if let districtID = env["UITEST_OPEN_DISTRICT"],
           let district = manifest.allDistricts.first(where: { $0.id == districtID }),
           let city = manifest.allCities.first(where: { $0.districts.contains(where: { $0.id == district.id }) }) {
            state = .districtExplore(city, district)
            isStoryOpen = district.id == WebCity.storyDistrictId && env["UITEST_OPEN_STORY"] == "1"
            return
        }
        // Default: open Paris on every cold launch — Europe is the primary focus.
        if let paris = manifest.allCities.first(where: { $0.id == "paris" }) {
            state = .cityFocused(paris)
            cameraPosition = .camera(MapCamera(
                centerCoordinate: paris.anchor.clLocationCoordinate,
                distance: paris.mapZoomRadius, heading: 0, pitch: 15))
        }
    }

    // MARK: - Derived

    var showingMap: Bool {
        switch state {
        case .worldMap, .cityFocused: return true
        case .districtExplore: return false
        }
    }

    var focusedCity: CityEntry? {
        switch state {
        case .cityFocused(let c), .districtExplore(let c, _): return c
        default: return nil
        }
    }

    var selectedDistrict: DistrictEntry? {
        if case .districtExplore(_, let d) = state { return d }
        return nil
    }

    /// Featured POI pins for the map layer — only populated in `cityFocused` state so the
    /// city map is zoomed in enough for pins to be tappable and legible.
    var featuredPOIsForMap: [VenuePOIPin] {
        guard case .cityFocused(let city) = state else { return [] }
        return city.districts.flatMap { district -> [VenuePOIPin] in
            guard district.dataBundled,
                  let collection = CangguPOICollection.load(for: district.id)
            else { return [] }
            return collection.pois
                .filter { $0.isFeatured }
                .map { VenuePOIPin(poi: $0, district: district, city: city) }
        }
    }

    // MARK: - Navigation

    func selectCity(_ city: CityEntry) {
        searchedPlace = nil
        // Clear all sub-selection so a new city starts with a clean slate
        selectedBuilding = nil
        selectedVenuePOI = nil
        venueTargetPOIId = nil
        districtSearchQuery = ""
        state = .cityFocused(city)
        withAnimation(.easeInOut(duration: 0.6)) {
            cameraPosition = .camera(MapCamera(
                centerCoordinate: city.anchor.clLocationCoordinate,
                distance: city.mapZoomRadius,
                heading: 0,
                pitch: 15
            ))
        }
    }

    /// No longer transitions to a separate cityExplore page — districts are directly visible
    /// on the map via `districtPins` annotations. Zooms the map tighter to the city so district
    /// pins are legible and tappable, then dismisses the city callout.
    func enterCity(_ city: CityEntry) {
        withAnimation(.easeInOut(duration: 0.5)) {
            cameraPosition = .camera(MapCamera(
                centerCoordinate: city.anchor.clLocationCoordinate,
                distance: city.mapZoomRadius * 0.5,
                heading: 0,
                pitch: 20
            ))
            state = .worldMap
        }
    }

    func resetCamera() {
        activeViewPreset = .overview
        isAutoRotating = false
        cameraResetToken += 1
    }

    /// Applies a named camera preset. OVERVIEW = bird's-eye ~61°; POI = reveals the landmark list
    /// in the mini-map widget and, if a building is already selected, flies the camera to it.
    func setViewPreset(_ preset: ViewPreset) {
        activeViewPreset = preset
        switch preset {
        case .overview:
            isAutoRotating = false
            cameraResetToken += 1
        case .focus:
            isAutoRotating = false
            if selectedBuilding != nil {
                poiFocusToken += 1
            }
        case .drone, .human:
            isAutoRotating = false
        }
    }

    /// Starts a 360° auto-orbit around the currently selected building. Enables
    /// auto-rotation and signals the 3D coordinator via a token change.
    func startBuildingOrbit() {
        isAutoRotating = true
        buildingOrbitToken += 1
    }

    func selectBuilding(_ building: BuildingFootprint) {
        selectedBuilding = building
        selectedVenuePOI = nil
        venueTargetPOIId = nil
    }

    func clearSelectedBuilding() {
        selectedBuilding = nil
        activeViewPreset = .overview
        cameraResetToken += 1
    }

    func selectPOIById(_ poiId: String, districtId: String) {
        guard let collection = CangguPOICollection.load(for: districtId) else { return }
        selectedVenuePOI = collection.pois.first { $0.id == poiId }
        selectedBuilding = nil
        venueTargetPOIId = poiId
        // Auto-switch to POI preset when a POI is selected
        if selectedVenuePOI != nil {
            activeViewPreset = .focus
            poiFocusToken += 1
        }
    }

    func dismissVenue() {
        selectedVenuePOI = nil
        venueTargetPOIId = nil
    }

    // MARK: - Search

    /// District-only results from the first character typed — up to 5 matches across all cities.
    var globalDistrictResults: [GlobalSearchResult] {
        let q = globalSearchQuery.searchKey
        guard !q.isEmpty else { return [] }
        var results: [GlobalSearchResult] = []
        outer: for island in manifest.islands {
            for city in island.cities {
                for district in city.districts {
                    guard results.count < 5 else { break outer }
                    if district.displayName.searchKey.contains(q) {
                        results.append(GlobalSearchResult(
                            id: "dist_\(district.id)", name: district.displayName,
                            subtitle: city.displayName, icon: "map.fill",
                            kind: .district(district, city)
                        ))
                    }
                }
            }
        }
        return results
    }

    /// Building + POI results — requires 2 characters, up to 8 matches across bundled districts.
    var globalPlaceResults: [GlobalSearchResult] {
        let q = globalSearchQuery.searchKey
        guard q.count >= 2 else { return [] }
        var results: [GlobalSearchResult] = []
        outer: for island in manifest.islands {
            for city in island.cities {
                for district in city.districts {
                    guard results.count < 8 else { break outer }
                    guard district.dataBundled else { continue }
                    // Names come from the prebuilt index: this runs on every keystroke and must not
                    // decode district files.
                    let buildings = BuildingNameIndex.buildings[district.id] ?? []
                    for (building, key) in zip(buildings, BuildingNameIndex.searchKeys(for: district.id)) {
                        guard results.count < 8 else { break }
                        guard key.contains(q) else { continue }
                        results.append(GlobalSearchResult(
                            id: "b_\(building.osmID)_\(district.id)",
                            name: building.name,
                            subtitle: "\(district.displayName), \(city.displayName)",
                            icon: "building.fill",
                            kind: .building(osmID: building.osmID, district, city)
                        ))
                    }
                    if let col = CangguPOICollection.load(for: district.id) {
                        for poi in col.pois {
                            guard results.count < 8 else { break }
                            guard poi.name.searchKey.contains(q) else { continue }
                            results.append(GlobalSearchResult(
                                id: "poi_\(poi.id)", name: poi.name,
                                subtitle: "\(district.displayName), \(city.displayName)",
                                icon: "mappin",
                                kind: .poi(poi, district, city)
                            ))
                        }
                    }
                }
            }
        }
        return results
    }

    /// Places and activities that match, from the files shipped with the app.
    var globalCatalogResults: [GlobalSearchResult] {
        guard globalSearchQuery.searchKey.count >= 2 else { return [] }
        return CityCatalog.shared.search(globalSearchQuery, kinds: [.place, .activity],
                                         preferring: focusedCity?.id, limit: 6).map { entry in
            GlobalSearchResult(id: entry.id, name: entry.item.name,
                               subtitle: "\(entry.category) · \(entry.item.subtitle)",
                               icon: entry.item.kind.icon, kind: .catalog(entry.item))
        }
    }

    /// Flat combined list for the submit-on-enter handler — first 10 across all local results.
    func globalSearchResults() -> [GlobalSearchResult] {
        Array((globalDistrictResults + globalPlaceResults + globalCatalogResults).prefix(10))
    }

    /// Opens the 3D district holding `item` and frames it. False when no 3D district covers it.
    @discardableResult
    func show(_ item: SavedItem) -> Bool {
        guard let districtId = item.districtId,
              let city = manifest.allCities.first(where: { $0.districts.contains { $0.id == districtId } }),
              let district = city.districts.first(where: { $0.id == districtId }), district.dataBundled
        else { return false }
        // Some venues name a district whose 3D model does not reach them: better not to open it.
        if item.kind == .place || item.kind == .activity, let coordinate = item.coordinate,
           !district.boundingBox.covers(coordinate, margin: 300) {
            return false
        }
        switch item.kind {
        case .district:
            selectDistrict(district, in: city)
        case .poi:
            if let poi = CangguPOICollection.load(for: district.id)?.pois.first(where: { $0.id == item.itemId }) {
                selectVenuePOI(poi, in: district, city: city)
                setViewPreset(.focus)
            } else {
                selectDistrict(district, in: city)
            }
        case .place, .activity:
            selectDistrict(district, in: city)
            if let coordinate = item.coordinate {
                let offset = coordinate.sceneOffset(from: district.anchor)
                fly(to: .point(SIMD3(offset.x, 5, offset.z)), title: item.name)
            }
        }
        return true
    }

    /// Called when the user taps a `WorldCitySuggestion` row.
    /// Navigates to the matched city if it's in the manifest; clears search state regardless.
    func selectWorldCitySuggestion(_ suggestion: WorldCitySuggestion) {
        globalSearchQuery = ""
        isGlobalSearchActive = false
        worldCitySuggestions = []
        if let city = suggestion.matchedCity {
            selectCity(city)
        }
    }

    func selectGlobalSearchResult(_ result: GlobalSearchResult) {
        globalSearchQuery = ""
        isGlobalSearchActive = false
        switch result.kind {
        case .city(let city):
            // Jump to the first bundled district at OVERVIEW bird's-eye
            if let firstDistrict = city.districts.first(where: \.dataBundled) {
                selectDistrict(firstDistrict, in: city)
                setViewPreset(.overview)
            } else {
                selectCity(city)
            }
        case .district(let district, let city):
            selectDistrict(district, in: city)
        case .building(let osmID, let district, let city):
            // Navigate to the district, then fly to the building.
            selectDistrict(district, in: city)
            setViewPreset(.overview)
            // The only decode search needs: the district being opened.
            if let building = District.load(named: district.id)?.buildings.first(where: { $0.osmID == osmID }) {
                fly(to: .building(building))
            }
        case .poi(let poi, let district, let city):
            selectVenuePOI(poi, in: district, city: city)
            setViewPreset(.focus)
        case .catalog(let item):
            if !show(item), let city = manifest.allCities.first(where: { $0.id == item.cityId }) {
                selectCity(city)
                // Outside every 3D district: show where it is on the city map instead.
                if let coordinate = item.coordinate {
                    searchedPlace = item
                    // The city card covers the lower part of the map: aim south of the spot so
                    // that its pin shows above the card.
                    let center = CLLocationCoordinate2D(latitude: coordinate.latitude - 0.0015,
                                                        longitude: coordinate.longitude)
                    withAnimation(.easeInOut(duration: 0.6)) {
                        cameraPosition = .camera(MapCamera(centerCoordinate: center,
                                                           distance: 1_500, heading: 0, pitch: 15))
                    }
                }
            }
        }
    }

    /// Returns up to 8 named buildings + POIs in `district` whose name contains `districtSearchQuery`.
    func searchResults(in district: DistrictEntry) -> [DistrictSearchResult] {
        let q = districtSearchQuery.searchKey
        guard q.count >= 2 else { return [] }
        var results: [DistrictSearchResult] = []

        if let data = District.load(named: district.id) {
            let keys = data.buildingNameKeys
            let buildings: [DistrictSearchResult] = data.buildings.enumerated().compactMap { index, b in
                guard let name = b.name, keys[index]?.contains(q) == true, !b.polygon.isEmpty else { return nil }
                return DistrictSearchResult(
                    id: "b_\(b.osmID)",
                    name: name,
                    subtitle: b.style.displayName,
                    kind: .building(b),
                    localCentroid: Self.flyTarget(for: b)
                )
            }
            results.append(contentsOf: buildings)
        }
        if let col = CangguPOICollection.load(for: district.id),
           let entry = CityManifest.shared.district(id: district.id) {
            let pois: [DistrictSearchResult] = col.pois.compactMap { poi -> DistrictSearchResult? in
                guard poi.name.searchKey.contains(q) else { return nil }
                let offset = GeoCoord(latitude: poi.latitude, longitude: poi.longitude)
                    .sceneOffset(from: entry.anchor)
                return DistrictSearchResult(
                    id: "p_\(poi.id)",
                    name: poi.name,
                    subtitle: poi.category.rawValue,
                    kind: .poi(poi),
                    localCentroid: SIMD3(offset.x, 5, offset.z)
                )
            }
            results.append(contentsOf: pois)
        }
        return Array(results.prefix(8))
    }

    /// Flies the district 3D camera to `result` and clears the search query.
    func selectSearchResult(_ result: DistrictSearchResult) {
        // Street and drone modes move the camera every frame, so a fly-to would never show.
        if activeViewPreset == .human || activeViewPreset == .drone { setViewPreset(.overview) }
        switch result.kind {
        case .building(let building): fly(to: .building(building))
        case .poi: fly(to: .point(result.localCentroid))
        }
        districtSearchQuery = ""
    }

    private func fly(to target: SearchFlyTarget, title: String? = nil) {
        if case .building(let building) = target {
            selectBuilding(building)
            searchFlyTitle = building.name
        } else {
            searchFlyTitle = title
        }
        searchFlyTarget = target
        searchFlyToken += 1
    }

    /// Where the camera looks when flying to a building: the middle of its footprint, part way up.
    private static func flyTarget(for building: BuildingFootprint) -> SIMD3<Float> {
        let count = Float(max(building.polygon.count, 1))
        return SIMD3(building.polygon.map(\.x).reduce(0, +) / count,
                     max(building.heightMeters * 0.5, 8),
                     building.polygon.map(\.z).reduce(0, +) / count)
    }

    func selectDistrict(_ district: DistrictEntry, in city: CityEntry) {
        searchedPlace = nil
        // Reset inspector controls to defaults on each new district open.
        // A freshly built scene always starts in OVERVIEW. Keeping DRONE/HUMAN/POI across a district
        // switch left the HUD claiming a mode the new scene never entered (no character, and the
        // HUMAN/DRONE pan handlers hijacking the orbit gesture).
        activeViewPreset = .overview
        isAutoRotating = false  // manual orbit — user pans to rotate
        rotationSpeed = 1.0
        selectedBuilding = nil
        selectedVenuePOI = nil
        venueTargetPOIId = nil
        withAnimation(.easeInOut(duration: 0.35)) {
            state = .districtExplore(city, district)
        }
        recordDistrictVisit(district.id)
        // First-entry reveal: show once per district install-lifetime.
        let key = "reveal_\(district.id)"
        if !UserDefaults.standard.bool(forKey: key) {
            UserDefaults.standard.set(true, forKey: key)
            let d = District.load(named: district.id)
            // Activity count: try district-level file first (Bali); fall back to city-level.
            let distActs = CityActivities.load(for: district.id.lowercased())
            let cityActs = distActs.isEmpty ? CityActivities.load(for: city.id) : []
            let ctx = DistrictRevealContext(
                city: city, district: district,
                buildingCount: d?.buildings.count ?? 0,
                roadCount: d?.roads.count ?? 0,
                activityCount: distActs.count + cityActs.count
            )
            // 0.7s delay so the 3D scene finishes its cinematic entry before the card appears.
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { [weak self] in
                withAnimation(.spring(response: 0.45, dampingFraction: 0.82)) {
                    self?.districtRevealContext = ctx
                }
                DispatchQueue.main.asyncAfter(deadline: .now() + 3.5) { [weak self] in
                    withAnimation(.easeOut(duration: 0.35)) { self?.districtRevealContext = nil }
                }
            }
        }
    }

    func dismissDistrictReveal() {
        withAnimation(.easeOut(duration: 0.25)) { districtRevealContext = nil }
    }

    /// Transitions directly from the world map to a district's 3D view with the camera already
    /// flying to the given venue POI. Used when the user taps a `VenueMapPin` on the city map.
    func selectVenuePOI(_ poi: CangguPOI, in district: DistrictEntry, city: CityEntry) {
        isAutoRotating = false
        rotationSpeed = 1.0
        selectedBuilding = nil
        selectedVenuePOI = poi
        venueTargetPOIId = poi.id
        withAnimation(.easeInOut(duration: 0.35)) {
            state = .districtExplore(city, district)
        }
    }

    func back() {
        searchedPlace = nil
        switch state {
        case .districtExplore(let c, _):
            withAnimation(.easeInOut(duration: 0.35)) { state = .cityFocused(c) }
            withAnimation(.easeInOut(duration: 0.5)) {
                cameraPosition = .camera(MapCamera(
                    centerCoordinate: c.anchor.clLocationCoordinate,
                    distance: c.mapZoomRadius,
                    heading: 0,
                    pitch: 15
                ))
            }
        case .cityFocused:
            withAnimation(.easeInOut(duration: 0.5)) {
                state = .worldMap
                cameraPosition = .camera(DiscoverViewModel.defaultCamera)
            }
        case .worldMap:
            break
        }
    }

    func resetToWorldMap() {
        withAnimation(.easeInOut(duration: 0.5)) {
            state = .worldMap
            cameraPosition = .camera(DiscoverViewModel.defaultCamera)
        }
    }

    private func recordDistrictVisit(_ id: String) {
        var ids = recentDistrictIds.filter { $0 != id }
        ids.insert(id, at: 0)
        if ids.count > 8 { ids = Array(ids.prefix(8)) }
        recentDistrictIds = ids
        UserDefaults.standard.set(ids, forKey: "recent_districts")
    }
}
