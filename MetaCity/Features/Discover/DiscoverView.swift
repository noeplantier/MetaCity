import MapKit
import RealityKit
import SwiftUI

/// Unified spatial surface: Map → city focus → district 3D.
/// The `cityExplore` state (CityOverviewView + district list page) has been removed.
/// Districts are tappable directly from the map via `` annotations at any zoom.
/// State machine: worldMap ↔ cityFocused ↔ districtExplore.
struct DiscoverView: View {
    @ObservedObject var viewModel: DiscoverViewModel
    /// Briefly flashes to black on district transitions for a "warp to location" travel feel.
    @State private var transitionFlash: Double = 0
    @StateObject private var speechManager = SpeechSearchManager()

    var body: some View {
        ZStack(alignment: .topLeading) {
            Color.black.ignoresSafeArea()
            mapLayer
            sceneLayer
            // Travel flash overlay — brief white-flash (not black) on map→district transitions
            // Softer than the previous 0.82 black: a near-instant 0.22 opacity dip reads as
            // a "warp" cut without obscuring the 3D scene for a distracting half-second.
            Color.black
                .opacity(transitionFlash)
                .ignoresSafeArea()
                .allowsHitTesting(false)
                .animation(.easeOut(duration: 0.18), value: transitionFlash)
            overlayLayer
        }
        .fullScreenCover(isPresented: $viewModel.isStoryOpen) {
            WebStoryView { viewModel.isStoryOpen = false }
        }
        // Get the web viewer ready while the visitor looks at a city it draws.
        .task(id: viewModel.focusedCity?.id) {
            guard let district = viewModel.focusedCity?.districts.first(where: { WebCity.shared.covers($0.id) })
            else { return }
            try? await Task.sleep(for: .seconds(1))
            if !Task.isCancelled { WebDistrictEngine.shared.prepare(district.id) }
        }
        .onChange(of: viewModel.showingMap) { _, isNowShowingMap in
            if !isNowShowingMap {
                // Soft warp flash — 0.22 opacity (down from 0.82), clears in 0.18s
                transitionFlash = 0.22
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                    withAnimation(.easeOut(duration: 0.18)) { transitionFlash = 0 }
                }
            }
        }
    }

    // MARK: - Map layer

    private var mapLayer: some View {
        Map(position: $viewModel.cameraPosition) {
            // City pins
            ForEach(viewModel.visibleCities) { city in
                Annotation("", coordinate: city.anchor.clLocationCoordinate) {
                    CityPinView(
                        city: city,
                        isSelected: viewModel.focusedCity?.id == city.id
                    ) { viewModel.selectCity(city) }
                }
                .annotationTitles(.hidden)
            }
            // District pins — always on map, tappable at any zoom level
            ForEach(districtPins) { pin in
                Annotation("", coordinate: pin.district.anchor.clLocationCoordinate) {
                    DistrictPinView(district: pin.district) {
                        viewModel.selectDistrict(pin.district, in: pin.city)
                    }
                }
                .annotationTitles(.hidden)
            }
            // The searched place that has no 3D view
            if let place = viewModel.searchedPlace, let coordinate = place.coordinate {
                Marker(place.name, coordinate: coordinate.clLocationCoordinate)
                    .tint(Color.metacityPrimary)
            }
            // Featured venue POI pins (cityFocused state only)
            ForEach(viewModel.featuredPOIsForMap) { pin in
                Annotation("", coordinate: CLLocationCoordinate2D(
                    latitude: pin.poi.latitude, longitude: pin.poi.longitude)) {
                    VenueMapPinView(poi: pin.poi) {
                        viewModel.selectVenuePOI(pin.poi, in: pin.district, city: pin.city)
                    }
                }
                .annotationTitles(.hidden)
            }
        }
        .mapStyle(.standard(elevation: .realistic))
        .mapControls { MapCompass(); MapScaleView() }
        .ignoresSafeArea()
        .opacity(viewModel.showingMap ? 1 : 0)
        .animation(.easeInOut(duration: 0.35), value: viewModel.showingMap)
        .allowsHitTesting(viewModel.showingMap)
    }

    // MARK: - 3D scene layer

    @ViewBuilder
    private var sceneLayer: some View {
        if let district = viewModel.selectedDistrict {
            Group {
                if WebCity.shared.covers(district.id) {
                    webDistrict(district)
                } else {
                    DistrictRealityView(
                        districtName: district.id,
                        mood: district.mood,
                        isAutoRotating: viewModel.isAutoRotating,
                        rotationSpeed: viewModel.rotationSpeed,
                        cameraResetToken: viewModel.cameraResetToken,
                        buildingOrbitToken: viewModel.buildingOrbitToken,
                        onZoomBack: { viewModel.back() },
                        onBuildingSelected: { viewModel.selectBuilding($0) },
                        onPOISelected: { viewModel.selectPOIById($0, districtId: district.id) },
                        onDroneTelemetry: { alt, hdg, spd in
                            viewModel.droneAltitude = alt
                            viewModel.droneHeading  = hdg
                            viewModel.droneSpeed    = spd
                        },
                        venueTargetPOIId: viewModel.venueTargetPOIId,
                        searchFlyToken: viewModel.searchFlyToken,
                        searchFlyTarget: viewModel.searchFlyTarget,
                        poiFocusToken: viewModel.poiFocusToken,
                        selectedBuilding: viewModel.selectedBuilding,
                        activeViewPreset: viewModel.activeViewPreset,
                        isNight: false
                    )
                    .id(district.id)    // forces coordinator recreation when district changes
                }
            }
            .ignoresSafeArea()
            .opacity(viewModel.showingMap ? 0 : 1)
            .animation(.easeInOut(duration: 0.35), value: viewModel.showingMap)
            .allowsHitTesting(!viewModel.showingMap)
        }
    }

    /// A district of the five reference cities: drawn by the bundled web viewer.
    private func webDistrict(_ district: DistrictEntry) -> some View {
        let flight: WebDistrictView.Move? = viewModel.searchFlyTarget.flatMap { target in
            guard viewModel.searchFlyToken > 0 else { return nil }
            switch target {
            case .point(let point):
                return .init(token: viewModel.searchFlyToken,
                             spot: .init(x: point.x, z: point.z, name: viewModel.searchFlyTitle))
            case .building(let building):
                let count = Float(max(building.polygon.count, 1))
                return .init(token: viewModel.searchFlyToken, spot: .init(
                    x: building.polygon.reduce(0) { $0 + $1.x } / count,
                    z: building.polygon.reduce(0) { $0 + $1.z } / count,
                    name: viewModel.searchFlyTitle))
            }
        }
        let venue: WebDistrictView.Move? = viewModel.selectedVenuePOI.map { poi in
            let offset = GeoCoord(latitude: poi.latitude, longitude: poi.longitude).sceneOffset(from: district.anchor)
            return .init(token: viewModel.poiFocusToken, spot: .init(x: offset.x, z: offset.z, name: poi.name))
        }
        return WebDistrictView(districtId: district.id, flight: flight, venue: venue,
                               nativeCard: viewModel.selectedVenuePOI != nil)
    }

    // MARK: - Overlay layer

    private var overlayLayer: some View {
        Group {
            switch viewModel.state {
            case .worldMap:
                worldMapOverlay
            case .cityFocused(let city):
                cityFocusedOverlay(city: city)
            case .districtExplore(let city, let district):
                districtExploreOverlay(city: city, district: district)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    }

    // MARK: - worldMap overlay

    private var worldMapOverlay: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                VStack(alignment: .leading, spacing: 5) {
                    Text("MetaCity")
                        .font(.metacityLargeTitle)
                        .foregroundStyle(Color.metacityTextPrimary)
                    HStack(spacing: 5) {
                        statChip(icon: "building.2.fill",
                                 text: "\(viewModel.visibleCities.count) VILLES",
                                 color: Color.metacityPrimary)
                        statChip(icon: "cube.fill",
                                 text: "\(viewModel.manifest.allDistricts.filter(\.dataBundled).count) 3D",
                                 color: Color.metacityNeonCyan)
                    }
                }
                Spacer()
                // Globe — returns to world map
                EarthGlobeButton(onTap: { viewModel.resetToWorldMap() })
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.top, Spacing.md)

            globalSearchBar
                .padding(.horizontal, Spacing.lg)
                .padding(.top, Spacing.sm)

            if viewModel.isGlobalSearchActive && !viewModel.globalSearchQuery.trimmingCharacters(in: .whitespaces).isEmpty {
                GlobalSearchDropdown(
                    instantCities: viewModel.instantCityResults,
                    districtResults: viewModel.globalDistrictResults,
                    placeResults: viewModel.globalPlaceResults,
                    catalogResults: viewModel.globalCatalogResults,
                    worldSuggestions: viewModel.worldCitySuggestions,
                    onSelect: { viewModel.selectGlobalSearchResult($0) },
                    onSelectSuggestion: { viewModel.selectWorldCitySuggestion($0) }
                )
                .padding(.horizontal, Spacing.lg)
                .padding(.top, 4)
            }

            if !viewModel.isGlobalSearchActive {
                if !viewModel.recentDistrictIds.isEmpty {
                    RecentDistrictsStrip(
                        ids: viewModel.recentDistrictIds,
                        manifest: viewModel.manifest,
                        onSelect: { viewModel.selectGlobalSearchResult($0) }
                    )
                    .padding(.top, Spacing.sm)

                    // Featured POI quick-access strip for most-recent district
                    if let firstId = viewModel.recentDistrictIds.first,
                       let pois = CangguPOICollection.load(for: firstId)?.pois.filter({ $0.tier == .featured }),
                       !pois.isEmpty {
                        FeaturedPOIStrip(districtId: firstId, pois: Array(pois.prefix(4))) { poi in
                            viewModel.selectPOIById(poi.id, districtId: firstId)
                        }
                        .padding(.top, Spacing.xs)
                    }
                } else {
                    // Vitrine cities quick-launch strip when no recents
                    VitrineCitiesStrip(
                        cities: viewModel.visibleCities.filter { !$0.districts.isEmpty }.prefix(5).map { $0 },
                        onSelect: { city in
                            viewModel.selectGlobalSearchResult(GlobalSearchResult(
                                id: city.id,
                                name: city.displayName,
                                subtitle: "\(city.districts.count) \(city.districts.count.frNoun("quartier"))",
                                icon: "globe",
                                kind: .city(city)
                            ))
                        }
                    )
                    .padding(.top, Spacing.sm)
                }
            }

            Spacer()
        }
    }

    // MARK: - cityFocused overlay

    private func cityFocusedOverlay(city: CityEntry) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            // Unified navbar — matches districtExploreOverlay layout
            HStack(spacing: Spacing.sm) {
                backButton
                globalSearchBar
                EarthGlobeButton(onTap: { viewModel.resetToWorldMap() })
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.top, Spacing.md)
            .padding(.bottom, Spacing.sm)
            .background(.ultraThinMaterial)
            .overlay(alignment: .bottom) { ScanLineView() }

            if viewModel.isGlobalSearchActive && !viewModel.globalSearchQuery.trimmingCharacters(in: .whitespaces).isEmpty {
                GlobalSearchDropdown(
                    instantCities: viewModel.instantCityResults,
                    districtResults: viewModel.globalDistrictResults,
                    placeResults: viewModel.globalPlaceResults,
                    catalogResults: viewModel.globalCatalogResults,
                    worldSuggestions: viewModel.worldCitySuggestions,
                    onSelect: { viewModel.selectGlobalSearchResult($0) },
                    onSelectSuggestion: { viewModel.selectWorldCitySuggestion($0) }
                )
                .padding(.horizontal, Spacing.lg)
                .padding(.top, 4)
            }

            Spacer()
            CityCalloutCard(
                city: city,
                onSelectDistrict: { district in viewModel.selectDistrict(district, in: city) },
                onEnterCity: { viewModel.enterCity(city) },
                onDismiss: { viewModel.back() }
            )
            .padding(Spacing.lg)
            .transition(.move(edge: .bottom).combined(with: .opacity))
        }
    }

    // MARK: - Global search bar

    private var globalSearchBar: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 14, weight: .medium))
                .foregroundStyle(Color.metacityTextSecondary)

            TextField("Rechercher villes, quartiers, lieux…", text: $viewModel.globalSearchQuery)
                .font(.system(size: 14))
                .foregroundStyle(Color.metacityTextPrimary)
                .tint(Color.metacityPrimary)
                .onTapGesture { viewModel.isGlobalSearchActive = true }
                .onChange(of: viewModel.globalSearchQuery) { _, new in
                    if !new.isEmpty { viewModel.isGlobalSearchActive = true }
                }
                .submitLabel(.search)
                .onSubmit {
                    let results = viewModel.globalSearchResults()
                    if let first = results.first { viewModel.selectGlobalSearchResult(first) }
                }

            if viewModel.isListening {
                Image(systemName: "waveform")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(Color.metacityPrimary)
                    .symbolEffect(.pulse)
            }

            if !viewModel.globalSearchQuery.isEmpty {
                Button {
                    viewModel.globalSearchQuery = ""
                    viewModel.isGlobalSearchActive = false
                    viewModel.isListening = false
                    speechManager.stopListening()
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 14))
                        .foregroundStyle(Color.metacityTextTertiary)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            } else {
                Button {
                    if viewModel.isListening {
                        viewModel.isListening = false
                        speechManager.stopListening()
                    } else {
                        viewModel.isListening = true
                        viewModel.isGlobalSearchActive = true
                        speechManager.startListening(text: $viewModel.globalSearchQuery) {
                            viewModel.isListening = false
                        }
                    }
                } label: {
                    Image(systemName: viewModel.isListening ? "stop.circle.fill" : "mic.fill")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(viewModel.isListening
                            ? Color.metacityPrimary
                            : Color.metacityTextSecondary)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(viewModel.isListening ? "Stop voice search" : "Search by voice")
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(
                    viewModel.isGlobalSearchActive
                        ? Color.metacityPrimary.opacity(0.45)
                        : Color.white.opacity(0.12),
                    lineWidth: 1
                )
        )
        .shadow(color: .black.opacity(0.18), radius: 10, y: 3)
        .animation(.easeInOut(duration: 0.18), value: viewModel.isGlobalSearchActive)
    }

    // MARK: - districtExplore overlay

    private func districtExploreOverlay(city: CityEntry, district: DistrictEntry) -> some View {
        ZStack {
            Color.clear // anchor ZStack to full parent frame
            // DRONE mode: full-screen cockpit HUD (hides normal chrome)
            if viewModel.activeViewPreset == .drone {
                DroneCockpitOverlay(
                    altitude: viewModel.droneAltitude,
                    heading: viewModel.droneHeading,
                    speed: viewModel.droneSpeed,
                    onExit: { viewModel.setViewPreset(.overview) }
                )
                .transition(.opacity)
                .animation(.easeInOut(duration: 0.25), value: viewModel.activeViewPreset == .drone)
            } else {
                VStack(spacing: 0) {
                    // Unified nav row: back | breadcrumb | globe
                    VStack(spacing: 4) {
                        HStack(spacing: Spacing.sm) {
                            backButton

                            // Breadcrumb pill: city → district
                            Button { viewModel.back() } label: {
                                HStack(spacing: 3) {
                                    Text(city.displayName)
                                        .foregroundStyle(Color.white.opacity(0.70))
                                    Image(systemName: "chevron.right")
                                        .font(.system(size: 8, weight: .bold))
                                        .foregroundStyle(Color.white.opacity(0.40))
                                    Text(district.displayName)
                                        .foregroundStyle(Color.white.opacity(0.95))
                                }
                                .font(.system(size: 11, weight: .semibold))
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(Color.black.opacity(0.30), in: Capsule())
                                .overlay(Capsule().strokeBorder(Color.white.opacity(0.14), lineWidth: 1))
                            }
                            .buttonStyle(.plain)

                            Spacer(minLength: 0)
                            EarthGlobeButton(onTap: { viewModel.resetToWorldMap() })
                        }
                        DistrictSearchBar(query: $viewModel.districtSearchQuery)
                            .padding(.horizontal, Spacing.xs)
                    }
                    .padding(.horizontal, Spacing.lg)
                    .padding(.top, Spacing.md)
                    .padding(.bottom, Spacing.sm)
                    .background(.ultraThinMaterial)
                    .overlay(alignment: .bottom) { ScanLineView() }

                    // Autocomplete dropdown
                    let results = viewModel.searchResults(in: district)
                    if !viewModel.districtSearchQuery.trimmingCharacters(in: .whitespaces).isEmpty {
                        DistrictSearchDropdown(results: results) { result in
                            viewModel.selectSearchResult(result)
                        }
                        .padding(.horizontal, Spacing.lg)
                        .padding(.top, 4)
                    }

                    // District info badge (top-right, below nav bar)
                    HStack(alignment: .top) {
                        // Neighboring districts strip (left side)
                        // Nearest first: the strip only shows five, and in a ten-district city such as
                        // Tokyo "neighbours" used to be the first five entries of the manifest, whatever
                        // their distance from the district on screen.
                        let neighbors = city.districts
                            .filter { $0.id != district.id }
                            .sorted { lhs, rhs in
                                let a = lhs.anchor.sceneOffset(from: district.anchor)
                                let b = rhs.anchor.sceneOffset(from: district.anchor)
                                return a.x * a.x + a.z * a.z < b.x * b.x + b.z * b.z
                            }
                        if !neighbors.isEmpty {
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 6) {
                                    ForEach(neighbors.prefix(5)) { neighbor in
                                        Button {
                                            viewModel.selectDistrict(neighbor, in: city)
                                        } label: {
                                            HStack(spacing: 4) {
                                                if neighbor.dataBundled {
                                                    Image(systemName: "cube.fill")
                                                        .font(.system(size: 7, weight: .bold))
                                                        .foregroundStyle(Color.metacityNeonCyan)
                                                }
                                                Text(neighbor.displayName)
                                                    .font(.system(size: 9, weight: .semibold))
                                                    .foregroundStyle(Color.white.opacity(0.90))
                                            }
                                            .padding(.horizontal, 9)
                                            .padding(.vertical, 5)
                                            .background(
                                                neighbor.dataBundled
                                                    ? Color.metacityPrimary.opacity(0.30)
                                                    : Color.black.opacity(0.45)
                                            )
                                            .clipShape(Capsule())
                                            .overlay(Capsule().strokeBorder(
                                                neighbor.dataBundled
                                                    ? Color.metacityPrimary.opacity(0.45)
                                                    : Color.white.opacity(0.18),
                                                lineWidth: 1
                                            ))
                                        }
                                        .buttonStyle(.plain)
                                    }
                                }
                                .padding(.leading, Spacing.lg)
                                .padding(.vertical, 4)
                            }
                            // The strip ends where the district badge starts. Fade the last stretch out
                            // so a chip running under the badge reads as "scrolls on" instead of being
                            // sliced off mid-word ("Jalan Kema|").
                            .mask(
                                HStack(spacing: 0) {
                                    Color.black
                                    LinearGradient(colors: [.black, .clear],
                                                   startPoint: .leading, endPoint: .trailing)
                                        .frame(width: 26)
                                }
                            )
                        } else {
                            Spacer()
                        }

                        // Priority 1 (outermost, so the HStack reads it as this child's own priority):
                        // the neighbours strip is greedy and used to squeeze the district name down
                        // to "Le…". The strip scrolls, the name can't.
                        DistrictInfoBadge(city: city, district: district)
                            .padding(.trailing, Spacing.lg)
                            .padding(.top, 2)
                            .layoutPriority(1)
                    }
                    .padding(.top, 4)

                    Spacer()

                    let hasCard = viewModel.selectedVenuePOI != nil
                    // The web viewer brings its own camera modes and places.
                    let drawnByWeb = WebCity.shared.covers(district.id)

                    // Floating view-preset pill. The mini-map carries its own preset chips, so this
                    // only shows while the mini-map is hidden (venue card open) — otherwise the same
                    // control appeared twice, in two colours, on one screen.
                    if hasCard && !drawnByWeb {
                        viewPresetPill
                            .transition(.opacity)
                    }

                    // The Island Story is told in Canggu only.
                    if drawnByWeb && !hasCard && district.id == WebCity.storyDistrictId && WebCity.shared.storyURL != nil {
                        HStack {
                            storyEntry
                            Spacer()
                        }
                        .padding(.leading, Spacing.lg)
                        .padding(.bottom, WebDistrictView.modeBarHeight + Spacing.sm)
                        .transition(.opacity)
                    }

                    // Floating mini-map — hidden when a venue card is open
                    if !hasCard && !drawnByWeb {
                        HStack {
                            Spacer()
                            DistrictMiniMapView(
                                district: district,
                                activePreset: viewModel.activeViewPreset,
                                onPresetChange: { viewModel.setViewPreset($0) },
                                onPOISelected: { viewModel.selectPOIById($0, districtId: district.id) }
                            )
                            .padding(.trailing, Spacing.lg)
                            .padding(.bottom, Spacing.sm)
                        }
                        .transition(.opacity.combined(with: .scale(scale: 0.92)))
                        .animation(.easeInOut(duration: 0.22), value: hasCard)
                    }

                    // VenueCard
                    if let poi = viewModel.selectedVenuePOI {
                        HUDVenueCard(poi: poi, onDismiss: { viewModel.dismissVenue() })
                        .padding(.horizontal, Spacing.lg)
                        .padding(.bottom, drawnByWeb ? WebDistrictView.modeBarHeight : Spacing.sm)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                }
            }
        }
        .animation(.easeInOut(duration: 0.3), value: viewModel.activeViewPreset)
    }

    /// Opens the Island Story: a short walk through Canggu with its villagers.
    private var storyEntry: some View {
        Button { viewModel.isStoryOpen = true } label: {
            HStack(spacing: 7) {
                Image(systemName: "figure.walk")
                    .font(.system(size: 13, weight: .bold))
                Text("Island Story")
                    .font(.system(size: 13, weight: .semibold))
            }
            .foregroundStyle(Color.white)
            .padding(.horizontal, 14)
            .padding(.vertical, 9)
            .hudGlass(in: Capsule(), tint: 0.60)
            .overlay(Capsule().strokeBorder(Color.white.opacity(0.14), lineWidth: 1))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Island Story, a walk through Canggu")
        .accessibilityIdentifier("island-story-button")
    }

    /// Segmented view-preset control (OVERVIEW / POI / DRONE / HUMAN) floating over the 3D scene.
    private var viewPresetPill: some View {
        HStack {
            HStack(spacing: 0) {
                ForEach(ViewPreset.allCases, id: \.self) { preset in
                    let isActive = viewModel.activeViewPreset == preset
                    Button { viewModel.setViewPreset(preset) } label: {
                        HStack(spacing: 3) {
                            Image(systemName: preset.icon)
                                .font(.system(size: 9, weight: .bold))
                            Text(preset.label)
                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                .tracking(0.5)
                        }
                        .foregroundStyle(isActive ? Color.metacityHUDBackground : Color.white.opacity(0.65))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(isActive ? Color.metacityNeonCyan : Color.clear, in: Capsule())
                    }
                    .buttonStyle(.plain)
                    .animation(.easeInOut(duration: 0.14), value: isActive)
                }
            }
            .hudGlass(in: Capsule(), tint: 0.60)
            .overlay(Capsule().strokeBorder(Color.white.opacity(0.14), lineWidth: 1))
            .padding(.leading, Spacing.lg)
            Spacer()
        }
        .padding(.bottom, Spacing.xs)
    }

    // MARK: - Helpers

    private var districtPins: [DistrictPin] {
        viewModel.visibleCities.flatMap { city in
            city.districts.map { DistrictPin(city: city, district: $0) }
        }
    }

    private var backButton: some View {
        Button(action: viewModel.back) {
            Image(systemName: "arrow.left")
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(Color.metacityTextPrimary)
                .frame(width: 36, height: 36)
                .background(.ultraThinMaterial, in: Circle())
        }
        .accessibilityLabel("Back")
    }

    private func statChip(icon: String, text: String, color: Color) -> some View {
        HStack(spacing: 3) {
            Image(systemName: icon)
                .font(.system(size: 7, weight: .bold))
            Text(text)
                .font(.system(size: 8, weight: .bold, design: .monospaced))
                .tracking(0.6)
        }
        .foregroundStyle(color)
        .padding(.horizontal, 7)
        .padding(.vertical, 3)
        .background(color.opacity(0.12), in: Capsule())
        .overlay(Capsule().strokeBorder(color.opacity(0.25), lineWidth: 1))
    }
}

// MARK: - District tab bar

/// Horizontal scroll of bundled districts for the current city.
/// Each tab shows the district name, an active-indicator capsule, and a visited-status dot.
/// Tapping a district that is already selected is a no-op (prevent accidental reloads).
private struct DistrictTabBar: View {
    let city: CityEntry
    let selectedDistrictId: String
    let onSelect: (DistrictEntry) -> Void

    @State private var visitedIds: Set<String> = []

    private var bundled: [DistrictEntry] { city.districts.filter(\.dataBundled) }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 0) {
                    ForEach(bundled) { district in
                        Button {
                            guard district.id != selectedDistrictId else { return }
                            onSelect(district)
                        } label: {
                            let isActive  = district.id == selectedDistrictId
                            let isVisited = visitedIds.contains(district.id)
                            VStack(spacing: 2) {
                                // Visited dot — above the label, subtle
                                Circle()
                                    .fill(isVisited
                                          ? Color.metacityNeonCyan.opacity(isActive ? 1.0 : 0.55)
                                          : Color.white.opacity(0.18))
                                    .frame(width: 4, height: 4)
                                Text(district.displayName.uppercased())
                                    .font(.system(size: 10, weight: isActive ? .bold : .medium,
                                                  design: .monospaced))
                                    .foregroundStyle(isActive
                                        ? Color.metacityNeonCyan
                                        : Color.white.opacity(0.55))
                                    .tracking(0.6)
                                    .lineLimit(1)
                                // Active indicator bar
                                Capsule()
                                    .fill(isActive ? Color.metacityNeonCyan : Color.clear)
                                    .frame(height: 2)
                            }
                            .padding(.horizontal, 14)
                            .padding(.vertical, 6)
                            .id(district.id)
                        }
                        .buttonStyle(.plain)
                        .animation(.easeInOut(duration: 0.18), value: selectedDistrictId)
                    }
                }
                .padding(.horizontal, Spacing.lg)
            }
            .background {
                Color.black.opacity(0.62)
                    .overlay(Color.metacityNeonCyan.opacity(0.03))
            }
            .overlay(alignment: .bottom) {
                Rectangle()
                    .fill(Color.white.opacity(0.07))
                    .frame(height: 0.5)
            }
            .frame(height: 46)
            .onChange(of: selectedDistrictId) { _, newId in
                withAnimation { proxy.scrollTo(newId, anchor: .center) }
                refreshVisited()
            }
            .onAppear {
                proxy.scrollTo(selectedDistrictId, anchor: .center)
                refreshVisited()
            }
        }
    }

    private func refreshVisited() {
        var ids = Set<String>()
        for d in bundled where UserDefaults.standard.bool(forKey: "reveal_\(d.id)") {
            ids.insert(d.id)
        }
        visitedIds = ids
    }
}

// MARK: - District reveal overlay

/// Full-width bottom overlay that slides in on a district's first visit, showing
/// key stats for 3.5s then auto-dismisses. One-time per district (UserDefaults key).
private struct DistrictRevealOverlay: View {
    let context: DistrictRevealContext
    let onDismiss: () -> Void

    @State private var progress: CGFloat = 1.0   // drains 1→0 over 3.5s
    @State private var appeared = false

    var body: some View {
        VStack(spacing: 0) {
            Spacer()
            VStack(spacing: 0) {
                // Mood-tinted drain bar
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Color.white.opacity(0.06)
                        moodAccentColor
                            .frame(width: geo.size.width * progress)
                            .shadow(color: moodAccentColor.opacity(0.5), radius: 4, y: 0)
                    }
                }
                .frame(height: 2)

                VStack(alignment: .leading, spacing: 12) {
                    // Header row: city tag + dismiss
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 4) {
                            // City name row with mood accent dot
                            HStack(spacing: 5) {
                                Circle()
                                    .fill(moodAccentColor)
                                    .frame(width: 4, height: 4)
                                Text(context.city.displayName.uppercased())
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(moodAccentColor)
                                    .tracking(3)
                            }
                            Text(context.district.displayName)
                                .font(.system(size: 26, weight: .black, design: .default))
                                .foregroundStyle(.white)
                                .lineLimit(1)
                            // Architecture period tag
                            Text(architectureTag)
                                .font(.system(size: 9, weight: .medium, design: .monospaced))
                                .foregroundStyle(Color.white.opacity(0.42))
                                .tracking(1.2)
                        }
                        Spacer()
                        Button(action: onDismiss) {
                            Image(systemName: "xmark")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(Color.white.opacity(0.55))
                                .frame(width: 28, height: 28)
                                .background(Color.white.opacity(0.08), in: Circle())
                        }
                        .accessibilityLabel("Close")
                    }

                    // Stats row with mood-accented stat values
                    HStack(spacing: Spacing.lg) {
                        if context.buildingCount > 0 {
                            RevealStat(label: "BÂTIMENTS", value: "\(context.buildingCount)", accent: moodAccentColor)
                            RevealStat(label: "ROUTES",    value: "\(context.roadCount)",      accent: moodAccentColor)
                        }
                        RevealStat(label: "AMBIANCE", value: moodLabel, accent: moodAccentColor)
                        if context.activityCount > 0 {
                            RevealStat(label: "ACTIVITÉS", value: "\(context.activityCount)", accent: moodAccentColor)
                        }
                    }
                }
                .padding(.horizontal, Spacing.lg)
                .padding(.vertical, 16)
                // Dark glassmorphism background: near-opaque black + material blur
                .background {
                    ZStack {
                        Color.black.opacity(0.82)
                        Rectangle().fill(.ultraThinMaterial).opacity(0.35)
                    }
                }
            }
            .offset(y: appeared ? 0 : 60)
            .opacity(appeared ? 1 : 0)
        }
        .ignoresSafeArea(edges: .bottom)
        .onAppear {
            withAnimation(.spring(response: 0.45, dampingFraction: 0.80)) { appeared = true }
            withAnimation(.linear(duration: 3.5)) { progress = 0 }
        }
    }

    // MARK: - Mood accent color — per city/mood identity

    private var moodAccentColor: Color {
        switch context.district.moodKey {
        case "shibuyaNeon":        return Color(red: 0.00, green: 0.95, blue: 0.82)   // neon cyan — Tokyo
        case "nycDusk":            return Color(red: 0.68, green: 0.48, blue: 0.98)   // Manhattan purple
        case "parisianCore":       return Color(red: 0.92, green: 0.80, blue: 0.44)   // Parisian gold
        case "bordeauxWaterfront": return Color(red: 0.95, green: 0.56, blue: 0.22)   // Garonne amber
        case "rennesMedieval":     return Color(red: 0.58, green: 0.72, blue: 0.86)   // Breton slate blue
        case "londonSilver":       return Color(red: 0.68, green: 0.74, blue: 0.84)   // London silver
        case "madridAfternoon":    return Color(red: 0.98, green: 0.70, blue: 0.18)   // Iberian gold
        case "romanGoldenHour":    return Color(red: 0.98, green: 0.52, blue: 0.20)   // Roman sienna
        case "laSunset":           return Color(red: 1.00, green: 0.56, blue: 0.22)   // Pacific sunset
        case "vancouverCoastal":   return Color(red: 0.22, green: 0.76, blue: 0.90)   // Pacific teal
        case "sfMorning":          return Color(red: 0.96, green: 0.78, blue: 0.38)   // California morning
        case "skyscraperCorridor": return Color(red: 0.20, green: 0.66, blue: 1.00)   // SCBD neon blue
        case "beachResort":        return Color(red: 0.22, green: 0.92, blue: 0.74)   // tropical aqua
        case "sacredSite":         return Color(red: 0.88, green: 0.66, blue: 0.30)   // temple gold
        case "colonialSquare":     return Color(red: 0.88, green: 0.48, blue: 0.24)   // terracotta
        default:                   return Color.metacityPrimary
        }
    }

    // MARK: - Mood display label

    private var moodLabel: String {
        switch context.district.moodKey {
        case "skyscraperCorridor": return "SKYLINE"
        case "parisianCore":       return "PARIS"
        case "bordeauxWaterfront": return "WATERFRONT"
        case "londonSilver":       return "LONDON"
        case "madridAfternoon":    return "GOLDEN HR"
        case "romanGoldenHour":    return "ROME"
        case "shibuyaNeon":        return "NEON"
        case "laSunset":           return "SUNSET"
        case "nycDusk":            return "DUSK"
        case "vancouverCoastal":   return "COASTAL"
        case "sfMorning":          return "MORNING"
        case "beachResort":        return "RESORT"
        case "sacredSite":         return "SACRÉ"
        case "colonialSquare":     return "COLONIAL"
        case "rennesMedieval":     return "MÉDIÉVAL"
        default:                   return context.district.moodKey.uppercased()
        }
    }

    // MARK: - Architecture period string derived from mood key

    private var architectureTag: String {
        switch context.district.moodKey {
        case "parisianCore":       return "PIERRE DE LUTÈCE · HAUSSMANN 1853–1927"
        case "bordeauxWaterfront": return "CALCAIRE GIRONDIN · PORT DE LA LUNE XVIIIe"
        case "rennesMedieval":     return "MI-BOIS BRETON · XIIe–XVe SIÈCLE"
        case "londonSilver":       return "BRIQUE LONDONIENNE · ÈRE VICTORIENNE"
        case "madridAfternoon":    return "PIERRE ENSANCHE · 1860–1936"
        case "romanGoldenHour":    return "TUFFEAU ROMAIN · Ier–XVIIIe SIÈCLE"
        case "shibuyaNeon":        return "BÉTON & VERRE · POST-1964"
        case "laSunset":           return "BÉTON MODERNE · SOCAL 1950–"
        case "nycDusk":            return "BRIQUE PRÉ-GUERRE · 1890–1940"
        case "vancouverCoastal":   return "VERRE PACIFIQUE · POST-1980"
        case "sfMorning":          return "BÉTON FINANCIER · POST-1960"
        case "skyscraperCorridor": return "VERRE & ACIER · SCBD JAKARTA"
        case "beachResort":        return "PIERRE VOLCANIQUE · TRADITION BALINAISE"
        case "sacredSite":         return "PIERRE DE JAVA · TRADITION KRATON"
        case "colonialSquare":     return "COLONIAL NÉERLANDAIS · 1619–1942"
        default:                   return "DONNÉES OSM RÉELLES · METACITY"
        }
    }
}

private struct RevealStat: View {
    let label: String
    let value: String
    var accent: Color = Color.metacityPrimary

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label)
                .font(.system(size: 8, weight: .bold, design: .monospaced))
                .foregroundStyle(Color.white.opacity(0.38))
                .tracking(1.5)
            Text(value)
                .font(.system(size: 16, weight: .black, design: .monospaced))
                .foregroundStyle(accent)
        }
    }
}

// MARK: - City pin

private struct CityPinView: View {
    let city: CityEntry
    let isSelected: Bool
    let onTap: () -> Void

    var body: some View {
        Image(uiImage: CityMarkerRenderer.image(for: city))
            .resizable()
            .frame(width: 44, height: 52)
            .scaleEffect(isSelected ? 1.25 : 1.0)
            .elevation(isSelected ? .raised : .soft)
            .onTapGesture(perform: onTap)
            .animation(.spring(response: 0.3, dampingFraction: 0.7), value: isSelected)
            .accessibilityLabel(city.displayName)
            .accessibilityAddTraits(.isButton)
    }
}

// MARK: - District pin (map)

private struct DistrictPin: Identifiable {
    let city: CityEntry
    let district: DistrictEntry
    var id: String { district.id }
}

private struct DistrictPinView: View {
    let district: DistrictEntry
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            ZStack {
                Circle()
                    .fill(moodColor.opacity(0.88))
                    .frame(width: 26, height: 26)
                    .shadow(color: .black.opacity(0.30), radius: 2, y: 1)
                Image(systemName: "building.2.fill")
                    .font(.system(size: 9, weight: .semibold))
                    .foregroundStyle(.white)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(district.displayName)
        .accessibilityAddTraits(.isButton)
    }

    private var moodColor: Color {
        switch district.moodKey {
        case "skyscraperCorridor": return Color(red: 0.20, green: 0.50, blue: 0.90)
        case "colonialSquare":     return Color(red: 0.85, green: 0.55, blue: 0.20)
        case "residentialDusk":    return Color(red: 0.80, green: 0.40, blue: 0.20)
        case "parkDaylight":       return Color(red: 0.20, green: 0.65, blue: 0.30)
        case "coastalPark":        return Color(red: 0.15, green: 0.65, blue: 0.70)
        case "beachResort":        return Color(red: 0.85, green: 0.65, blue: 0.25)
        case "sacredSite":         return Color(red: 0.55, green: 0.42, blue: 0.30)
        case "highlandMorning":    return Color(red: 0.40, green: 0.65, blue: 0.55)
        case "parisianCore":       return Color(red: 0.62, green: 0.68, blue: 0.82)
        case "bordeauxWaterfront": return Color(red: 0.88, green: 0.64, blue: 0.28)
        case "rennesMedieval":     return Color(red: 0.50, green: 0.52, blue: 0.58)
        case "londonSilver":       return Color(red: 0.58, green: 0.62, blue: 0.72)
        case "madridAfternoon":    return Color(red: 0.92, green: 0.68, blue: 0.28)
        case "romanGoldenHour":    return Color(red: 0.88, green: 0.54, blue: 0.24)
        case "shibuyaNeon":        return Color(red: 0.10, green: 0.82, blue: 0.92)
        case "laSunset":           return Color(red: 0.96, green: 0.62, blue: 0.24)
        case "nycDusk":            return Color(red: 0.92, green: 0.56, blue: 0.18)
        case "vancouverCoastal":   return Color(red: 0.48, green: 0.72, blue: 0.90)
        case "sfMorning":          return Color(red: 0.90, green: 0.74, blue: 0.50)
        default:                   return Color.metacityPrimary
        }
    }
}

// MARK: - Venue map pin

private struct VenueMapPinView: View {
    let poi: CangguPOI
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            ZStack {
                Circle()
                    .fill(tierColor)
                    .frame(width: 24, height: 24)
                    .shadow(color: tierColor.opacity(0.55), radius: 3, y: 1)
                Image(systemName: poi.category.icon)
                    .font(.system(size: 9, weight: .bold))
                    .foregroundStyle(.white)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(poi.name) — open in 3D")
        .accessibilityAddTraits(.isButton)
    }

    private var tierColor: Color {
        poi.tier == .partner
            ? Color.metacityPrimary
            : Color(red: 0.95, green: 0.28, blue: 0.05)
    }
}

// MARK: - City map thumbnail (satellite cover image)

private struct CityMapThumbnailView: View {
    let city: CityEntry
    @State private var image: UIImage? = nil

    var body: some View {
        ZStack {
            if let img = image {
                Image(uiImage: img)
                    .resizable()
                    .scaledToFill()
                    .clipped()
            } else {
                // Placeholder gradient while snapshot loads
                LinearGradient(
                    colors: [
                        Color(UIColor(hex: city.markerColor) ?? .systemBlue).opacity(0.55),
                        Color.black.opacity(0.70)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
            }
            // Bottom gradient overlay so text on top is always readable
            LinearGradient(
                colors: [.clear, .black.opacity(0.55)],
                startPoint: .top,
                endPoint: .bottom
            )
        }
        .frame(height: 100)
        .clipShape(UnevenRoundedRectangle(
            topLeadingRadius: Radius.card,
            bottomLeadingRadius: 0,
            bottomTrailingRadius: 0,
            topTrailingRadius: Radius.card
        ))
        .task(id: city.id) {
            image = await CityThumbnailCache.shared.thumbnail(for: city)
        }
    }
}

// MARK: - City weather widget (compact live-data bar)

private struct CityWeatherWidget: View {
    let city: CityEntry
    @State private var weather: WeatherData? = nil

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: Spacing.sm) {
                if let w = weather {
                    let accent = Color(UIColor(hex: w.accentColorHex) ?? .systemBlue)
                    Image(systemName: w.sfSymbol)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(accent)
                    VStack(alignment: .leading, spacing: 0) {
                        HStack(spacing: 4) {
                            Text("\(Int(w.temperatureCelsius))°")
                                .font(.system(size: 15, weight: .black, design: .monospaced))
                                .foregroundStyle(Color.metacityTextPrimary)
                            Text("·")
                                .foregroundStyle(Color.metacityTextTertiary.opacity(0.40))
                            Text("ressenti \(Int(w.apparentTemperatureCelsius))°")
                                .font(.system(size: 11, design: .monospaced))
                                .foregroundStyle(Color.metacityTextSecondary)
                        }
                        Text(w.conditionLabel)
                            .font(.system(size: 10))
                            .foregroundStyle(Color.metacityTextTertiary)
                    }
                    Spacer(minLength: 4)
                    HStack(spacing: 10) {
                        HStack(spacing: 3) {
                            Image(systemName: "wind")
                                .font(.system(size: 9))
                            Text("\(Int(w.windSpeedKmh))km/h")
                                .font(.system(size: 9, design: .monospaced))
                        }
                        .foregroundStyle(Color.metacityTextSecondary)
                        HStack(spacing: 3) {
                            Image(systemName: "drop.fill")
                                .font(.system(size: 9))
                                .foregroundStyle(Color(red: 0.45, green: 0.70, blue: 1.0))
                            Text("\(w.humidity)%")
                                .font(.system(size: 9, design: .monospaced))
                                .foregroundStyle(Color.metacityTextSecondary)
                        }
                        HStack(spacing: 3) {
                            Image(systemName: "cloud.rain")
                                .font(.system(size: 9))
                            Text("\(w.precipitationMm, specifier: "%.0f")mm")
                                .font(.system(size: 9, design: .monospaced))
                        }
                        .foregroundStyle(Color.metacityTextSecondary)
                    }
                } else {
                    ProgressView()
                        .controlSize(.mini)
                        .tint(Color.metacityPrimary)
                    Text("Météo en cours…")
                        .font(.system(size: 10))
                        .foregroundStyle(Color.metacityTextTertiary)
                    Spacer()
                }
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, 9)
        }
        .background(Color.metacityPrimary.opacity(0.04))
        .task(id: city.id) {
            weather = await WeatherService.shared.weather(for: city)
        }
    }
}

// MARK: - City callout card (cityFocused — now shows district list inline)

// MARK: - Featured activities strip (inside CityCalloutCard)

private struct FeaturedActivitiesStrip: View {
    let activities: [ActivityEntry]

    private func icon(for category: ActivityCategory) -> String {
        switch category {
        case .panorama:           return "binoculars.fill"
        case .experienceRA:       return "arkit"
        case .immersionSensorielle: return "headphones"
        case .visiteGuidee:       return "map.fill"
        case .lifestyle:          return "sparkles"
        case .eat:                return "fork.knife"
        case .stay:               return "bed.double.fill"
        case .explore:            return "location.fill"
        case .nightlife:          return "moon.stars.fill"
        case .wellness:           return "heart.fill"
        case .shopping:           return "bag.fill"
        case .sport:              return "figure.run"
        }
    }

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: Spacing.sm) {
                ForEach(activities) { activity in
                    HStack(spacing: 6) {
                        Image(systemName: icon(for: activity.category))
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(Color.metacityPrimary)
                        Text(activity.name)
                            .font(.system(size: 11, weight: .medium, design: .default))
                            .foregroundStyle(Color.metacityTextPrimary)
                            .lineLimit(1)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Color.metacityPrimary.opacity(0.10), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                }
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, 10)
        }
    }
}

// MARK: - Top places strip (inside CityCalloutCard)

private struct TopPlacesStrip: View {
    let places: [PlaceEntry]

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: Spacing.sm) {
                ForEach(places) { place in
                    HStack(spacing: 6) {
                        Image(systemName: place.type.icon)
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(Color.metacityPrimary.opacity(0.80))
                        Text(place.name)
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(Color.metacityTextPrimary)
                            .lineLimit(1)
                        if let price = place.priceRange {
                            Text(price)
                                .font(.system(size: 9, weight: .semibold, design: .monospaced))
                                .foregroundStyle(Color.metacityTextTertiary)
                        }
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(Color.metacityPrimary.opacity(0.07))
                            .overlay(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .strokeBorder(Color.metacityPrimary.opacity(0.15), lineWidth: 0.5)
                            )
                    )
                }
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, 8)
        }
    }
}

// MARK: - City callout card

// MARK: - District info badge (districtExplore top-right)

private struct DistrictInfoBadge: View {
    let city: CityEntry
    let district: DistrictEntry

    @State private var districtData: District? = nil
    @State private var poiCount: Int = 0
    @State private var weather: WeatherData? = nil

    var body: some View {
        HStack(spacing: 6) {
            // District name + city
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 4) {
                    Text(district.displayName)
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(Color.metacityTextPrimary)
                        .lineLimit(1)
                    if district.dataBundled {
                        HStack(spacing: 2) {
                            Image(systemName: "cube.fill")
                                .font(.system(size: 6, weight: .bold))
                            Text("3D")
                                .font(.system(size: 7, weight: .black, design: .monospaced))
                        }
                        .foregroundStyle(Color.metacityNeonCyan)
                        .padding(.horizontal, 3)
                        .padding(.vertical, 1)
                        .background(Color.metacityNeonCyan.opacity(0.14), in: Capsule())
                    }
                }
                Text(city.displayName)
                    .font(.system(size: 8, design: .monospaced))
                    .foregroundStyle(Color.metacityTextSecondary)   // tertiary vanished on the bright 3D scene
                    .lineLimit(1)
            }

            Divider().frame(height: 20).opacity(0.3)

            // Weather chip
            if let w = weather {
                VStack(spacing: 1) {
                    Image(systemName: w.sfSymbol)
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Color(UIColor(hex: w.accentColorHex) ?? .systemBlue))
                    Text("\(Int(w.temperatureCelsius))°")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(Color.metacityTextPrimary)
                }
            }

            if let d = districtData, d.buildings.count > 0 {
                VStack(spacing: 1) {
                    Image(systemName: "building.2")
                        .font(.system(size: 10))
                        .foregroundStyle(Color.metacityTextSecondary)
                    Text("\(d.buildings.count)")
                        .font(.system(size: 8, weight: .bold, design: .monospaced))
                        .foregroundStyle(Color.metacityTextSecondary)
                }
            }

            if poiCount > 0 {
                VStack(spacing: 1) {
                    Image(systemName: "mappin.and.ellipse")
                        .font(.system(size: 10))
                        .foregroundStyle(Color.metacityNeonCyan)
                    Text("\(poiCount)")
                        .font(.system(size: 8, weight: .bold, design: .monospaced))
                        .foregroundStyle(Color.metacityNeonCyan)
                }
            }

            Divider().frame(height: 20).opacity(0.3)

            ShareLink(
                item: "Explore \(district.displayName) in MetaCity! metacityapp://district/\(district.id)",
                subject: Text(district.displayName),
                message: Text("\(district.displayName) · \(city.displayName)")
            ) {
                Image(systemName: "square.and.arrow.up")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(Color.metacityTextSecondary)
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .hudGlass(in: RoundedRectangle(cornerRadius: 14, style: .continuous), tint: 0.55)
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color.white.opacity(0.14), lineWidth: 1))
        .task(id: district.id) {
            districtData = District.load(named: district.id)
            poiCount = CangguPOICollection.load(for: district.id)?.pois.count ?? 0
            weather = await WeatherService.shared.weather(for: city)
        }
    }
}

// MARK: - Recently explored districts strip (world map)

private struct RecentDistrictsStrip: View {
    let ids: [String]
    let manifest: CityManifest
    let onSelect: (GlobalSearchResult) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("RÉCEMMENT EXPLORÉS")
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .foregroundStyle(Color.metacityTextTertiary)
                .tracking(1.0)
                .padding(.horizontal, Spacing.lg)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(ids, id: \.self) { id in
                        if let district = manifest.district(id: id),
                           let city = manifest.allCities.first(where: { $0.districts.contains(where: { $0.id == id }) }) {
                            Button {
                                onSelect(GlobalSearchResult(
                                    id: district.id,
                                    name: district.displayName,
                                    subtitle: city.displayName,
                                    icon: "building.2",
                                    kind: .district(district, city)
                                ))
                            } label: {
                                let poiCount = CangguPOICollection.load(for: district.id)?.pois.count ?? 0
                                VStack(alignment: .leading, spacing: 3) {
                                    HStack(spacing: 5) {
                                        Image(systemName: "building.2.fill")
                                            .font(.system(size: 9, weight: .semibold))
                                            .foregroundStyle(Color.metacityPrimary)
                                        Text(district.displayName)
                                            .font(.system(size: 11, weight: .bold))
                                            .foregroundStyle(Color.metacityTextPrimary)
                                    }
                                    HStack(spacing: 4) {
                                        Text(city.displayName)
                                            .font(.system(size: 9))
                                            .foregroundStyle(Color.metacityTextTertiary)
                                        if poiCount > 0 {
                                            HStack(spacing: 2) {
                                                Image(systemName: "mappin.and.ellipse")
                                                    .font(.system(size: 7))
                                                Text("\(poiCount)")
                                                    .font(.system(size: 8, weight: .semibold, design: .monospaced))
                                            }
                                            .foregroundStyle(Color.metacityNeonCyan.opacity(0.80))
                                        }
                                    }
                                }
                                .padding(.horizontal, 10)
                                .padding(.vertical, 8)
                                .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                                .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .strokeBorder(Color.metacityPrimary.opacity(0.18), lineWidth: 1))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(.horizontal, Spacing.lg)
                .padding(.bottom, 2)
            }
        }
    }
}

// MARK: - Vitrine cities quick-launch strip

private struct VitrineCitiesStrip: View {
    let cities: [CityEntry]
    let onSelect: (CityEntry) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                Image(systemName: "globe.europe.africa.fill")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(Color.metacityNeonCyan)
                Text("VILLES VEDETTES")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(Color.metacityTextSecondary)
                    .tracking(1.0)
                Text("\(cities.count)")
                    .font(.system(size: 8, weight: .bold, design: .monospaced))
                    .foregroundStyle(Color.metacityNeonCyan.opacity(0.70))
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2)
                    .background(Color.metacityNeonCyan.opacity(0.12), in: Capsule())
            }
            .padding(.horizontal, Spacing.lg)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(cities) { city in
                        let bundledCount = city.districts.filter(\.dataBundled).count
                        Button { onSelect(city) } label: {
                            VStack(alignment: .leading, spacing: 0) {
                                // Gradient slab header
                                ZStack(alignment: .bottomLeading) {
                                    LinearGradient(
                                        colors: [Color.metacityPrimary.opacity(0.65), Color.metacityNeonCyan.opacity(0.20)],
                                        startPoint: .topLeading, endPoint: .bottomTrailing
                                    )
                                    .frame(width: 86, height: 52)

                                    Image(systemName: "globe.asia.australia.fill")
                                        .font(.system(size: 32, weight: .ultraLight))
                                        .foregroundStyle(Color.white.opacity(0.10))
                                        .frame(width: 86, alignment: .trailing)
                                        .padding(.trailing, 4)

                                    if bundledCount > 0 {
                                        HStack(spacing: 2) {
                                            Image(systemName: "cube.fill")
                                                .font(.system(size: 6, weight: .bold))
                                            Text("3D")
                                                .font(.system(size: 7, weight: .bold, design: .monospaced))
                                        }
                                        .foregroundStyle(Color.metacityNeonCyan)
                                        .padding(.horizontal, 4)
                                        .padding(.vertical, 2)
                                        .background(Color.black.opacity(0.45), in: Capsule())
                                        .padding(4)
                                    }
                                }
                                .clipShape(UnevenRoundedRectangle(topLeadingRadius: 10, topTrailingRadius: 10))

                                VStack(alignment: .leading, spacing: 2) {
                                    Text(city.displayName)
                                        .font(.system(size: 10, weight: .bold))
                                        .foregroundStyle(Color.metacityTextPrimary)
                                        .lineLimit(1)
                                    if bundledCount > 0 {
                                        Text("\(bundledCount) \(bundledCount.frNoun("quartier"))")
                                            .font(.system(size: 8, design: .monospaced))
                                            .foregroundStyle(Color.metacityTextTertiary)
                                    }
                                }
                                .padding(.horizontal, 7)
                                .padding(.vertical, 5)
                            }
                            .frame(width: 86)
                            .background(Color.metacitySurface,
                                         in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                            .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous)
                                .strokeBorder(Color.metacityPrimary.opacity(0.20), lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, Spacing.lg)
                .padding(.bottom, 2)
            }
        }
    }
}

// MARK: - City trip banner

private struct CityTripBanner: View {
    let plan: TravelPlan

    private static let dateFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "d MMM"
        f.locale = Locale(identifier: "fr_FR")
        return f
    }()

    var body: some View {
        HStack(spacing: Spacing.sm) {
            Image(systemName: plan.isActive ? "airplane" : "calendar")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(plan.isActive ? Color.metacityNeonCyan : Color.metacityPrimary)
                .frame(width: 20)

            VStack(alignment: .leading, spacing: 1) {
                Text(plan.isActive ? "Voyage en cours" : "Prochain voyage")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(plan.isActive ? Color.metacityNeonCyan : Color.metacityPrimary)
                    .tracking(0.6)
                Text("\(plan.title)  ·  \(Self.dateFormatter.string(from: plan.startDate)) – \(Self.dateFormatter.string(from: plan.endDate))")
                    .font(.system(size: 10, weight: .medium))
                    .foregroundStyle(Color.metacityTextSecondary)
                    .lineLimit(1)
            }

            Spacer(minLength: 0)

            Text("\(plan.totalNights)n")
                .font(.system(size: 10, weight: .bold, design: .monospaced))
                .foregroundStyle(Color.metacityTextTertiary)
        }
        .padding(.horizontal, Spacing.md)
        .padding(.vertical, 8)
        .background((plan.isActive ? Color.metacityNeonCyan : Color.metacityPrimary).opacity(0.07))
    }
}

// MARK: - City callout card (cityFocused — now shows district list inline)

private struct CityCalloutCard: View {
    let city: CityEntry
    let onSelectDistrict: (DistrictEntry) -> Void
    let onEnterCity: () -> Void
    let onDismiss: () -> Void

    @State private var featuredActivities: [ActivityEntry] = []
    @State private var featuredPlaces: [PlaceEntry] = []
    @StateObject private var planStore = TravelPlanStore.shared
    @StateObject private var favStore = FavoritesStore.shared

    private var visitedDistrictIds: Set<String> { favStore.districtIds }

    private var cityPlan: TravelPlan? {
        planStore.plans.first(where: {
            $0.destinationId == city.id && ($0.isActive || $0.isUpcoming)
        })
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Satellite cover thumbnail
            ZStack(alignment: .bottomLeading) {
                CityMapThumbnailView(city: city)
                    .overlay(
                        LinearGradient(
                            colors: [Color.clear, Color.black.opacity(0.70)],
                            startPoint: .center, endPoint: .bottom
                        )
                        .allowsHitTesting(false)
                    )
                HStack(alignment: .bottom) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(city.displayName)
                            .font(.metacityTitle)
                            .foregroundStyle(.white)
                            .shadow(color: .black.opacity(0.45), radius: 3, y: 1)
                        Text(city.districts.isEmpty
                             ? "Données 3D en préparation"
                             : "\(city.districts.count) \(city.districts.count.frNoun("quartier")) en 3D")
                            .font(.system(size: 10, weight: .semibold, design: .monospaced))
                            .foregroundStyle(city.districts.isEmpty
                                             ? .white.opacity(0.70)
                                             : Color.metacityNeonCyan)
                            .tracking(0.5)
                    }
                    Spacer()
                    Button(action: onDismiss) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 22))
                            .foregroundStyle(.white.opacity(0.75))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Close")
                }
                .padding(Spacing.md)
            }

            // Quick stats bar
            let visitedInCity = city.districts.filter { visitedDistrictIds.contains($0.id) }.count
            HStack(spacing: 0) {
                cityStatPill(icon: "building.2", value: "\(city.districts.count)", label: "QUARTIERS", accent: Color.metacityNeonCyan)
                Divider().frame(height: 24)
                cityStatPill(
                    icon: "checkmark.seal.fill",
                    value: visitedInCity > 0 ? "\(visitedInCity)/\(city.districts.count)" : "0",
                    label: "EXPLORÉS",
                    accent: Color.metacitySuccess
                )
                Divider().frame(height: 24)
                cityStatPill(icon: "mappin.circle.fill", value: "\(featuredPlaces.isEmpty ? "·" : "\(featuredPlaces.count)+")", label: "LIEUX", accent: Color(red: 0.95, green: 0.72, blue: 0.30))
            }
            .padding(.vertical, 6)

            // Live weather strip
            CityWeatherWidget(city: city)
            Divider().padding(.horizontal, Spacing.md)

            // Active / upcoming trip banner
            if let plan = cityPlan {
                CityTripBanner(plan: plan)
                Divider().padding(.horizontal, Spacing.md)
            }

            // Featured activities strip (premium, up to 3)
            if !featuredActivities.isEmpty {
                FeaturedActivitiesStrip(activities: featuredActivities)
                Divider().padding(.horizontal, Spacing.md)
            }

            // Featured places strip (up to 3 isFeatured places from static JSON)
            if !featuredPlaces.isEmpty {
                TopPlacesStrip(places: featuredPlaces)
                Divider().padding(.horizontal, Spacing.md)
            }

            if city.districts.isEmpty {
                // No 3D data yet
                HStack {
                    Image(systemName: "clock")
                        .foregroundStyle(Color.metacityTextTertiary)
                    Text("3D disponible pour Jakarta, Bandung, Yogyakarta et Bali.")
                        .font(.metacityCaption)
                        .foregroundStyle(Color.metacityTextSecondary)
                }
                .padding(.horizontal, Spacing.md)
                .padding(.bottom, Spacing.md)
            } else {
                // District tiles — tap any to jump straight to 3D
                Divider().padding(.horizontal, Spacing.md)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 10) {
                        ForEach(city.districts) { district in
                            Button { onSelectDistrict(district) } label: {
                                let mood = moodColor(for: district)
                                let poiCount = CangguPOICollection.load(for: district.id)?.pois.count ?? 0
                                let isVisited = visitedDistrictIds.contains(district.id)
                                ZStack(alignment: .bottomLeading) {
                                    LinearGradient(
                                        colors: [mood.opacity(0.75), mood.opacity(0.22)],
                                        startPoint: .topLeading, endPoint: .bottomTrailing
                                    )
                                    .frame(width: 130, height: 76)
                                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))

                                    Image(systemName: "building.2.fill")
                                        .font(.system(size: 42, weight: .ultraLight))
                                        .foregroundStyle(Color.white.opacity(0.07))
                                        .frame(width: 130, height: 76, alignment: .trailing)
                                        .padding(.trailing, 6)

                                    // Top badges
                                    HStack(spacing: 4) {
                                        if isVisited {
                                            Text("VISITÉ")
                                                .font(.system(size: 6, weight: .bold, design: .monospaced))
                                                .foregroundStyle(Color.metacitySuccess)
                                                .padding(.horizontal, 4).padding(.vertical, 1)
                                                .background(Color.black.opacity(0.35), in: Capsule())
                                        }
                                        Spacer()
                                        FavoriteButton(id: district.id, kind: .district)
                                            .font(.system(size: 11))
                                    }
                                    .padding(6)
                                    .frame(width: 130, height: 76, alignment: .top)

                                    // Bottom content
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(district.displayName)
                                            .font(.system(size: 11, weight: .bold))
                                            .foregroundStyle(.white)
                                            .lineLimit(1)
                                        HStack(spacing: 4) {
                                            HStack(spacing: 2) {
                                                Image(systemName: "cube.fill")
                                                    .font(.system(size: 6, weight: .bold))
                                                Text("3D")
                                                    .font(.system(size: 7, weight: .black, design: .monospaced))
                                            }
                                            .foregroundStyle(Color.metacityNeonCyan)
                                            if poiCount > 0 {
                                                HStack(spacing: 2) {
                                                    Image(systemName: "mappin.circle.fill")
                                                        .font(.system(size: 6))
                                                    Text("\(poiCount)")
                                                        .font(.system(size: 7, weight: .semibold, design: .monospaced))
                                                }
                                                .foregroundStyle(Color.white.opacity(0.70))
                                            }
                                        }
                                    }
                                    .padding(7)
                                }
                                .shadow(color: mood.opacity(0.30), radius: 6, y: 3)
                            }
                            .buttonStyle(PressableScaleStyle())
                        }
                    }
                    .padding(.horizontal, Spacing.md)
                    .padding(.vertical, 10)
                }

                // "Voir tous" zooms in so district pins are visible
                Button(action: onEnterCity) {
                    HStack {
                        Image(systemName: "map.fill")
                            .font(.system(size: 12))
                        Text("Zoom sur les quartiers")
                            .font(.metacityCaption.weight(.semibold))
                    }
                    .foregroundStyle(Color.metacityPrimary)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .background(Color.metacityPrimary.opacity(0.08))
                }
                .buttonStyle(.plain)
            }
        }
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                .strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.28), Color.metacityPrimary.opacity(0.20)],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    ),
                    lineWidth: 1
                )
        )
        .shadow(color: .black.opacity(0.28), radius: 20, y: 8)
        .task(id: city.id) {
            // Load up to 3 premium activities for this city (city-level file + per-district files).
            var all = CityActivities.load(for: city.id)
            for district in city.districts {
                let extra = CityActivities.load(for: district.id.lowercased())
                let seen = Set(all.map(\.id))
                all += extra.filter { !seen.contains($0.id) }
            }
            featuredActivities = Array(all.filter { $0.tier == .premium }.prefix(3))
            // Load top 3 featured places from static bundle (no network needed).
            featuredPlaces = Array(CityPlaces.load(for: city.id).filter(\.isFeatured).prefix(3))
        }
    }

    private func cityStatPill(icon: String, value: String, label: String, accent: Color) -> some View {
        VStack(spacing: 2) {
            HStack(spacing: 3) {
                Image(systemName: icon)
                    .font(.system(size: 10, weight: .semibold))
                Text(value)
                    .font(.system(size: 13, weight: .bold, design: .monospaced))
            }
            .foregroundStyle(accent)
            Text(label)
                .font(.system(size: 8, weight: .bold, design: .monospaced))
                .foregroundStyle(Color.metacityTextTertiary)
                .tracking(0.8)
        }
        .frame(maxWidth: .infinity)
    }

    private func moodColor(for district: DistrictEntry) -> Color {
        switch district.moodKey {
        case "skyscraperCorridor": return Color(red: 0.20, green: 0.50, blue: 0.90)
        case "colonialSquare":     return Color(red: 0.85, green: 0.55, blue: 0.20)
        case "residentialDusk":    return Color(red: 0.80, green: 0.40, blue: 0.20)
        case "parkDaylight":       return Color(red: 0.20, green: 0.65, blue: 0.30)
        case "coastalPark":        return Color(red: 0.15, green: 0.65, blue: 0.70)
        case "beachResort":        return Color(red: 0.85, green: 0.65, blue: 0.25)
        case "sacredSite":         return Color(red: 0.55, green: 0.42, blue: 0.30)
        case "highlandMorning":    return Color(red: 0.40, green: 0.65, blue: 0.55)
        case "parisianCore":       return Color(red: 0.62, green: 0.68, blue: 0.82)
        case "bordeauxWaterfront": return Color(red: 0.88, green: 0.64, blue: 0.28)
        case "rennesMedieval":     return Color(red: 0.50, green: 0.52, blue: 0.58)
        case "londonSilver":       return Color(red: 0.58, green: 0.62, blue: 0.72)
        case "madridAfternoon":    return Color(red: 0.92, green: 0.68, blue: 0.28)
        case "romanGoldenHour":    return Color(red: 0.88, green: 0.54, blue: 0.24)
        case "shibuyaNeon":        return Color(red: 0.10, green: 0.82, blue: 0.92)
        case "laSunset":           return Color(red: 0.96, green: 0.62, blue: 0.24)
        case "nycDusk":            return Color(red: 0.92, green: 0.56, blue: 0.18)
        case "vancouverCoastal":   return Color(red: 0.48, green: 0.72, blue: 0.90)
        case "sfMorning":          return Color(red: 0.90, green: 0.74, blue: 0.50)
        default:                   return Color.metacityPrimary
        }
    }
}

// MARK: - HUD Building card (futuristic doc style)

private struct HUDBuildingCard: View {
    let building: BuildingFootprint
    let onDismiss: () -> Void
    let onOrbit: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Tag strip: style icon + label + era + dismiss
            HStack(spacing: 6) {
                Image(systemName: building.style.icon)
                    .font(.system(size: 9, weight: .semibold))
                    .foregroundStyle(accentColor)
                Text(building.style.displayName.uppercased())
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(accentColor)
                    .tracking(1.2)
                Text("·")
                    .font(.system(size: 9, weight: .light, design: .monospaced))
                    .foregroundStyle(Color.white.opacity(0.30))
                Text(architectureEra)
                    .font(.system(size: 8, weight: .medium, design: .monospaced))
                    .foregroundStyle(Color.white.opacity(0.50))
                    .tracking(0.6)
                Spacer()
                Button(action: onDismiss) {
                    Image(systemName: "xmark")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(Color.metacityTextTertiary)
                        .frame(width: 20, height: 20)
                        .background(Color.white.opacity(0.08), in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Close")
            }
            .padding(.horizontal, 14)
            .padding(.top, 10)
            .padding(.bottom, 5)

            // Building name
            Text(building.name ?? building.style.displayName)
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(.white)
                .lineLimit(1)
                .padding(.horizontal, 14)

            // Material / style description line
            Text(styleDescription)
                .font(.system(size: 10, weight: .regular, design: .default))
                .foregroundStyle(Color.white.opacity(0.52))
                .lineLimit(1)
                .padding(.horizontal, 14)
                .padding(.top, 3)

            // Data grid
            HStack(spacing: 0) {
                dataCell(label: "HAUTEUR", value: building.isHeightEstimated
                         ? "~\(Int(building.heightMeters))m" : "\(Int(building.heightMeters))m")
                dataDivider
                dataCell(label: "STATUT", value: building.isHeightEstimated ? "ESTIMÉ" : "RÉEL")
                dataDivider
                dataCell(label: "OSM ID", value: String(building.osmID.prefix(8)))
            }
            .padding(.vertical, 8)
            .padding(.horizontal, 14)

            // Return to overview
            Divider()
                .padding(.horizontal, 14)
            Button(action: onOrbit) {
                HStack(spacing: 6) {
                    Image(systemName: "map.fill")
                        .font(.system(size: 11, weight: .semibold))
                    Text("VUE QUARTIER")
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .tracking(1.0)
                }
                .foregroundStyle(accentColor)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 10)
                .background(accentColor.opacity(0.08))
            }
            .buttonStyle(.plain)
        }
        .background {
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(Color.black.opacity(0.80))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(.ultraThinMaterial.opacity(0.22))
                )
        }
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.20), accentColor.opacity(0.40)],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    ),
                    lineWidth: 1
                )
        )
        .overlay(alignment: .topLeading) {
            Path { p in
                p.move(to: CGPoint(x: 0, y: 16))
                p.addLine(to: CGPoint(x: 0, y: 0))
                p.addLine(to: CGPoint(x: 16, y: 0))
            }
            .stroke(accentColor, lineWidth: 1.5)
            .frame(width: 16, height: 16)
            .padding(6)
        }
        .overlay(alignment: .bottomTrailing) {
            Path { p in
                p.move(to: CGPoint(x: 16, y: 0))
                p.addLine(to: CGPoint(x: 16, y: 16))
                p.addLine(to: CGPoint(x: 0, y: 16))
            }
            .stroke(accentColor.opacity(0.60), lineWidth: 1.5)
            .frame(width: 16, height: 16)
            .padding(6)
        }
        .shadow(color: accentColor.opacity(0.28), radius: 24, y: 8)
    }

    private var accentColor: Color {
        switch building.style {
        case .modernGlass:         return Color(red: 0.35, green: 0.75, blue: 1.0)
        case .modernConcrete:      return Color(red: 0.60, green: 0.65, blue: 0.70)
        case .colonial:            return Color(red: 0.95, green: 0.72, blue: 0.38)
        case .government:          return Color(red: 0.80, green: 0.80, blue: 0.88)
        case .religious:           return Color(red: 0.90, green: 0.85, blue: 0.40)
        case .balinese:            return Color(red: 0.90, green: 0.60, blue: 0.32)
        case .javanese:            return Color(red: 0.75, green: 0.55, blue: 0.30)
        case .haussmannien:        return Color(red: 0.92, green: 0.88, blue: 0.72)
        case .medieval:            return Color(red: 0.80, green: 0.72, blue: 0.58)
        case .bordelaisClassical:  return Color(red: 0.95, green: 0.80, blue: 0.42)
        case .londonBrick:         return Color(red: 0.76, green: 0.60, blue: 0.42)
        case .madrileño:           return Color(red: 0.88, green: 0.78, blue: 0.42)
        case .romanOchre:          return Color(red: 0.78, green: 0.58, blue: 0.32)
        case .nycBrick:            return Color(red: 0.72, green: 0.38, blue: 0.28)
        case .laStucco:            return Color(red: 0.92, green: 0.80, blue: 0.52)
        }
    }

    private var architectureEra: String {
        switch building.style {
        case .modernGlass:         return "XXe–XXIe"
        case .modernConcrete:      return "1950–2000"
        case .colonial:            return "1880–1942"
        case .government:          return "CIVIC"
        case .religious:           return "PATRIMOINE"
        case .balinese:            return "VERNACULAIRE"
        case .javanese:            return "VERNACULAIRE"
        case .haussmannien:        return "1853–1927"
        case .medieval:            return "XIe–XVe"
        case .bordelaisClassical:  return "XVIIe–XIXe"
        case .londonBrick:         return "1714–1914"
        case .madrileño:           return "1860–1930"
        case .romanOchre:          return "Ier–XVIIe"
        case .nycBrick:            return "1880–1940"
        case .laStucco:            return "1900–1960"
        }
    }

    private var styleDescription: String {
        switch building.style {
        case .modernGlass:         return "Rideau de verre · PBR clearcoat 0.28"
        case .modernConcrete:      return "Béton armé · voiles préfabriqués"
        case .colonial:            return "Enduit chaux · stijl colonial néerlandais"
        case .government:          return "Architecture civique · pierre de taille"
        case .religious:           return "Architecture sacrée · dôme / campanile"
        case .balinese:            return "Tuf volcanique · pierre de Paras"
        case .javanese:            return "Bois de teck · joglo traditionnel"
        case .haussmannien:        return "Calcaire lutetian · balcons Second Empire"
        case .medieval:            return "Granit breton · colombages plâtre"
        case .bordelaisClassical:  return "Calcaire à astéries · toiture canal"
        case .londonBrick:         return "London stock brick · ardoise galloise"
        case .madrileño:           return "Calcaire / grès Madrid · azotea plate"
        case .romanOchre:          return "Tuf / brique romaine · tuiles coppo"
        case .nycBrick:            return "Brique d'argile cuite · ardoise NY"
        case .laStucco:            return "Stuc Mission · tuile barrel espagnole"
        }
    }

    @ViewBuilder
    private func dataCell(label: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label)
                .font(.system(size: 7, weight: .semibold, design: .monospaced))
                .foregroundStyle(Color.white.opacity(0.40))
                .tracking(0.8)
            Text(value)
                .font(.system(size: 11, weight: .bold, design: .monospaced))
                .foregroundStyle(.white)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var dataDivider: some View {
        Rectangle()
            .fill(Color.white.opacity(0.10))
            .frame(width: 1, height: 28)
            .padding(.horizontal, 4)
    }
}

// MARK: - HUD Venue card (futuristic POI doc)

private struct HUDVenueCard: View {
    let poi: CangguPOI
    let onDismiss: () -> Void

    @StateObject private var planStore = TravelPlanStore.shared
    @StateObject private var favStore = FavoritesStore.shared
    @State private var addedToTrip = false
    @State private var savedPulse = false

    private var activePlan: TravelPlan? {
        planStore.plans.first(where: { $0.isActive || $0.isUpcoming })
    }

    private func addToTrip() {
        guard let plan = activePlan, let day = plan.days.first else { return }
        let item = TravelItem(
            kind: .place,
            name: poi.name,
            subtitle: poi.category.displayName,
            placeId: poi.id
        )
        planStore.addItem(item, toPlanId: plan.id, dayId: day.id)
        withAnimation(.spring(response: 0.3)) { addedToTrip = true }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
            withAnimation { addedToTrip = false }
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Tag strip
            HStack(spacing: 6) {
                // Category chip
                HStack(spacing: 4) {
                    Image(systemName: poi.category.icon)
                        .font(.system(size: 8, weight: .bold))
                    Text(poi.category.displayName.uppercased())
                        .font(.system(size: 8, weight: .bold, design: .monospaced))
                        .tracking(1.0)
                }
                .foregroundStyle(tierAccent)
                .padding(.horizontal, 7)
                .padding(.vertical, 3)
                .background(tierAccent.opacity(0.14), in: Capsule())
                .overlay(Capsule().strokeBorder(tierAccent.opacity(0.30), lineWidth: 1))

                if poi.tier == .featured {
                    HStack(spacing: 3) {
                        Image(systemName: "mappin.circle.fill")
                            .font(.system(size: 7))
                        Text("FEATURED")
                            .font(.system(size: 7, weight: .bold, design: .monospaced))
                            .tracking(0.8)
                    }
                    .foregroundStyle(tierAccent.opacity(0.90))
                    .padding(.horizontal, 6)
                    .padding(.vertical, 3)
                    .background(tierAccent.opacity(0.10), in: Capsule())
                }

                Spacer()

                // Coordinate badge
                HStack(spacing: 2) {
                    Image(systemName: "location.fill")
                        .font(.system(size: 7))
                    Text(String(format: "%.3f°", poi.latitude))
                        .font(.system(size: 7, design: .monospaced))
                }
                .foregroundStyle(Color.white.opacity(0.30))

                Button(action: onDismiss) {
                    Image(systemName: "xmark")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(Color.metacityTextTertiary)
                        .frame(width: 22, height: 22)
                        .background(Color.white.opacity(0.08), in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Close")
            }
            .padding(.horizontal, 14)
            .padding(.top, 10)
            .padding(.bottom, 6)

            // Name
            Text(poi.name)
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(.white)
                .lineLimit(1)
                .padding(.horizontal, 14)

            // Description
            Text(poi.description)
                .font(.system(size: 11))
                .foregroundStyle(Color.white.opacity(0.60))
                .lineLimit(2)
                .padding(.horizontal, 14)
                .padding(.top, 4)
                .padding(.bottom, 10)

            // Add to trip + partner link
            HStack(spacing: 0) {
                if activePlan != nil {
                    Button(action: addToTrip) {
                        HStack(spacing: 5) {
                            Image(systemName: addedToTrip ? "checkmark" : "plus.circle")
                                .font(.system(size: 11))
                            Text(addedToTrip ? "AJOUTÉ" : "TRIP")
                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                .tracking(0.5)
                        }
                        .foregroundStyle(addedToTrip ? Color.metacityNeonCyan : Color.white.opacity(0.70))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background((addedToTrip ? Color.metacityNeonCyan : Color.white).opacity(0.08))
                    }
                    .buttonStyle(.plain)
                }

                // Save to favorites
                let isFav = favStore.poiIds.contains(poi.id)
                Button {
                    withAnimation(.spring(response: 0.25)) {
                        favStore.toggle(.poi, poi.id)
                        if !isFav { savedPulse = true }
                    }
                    if !isFav {
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                            withAnimation { savedPulse = false }
                        }
                    }
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: isFav ? "bookmark.fill" : "bookmark")
                            .font(.system(size: 11))
                            .scaleEffect(savedPulse ? 1.3 : 1.0)
                        Text(isFav ? "SAUVÉ" : "SAUVER")
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .tracking(0.5)
                    }
                    .foregroundStyle(isFav ? Color(red: 1.0, green: 0.80, blue: 0.20) : Color.white.opacity(0.70))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 9)
                    .background((isFav ? Color(red: 1.0, green: 0.80, blue: 0.20) : Color.white).opacity(0.08))
                }
                .buttonStyle(.plain)

                if let url = poi.partnerURL, let dest = URL(string: url) {
                    Link(destination: dest) {
                        HStack(spacing: 5) {
                            Image(systemName: "safari")
                                .font(.system(size: 11))
                            Text("WEB")
                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                .tracking(0.5)
                        }
                        .foregroundStyle(tierAccent)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background(tierAccent.opacity(0.10))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .background {
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(Color.black.opacity(0.80))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(.ultraThinMaterial.opacity(0.22))
                )
        }
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.20), tierAccent.opacity(0.40)],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    ),
                    lineWidth: 1
                )
        )
        .overlay(alignment: .topLeading) {
            Path { p in
                p.move(to: CGPoint(x: 0, y: 16))
                p.addLine(to: CGPoint(x: 0, y: 0))
                p.addLine(to: CGPoint(x: 16, y: 0))
            }
            .stroke(tierAccent, lineWidth: 1.5)
            .frame(width: 16, height: 16)
            .padding(6)
        }
        .overlay(alignment: .bottomTrailing) {
            Path { p in
                p.move(to: CGPoint(x: 16, y: 0))
                p.addLine(to: CGPoint(x: 16, y: 16))
                p.addLine(to: CGPoint(x: 0, y: 16))
            }
            .stroke(tierAccent.opacity(0.60), lineWidth: 1.5)
            .frame(width: 16, height: 16)
            .padding(6)
        }
        .shadow(color: tierAccent.opacity(0.30), radius: 24, y: 8)
    }

    private var tierAccent: Color {
        switch poi.tier {
        case .standard: return Color(red: 0.95, green: 0.75, blue: 0.20)
        case .featured: return Color(red: 0.20, green: 0.82, blue: 0.65)
        case .partner:  return Color.metacityPrimary
        }
    }
}

// MARK: - District search bar (Liquid Glass style)

private struct DistrictSearchBar: View {
    @Binding var query: String
    @FocusState private var isFocused: Bool

    var body: some View {
        HStack(spacing: Spacing.sm) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 14, weight: .medium))
                .foregroundStyle(.white.opacity(isFocused ? 0.9 : 0.55))

            TextField("", text: $query, prompt: Text("Rechercher un bâtiment ou lieu…")
                .font(.system(size: 14))
                .foregroundStyle(.white.opacity(0.45))
            )
            .font(.system(size: 14, weight: .regular))
            .foregroundStyle(.white)
            .autocorrectionDisabled()
            .focused($isFocused)
            .submitLabel(.search)

            if !query.isEmpty {
                Button {
                    query = ""
                    isFocused = false
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 14))
                        .foregroundStyle(.white.opacity(0.55))
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
                .transition(.opacity.combined(with: .scale))
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background {
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(.ultraThinMaterial)
                .overlay(
                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                        .strokeBorder(
                            isFocused
                                ? Color.metacityPrimary.opacity(0.6)
                                : Color.white.opacity(0.15),
                            lineWidth: 1
                        )
                )
        }
        .animation(.easeInOut(duration: 0.2), value: isFocused)
        .animation(.easeInOut(duration: 0.15), value: query.isEmpty)
    }
}

private struct DistrictSearchDropdown: View {
    let results: [DistrictSearchResult]
    let onSelect: (DistrictSearchResult) -> Void

    var body: some View {
        VStack(spacing: 0) {
            if results.isEmpty {
                VStack(spacing: 6) {
                    HStack(spacing: 6) {
                        Image(systemName: "magnifyingglass")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(.white.opacity(0.30))
                        Text("Aucun résultat trouvé")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(.white.opacity(0.45))
                    }
                    Text("Essayez Shibuya, Canggu, Ginza…")
                        .font(.system(size: 10, design: .monospaced))
                        .foregroundStyle(.white.opacity(0.25))
                        .tracking(0.3)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, Spacing.md)
                .padding(.horizontal, Spacing.md)
            } else {
                ForEach(Array(results.enumerated()), id: \.element.id) { idx, result in
                    if idx > 0 {
                        Divider()
                            .background(Color.white.opacity(0.10))
                            .padding(.leading, 44)
                    }
                    Button { onSelect(result) } label: {
                        HStack(spacing: Spacing.sm) {
                            ZStack {
                                Circle()
                                    .fill(iconColor(for: result).opacity(0.18))
                                    .frame(width: 28, height: 28)
                                Image(systemName: iconName(for: result))
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundStyle(iconColor(for: result))
                            }
                            VStack(alignment: .leading, spacing: 1) {
                                Text(result.name)
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundStyle(.white)
                                    .lineLimit(1)
                                if let sub = result.subtitle {
                                    Text(sub)
                                        .font(.system(size: 10, design: .monospaced))
                                        .foregroundStyle(.white.opacity(0.45))
                                        .lineLimit(1)
                                }
                            }
                            Spacer()
                            Image(systemName: "arrow.up.left")
                                .font(.system(size: 10))
                                .foregroundStyle(.white.opacity(0.30))
                        }
                        .padding(.vertical, 9)
                        .padding(.horizontal, Spacing.md)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(PressableScaleStyle())
                }
            }
        }
        .background {
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(.ultraThinMaterial)
                .overlay(
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.12), lineWidth: 1)
                )
        }
        .transition(.opacity.combined(with: .move(edge: .top)))
        .animation(.easeInOut(duration: 0.18), value: results.count)
    }

    private func iconName(for result: DistrictSearchResult) -> String {
        switch result.kind {
        case .building: return "cube.fill"
        // "mappin" is already a solid glyph; "mappin.fill" is not an SF Symbol and rendered nothing.
        case .poi: return "mappin"
        }
    }

    private func iconColor(for result: DistrictSearchResult) -> Color {
        switch result.kind {
        case .building: return Color.metacityPrimary
        case .poi: return Color.orange
        }
    }
}

// MARK: - District mini-map widget

/// Interactive MapKit overview that floats bottom-right in the district explore view.
/// Shows satellite imagery of the district extent with a glowing anchor dot.
/// Hides automatically when a VenueCard or BuildingInfoCard is visible.
private struct DistrictMiniMapView: View {
    let district: DistrictEntry
    var activePreset: ViewPreset = .overview
    var onPresetChange: ((ViewPreset) -> Void)? = nil
    var onPOISelected: ((String) -> Void)? = nil

    @State private var camera: MapCameraPosition
    @State private var pulse: CGFloat = 0
    @State private var isExpanded: Bool = true   // open by default so presets are immediately visible

    init(district: DistrictEntry,
         activePreset: ViewPreset = .overview,
         onPresetChange: ((ViewPreset) -> Void)? = nil,
         onPOISelected: ((String) -> Void)? = nil) {
        self.district = district
        self.activePreset = activePreset
        self.onPresetChange = onPresetChange
        self.onPOISelected = onPOISelected
        let b = district.boundingBox
        let latSpan = b.north - b.south
        let lonSpan = b.east  - b.west
        let avgLat  = (b.north + b.south) / 2
        let metersLat = 111_320.0
        let metersLon = metersLat * cos(avgLat * .pi / 180)
        let span  = max(latSpan * metersLat, lonSpan * metersLon)
        let dist  = max(span * 1.5, 700)
        _camera = State(initialValue: .camera(
            MapCamera(centerCoordinate: district.anchor.clLocationCoordinate,
                      distance: dist, heading: 0, pitch: 0)
        ))
    }

    var body: some View {
        VStack(spacing: 0) {
            // Top info bar: district name + mood label + expand toggle
            HStack(spacing: 5) {
                Circle()
                    .fill(accentColor)
                    .frame(width: 4, height: 4)
                Text(district.displayName.uppercased())
                    .font(.system(size: 7.5, weight: .bold, design: .monospaced))
                    .foregroundStyle(accentColor)
                    .tracking(1.0)
                    .lineLimit(1)
                if district.dataBundled {
                    HStack(spacing: 2) {
                        Image(systemName: "cube.fill")
                            .font(.system(size: 5.5, weight: .bold))
                        Text("3D")
                            .font(.system(size: 6, weight: .black, design: .monospaced))
                    }
                    .foregroundStyle(Color.metacityNeonCyan)
                    .padding(.horizontal, 3)
                    .padding(.vertical, 1)
                    .background(Color.metacityNeonCyan.opacity(0.15), in: Capsule())
                }
                if let poiCount = CangguPOICollection.load(for: district.id)?.pois.count, poiCount > 0 {
                    HStack(spacing: 2) {
                        Image(systemName: "mappin.circle.fill")
                            .font(.system(size: 5.5))
                        Text("\(poiCount)")
                            .font(.system(size: 6, weight: .bold, design: .monospaced))
                    }
                    .foregroundStyle(Color.white.opacity(0.55))
                    .padding(.horizontal, 3)
                    .padding(.vertical, 1)
                    .background(Color.white.opacity(0.08), in: Capsule())
                }
                Spacer()
                Text(moodLabel)
                    .font(.system(size: 7, weight: .medium, design: .monospaced))
                    .foregroundStyle(Color.white.opacity(0.45))
                    .tracking(0.8)
                Image(systemName: isExpanded ? "chevron.down" : "chevron.up")
                    .font(.system(size: 6.5, weight: .bold))
                    .foregroundStyle(accentColor.opacity(0.60))
            }
            .padding(.horizontal, 9)
            .padding(.vertical, 5)
            .background(Color.black.opacity(0.78))
            .contentShape(Rectangle())
            .onTapGesture {
                withAnimation(.spring(response: 0.35, dampingFraction: 0.70)) {
                    isExpanded.toggle()
                }
            }

            // Body: POI list in POI mode, satellite map otherwise
            if activePreset == .focus {
                MiniPOIListView(
                    districtId: district.id,
                    accentColor: accentColor,
                    onPOISelected: onPOISelected
                )
                .frame(height: isExpanded ? 210 : 155)
            } else {
                Map(position: $camera) {
                    Annotation("", coordinate: district.anchor.clLocationCoordinate, anchor: .center) {
                        ZStack {
                            Circle()
                                .stroke(accentColor.opacity(0.35 * (1 - pulse)), lineWidth: 1.5)
                                .frame(width: 22 + pulse * 14, height: 22 + pulse * 14)
                            Circle()
                                .fill(accentColor.opacity(0.20))
                                .frame(width: 18, height: 18)
                            Circle()
                                .fill(accentColor)
                                .frame(width: 7, height: 7)
                                .shadow(color: accentColor, radius: 5)
                        }
                    }
                }
                .mapStyle(.hybrid(elevation: .flat, pointsOfInterest: .excludingAll))
                .frame(height: isExpanded ? 210 : 155)
                .disabled(true)
            }

            // View preset chips — always visible (no expand required)
            HStack(spacing: 6) {
                ForEach(ViewPreset.allCases, id: \.self) { preset in
                    let isActive = preset == activePreset
                    Button {
                        onPresetChange?(preset)
                    } label: {
                        HStack(spacing: 3) {
                            Image(systemName: preset.icon)
                                .font(.system(size: 6, weight: .semibold))
                            Text(preset.label)
                                .font(.system(size: 7, weight: .bold, design: .monospaced))
                                .tracking(0.6)
                        }
                        .foregroundStyle(isActive ? Color.black : accentColor.opacity(0.70))
                        .padding(.horizontal, 6)
                        .padding(.vertical, 3.5)
                        .background(
                            Capsule()
                                .fill(isActive ? accentColor : accentColor.opacity(0.12))
                        )
                        .overlay(
                            Capsule()
                                .strokeBorder(accentColor.opacity(isActive ? 0 : 0.30), lineWidth: 0.8)
                        )
                    }
                    .buttonStyle(.plain)
                }
                Spacer()
            }
            .padding(.horizontal, 9)
            .padding(.vertical, 6)
            .background(Color.black.opacity(0.82))

            // Bottom GPS bar
            VStack(spacing: 2) {
                HStack(spacing: 4) {
                    Text("LAT")
                        .font(.system(size: 6.5, weight: .bold, design: .monospaced))
                        .foregroundStyle(accentColor.opacity(0.72))
                    Spacer()
                    Text(String(format: "%.4f°", district.anchor.latitude))
                        .font(.system(size: 7, weight: .regular, design: .monospaced))
                        .foregroundStyle(Color.white.opacity(0.62))
                }
                HStack(spacing: 4) {
                    Text("LON")
                        .font(.system(size: 6.5, weight: .bold, design: .monospaced))
                        .foregroundStyle(Color.white.opacity(0.32))
                    Spacer()
                    Text(String(format: "%.4f°", district.anchor.longitude))
                        .font(.system(size: 7, weight: .regular, design: .monospaced))
                        .foregroundStyle(Color.white.opacity(0.62))
                }
            }
            .padding(.horizontal, 9)
            .padding(.vertical, 5)
            .background(Color.black.opacity(0.78))
        }
        .frame(width: 256)
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(
                    LinearGradient(
                        colors: [accentColor.opacity(0.80), accentColor.opacity(0.30)],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    ),
                    lineWidth: 1.2
                )
        }
        .shadow(color: accentColor.opacity(0.38), radius: 20, y: 5)
        .shadow(color: .black.opacity(0.55), radius: 18, y: 7)
        .onAppear {
            withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) {
                pulse = 1.0
            }
        }
    }

    private var moodLabel: String {
        switch district.moodKey {
        case "shibuyaNeon":        return "NEON"
        case "nycDusk":            return "DUSK"
        case "parisianCore":       return "PARIS"
        case "bordeauxWaterfront": return "BORDEAUX"
        case "rennesMedieval":     return "MÉDIÉVAL"
        case "londonSilver":       return "LONDON"
        case "madridAfternoon":    return "MADRID"
        case "romanGoldenHour":    return "ROME"
        case "laSunset":           return "LA"
        case "vancouverCoastal":   return "PACIFIC"
        case "sfMorning":          return "SF"
        case "beachResort":        return "BALI"
        case "sacredSite":         return "TEMPLE"
        case "skyscraperCorridor": return "SKYLINE"
        case "colonialSquare":     return "COLONIAL"
        case "highlandMorning":    return "BANDUNG"
        case "residentialDusk":    return "JAKARTA"
        case "parkDaylight":       return "MENTENG"
        case "coastalPark":        return "ANCOL"
        default:                   return "URBAN"
        }
    }

    private var accentColor: Color {
        switch district.moodKey {
        case "shibuyaNeon":        return Color(red: 0.00, green: 0.95, blue: 0.82)
        case "nycDusk":            return Color(red: 0.68, green: 0.48, blue: 0.98)
        case "parisianCore":       return Color(red: 0.92, green: 0.80, blue: 0.44)
        case "bordeauxWaterfront": return Color(red: 0.95, green: 0.56, blue: 0.22)
        case "rennesMedieval":     return Color(red: 0.58, green: 0.72, blue: 0.86)
        case "londonSilver":       return Color(red: 0.68, green: 0.74, blue: 0.84)
        case "madridAfternoon":    return Color(red: 0.98, green: 0.70, blue: 0.18)
        case "romanGoldenHour":    return Color(red: 0.98, green: 0.52, blue: 0.20)
        case "laSunset":           return Color(red: 1.00, green: 0.56, blue: 0.22)
        case "vancouverCoastal":   return Color(red: 0.22, green: 0.76, blue: 0.90)
        case "sfMorning":          return Color(red: 0.96, green: 0.78, blue: 0.38)
        case "beachResort":        return Color(red: 0.22, green: 0.92, blue: 0.74)
        case "sacredSite":         return Color(red: 0.88, green: 0.66, blue: 0.30)
        case "highlandMorning":    return Color(red: 0.48, green: 0.80, blue: 0.96)
        case "residentialDusk":    return Color(red: 0.95, green: 0.62, blue: 0.32)
        case "parkDaylight":       return Color(red: 0.40, green: 0.88, blue: 0.46)
        case "coastalPark":        return Color(red: 0.22, green: 0.80, blue: 0.88)
        case "colonialSquare":     return Color(red: 0.90, green: 0.74, blue: 0.42)
        default:                   return Color.metacityNeonCyan
        }
    }
}

// MARK: - Mini POI list (shown inside the mini-map widget when POI preset is active)

/// Compact scrollable list of district POIs shown in place of the satellite map when the user
/// activates the POI preset. Tapping a row calls `onPOISelected` → camera fly + HUDVenueCard.
private struct MiniPOIListView: View {
    let districtId: String
    let accentColor: Color
    var onPOISelected: ((String) -> Void)?

    @State private var flashedId: String? = nil

    private var pois: [CangguPOI] {
        CangguPOICollection.load(for: districtId)?.pois ?? []
    }

    var body: some View {
        ScrollView(.vertical, showsIndicators: false) {
            LazyVStack(spacing: 0) {
                ForEach(pois) { poi in
                    Button {
                        withAnimation(.easeOut(duration: 0.12)) { flashedId = poi.id }
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.28) {
                            withAnimation(.easeOut(duration: 0.20)) { flashedId = nil }
                        }
                        onPOISelected?(poi.id)
                    } label: {
                        HStack(spacing: 8) {
                            // Icon with tier indicator
                            ZStack(alignment: .topTrailing) {
                                Image(systemName: poi.tier == .featured
                                      ? "mappin.circle.fill" : "mappin.circle")
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundStyle(poi.tier == .featured
                                                     ? accentColor : accentColor.opacity(0.52))
                                    .frame(width: 20)
                                if poi.tier == .featured {
                                    Image(systemName: "star.fill")
                                        .font(.system(size: 5))
                                        .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                                        .offset(x: 2, y: -2)
                                }
                            }

                            VStack(alignment: .leading, spacing: 1) {
                                Text(poi.name)
                                    .font(.system(size: 9, weight: .semibold, design: .default))
                                    .foregroundStyle(Color.white.opacity(0.92))
                                    .lineLimit(1)
                                Text(poi.category.displayName.uppercased())
                                    .font(.system(size: 7, weight: .medium, design: .monospaced))
                                    .foregroundStyle(accentColor.opacity(0.56))
                                    .tracking(0.5)
                            }

                            Spacer(minLength: 0)

                            FavoriteButton(id: poi.id, kind: .poi)
                                .scaleEffect(0.82)

                            Image(systemName: "chevron.right")
                                .font(.system(size: 7, weight: .semibold))
                                .foregroundStyle(accentColor.opacity(0.35))
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 7)
                        .background(
                            flashedId == poi.id
                                ? accentColor.opacity(0.18)
                                : Color.white.opacity(0.03)
                        )
                    }
                    .buttonStyle(.plain)

                    if poi.id != pois.last?.id {
                        Divider()
                            .background(accentColor.opacity(0.10))
                            .padding(.horizontal, 10)
                    }
                }
            }
        }
        .background(Color.black.opacity(0.70))
        .overlay(alignment: .top) {
            if pois.isEmpty {
                Text("Aucun POI disponible")
                    .font(.system(size: 9, weight: .medium, design: .monospaced))
                    .foregroundStyle(Color.white.opacity(0.35))
                    .padding(.top, 20)
            }
        }
    }
}

// MARK: - HUD glass

private extension View {
    /// Dark glass for HUD chips floating over the 3D scene. The scene is always daytime now, so a bare
    /// `.ultraThinMaterial` blurs to a pale grey and the accent-blue / white HUD text drops to ~2:1
    /// contrast. A navy tint under the blur keeps the chip dark whatever is behind it.
    func hudGlass<S: InsettableShape>(in shape: S, tint: Double = 0.62) -> some View {
        background {
            ZStack {
                shape.fill(.ultraThinMaterial)
                shape.fill(Color.metacityHUDBackground.opacity(tint))
            }
        }
    }
}

// MARK: - Drone cockpit overlay

/// Full-screen heads-up display shown while `activeViewPreset == .drone`.
/// Hides when any other preset is active. Shows ALT / HDG / SPD telemetry and a back button.
private struct DroneCockpitOverlay: View {
    let altitude: Float
    let heading: Float
    let speed: Float
    let onExit: () -> Void

    var body: some View {
        // Transparent VStack — only the individual HUD chips have material backgrounds.
        // The 3D scene is fully visible through the Spacer in the middle.
        VStack(spacing: 0) {
            // ── Top row: back button + DRONE badge ──────────────────────────
            HStack {
                Button(action: onExit) {
                    HStack(spacing: 6) {
                        Image(systemName: "arrow.left")
                            .font(.system(size: 13, weight: .semibold))
                        Text("OVERVIEW")
                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                            .tracking(1.2)
                    }
                    .foregroundStyle(Color.metacityPrimary)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .hudGlass(in: Capsule(), tint: 0.78)
                    .overlay(Capsule().strokeBorder(Color.metacityPrimary.opacity(0.55), lineWidth: 0.75))
                }
                Spacer()
                Text("◈ DRONE")
                    .font(.system(size: 10, weight: .black, design: .monospaced))
                    .tracking(2)
                    .foregroundStyle(Color.metacityPrimary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .hudGlass(in: RoundedRectangle(cornerRadius: 4), tint: 0.78)
                    .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(Color.metacityPrimary.opacity(0.65), lineWidth: 0.75))
            }
            .padding(.horizontal, 20)
            .padding(.top, 56)

            Spacer() // 3D scene fully visible through here

            // ── Bottom telemetry strip ───────────────────────────────────────
            HStack(spacing: 0) {
                telemetryCell(label: "ALT", value: String(format: "%.0f m", altitude))
                divider
                telemetryCell(label: "HDG", value: String(format: "%03.0f°", heading))
                divider
                telemetryCell(label: "SPD", value: String(format: "%.0f m/s", speed))
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: 320)
            .hudGlass(in: RoundedRectangle(cornerRadius: 10), tint: 0.78)
            .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(Color.metacityPrimary.opacity(0.55), lineWidth: 0.75))
            .padding(.bottom, 52)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func telemetryCell(label: String, value: String) -> some View {
        VStack(spacing: 2) {
            Text(label)
                .font(.system(size: 9, weight: .semibold, design: .monospaced))
                .tracking(1.4)
                .foregroundStyle(Color.white.opacity(0.62))
            Text(value)
                .font(.system(size: 18, weight: .bold, design: .monospaced))
                .foregroundStyle(Color.metacityPrimary)
                .contentTransition(.numericText())
                .animation(.easeOut(duration: 0.15), value: value)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
    }

    private var divider: some View {
        Rectangle()
            .fill(Color.metacityPrimary.opacity(0.2))
            .frame(width: 0.5, height: 32)
    }
}

// MARK: - HUD scan-line effect

/// Sweeping translucent cyan stripe that crosses the district HUD header left→right every 3.5s.
/// Drawn via `TimelineView` at 20fps so it's animated without burning GPU time at 60fps.
private struct ScanLineView: View {
    var body: some View {
        TimelineView(.periodic(from: .now, by: 1.0 / 20.0)) { tl in
            GeometryReader { geo in
                let period: Double = 3.5
                let t    = CGFloat(tl.date.timeIntervalSinceReferenceDate
                                        .truncatingRemainder(dividingBy: period) / period)
                let barW = geo.size.width * 0.28
                let x    = t * (geo.size.width + barW) - barW
                LinearGradient(
                    colors: [.clear,
                             Color(red: 0.20, green: 0.88, blue: 1.00).opacity(0.16),
                             .clear],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                .frame(width: barW, height: geo.size.height)
                .offset(x: x)
            }
        }
        .allowsHitTesting(false)
        .clipped()
    }
}

// MARK: - Global search dropdown

private struct GlobalSearchDropdown: View {
    /// Zero-latency city matches from the first character typed.
    let instantCities: [GlobalSearchResult]
    /// District matches from the first character — up to 5.
    let districtResults: [GlobalSearchResult]
    /// Building + POI matches from 2+ characters — up to 8.
    let placeResults: [GlobalSearchResult]
    /// Places and activities from the city catalog — up to 6.
    let catalogResults: [GlobalSearchResult]
    let worldSuggestions: [WorldCitySuggestion]
    let onSelect: (GlobalSearchResult) -> Void
    let onSelectSuggestion: (WorldCitySuggestion) -> Void

    private var hasContent: Bool {
        !instantCities.isEmpty || !districtResults.isEmpty || !placeResults.isEmpty || !catalogResults.isEmpty
            || !worldSuggestions.isEmpty
    }

    var body: some View {
        ScrollView(.vertical, showsIndicators: false) {
        VStack(spacing: 0) {
            // Result count summary bar
            let total = instantCities.count + districtResults.count + placeResults.count + catalogResults.count
                + worldSuggestions.count
            if total > 0 {
                HStack {
                    Text("\(total) résultat\(total > 1 ? "s" : "")")
                        .font(.system(size: 9, design: .monospaced))
                        .foregroundStyle(Color.white.opacity(0.35))
                    Spacer()
                }
                .padding(.horizontal, 14)
                .padding(.top, 8)
                .padding(.bottom, 2)
            }
            // VILLES 3D — city results from first character, zero latency
            if !instantCities.isEmpty {
                sectionHeader("VILLES 3D", icon: "globe.europe.africa.fill", accent: Color(red: 0.20, green: 0.82, blue: 0.65), count: instantCities.count)
                ForEach(instantCities) { result in
                    Button { onSelect(result) } label: { instantCityRow(result) }
                        .buttonStyle(.plain)
                    if result.id != instantCities.last?.id {
                        hairline
                    }
                }
                if !districtResults.isEmpty || !placeResults.isEmpty || !catalogResults.isEmpty || !worldSuggestions.isEmpty { hairline }
            }

            // QUARTIERS — district matches from first character
            if !districtResults.isEmpty {
                sectionHeader("QUARTIERS", icon: "map.fill", accent: Color.metacityNeonCyan, count: districtResults.count)
                ForEach(districtResults) { result in
                    Button { onSelect(result) } label: { resultRow(result) }
                        .buttonStyle(.plain)
                    if result.id != districtResults.last?.id { hairline }
                }
                if !placeResults.isEmpty || !catalogResults.isEmpty || !worldSuggestions.isEmpty { hairline }
            }

            // LIEUX — building + POI matches from 2+ characters
            if !placeResults.isEmpty {
                sectionHeader("LIEUX & POI", icon: "building.fill", accent: Color(red: 0.95, green: 0.72, blue: 0.30), count: placeResults.count)
                ForEach(placeResults) { result in
                    Button { onSelect(result) } label: { resultRow(result) }
                        .buttonStyle(.plain)
                    if result.id != placeResults.last?.id { hairline }
                }
                if !catalogResults.isEmpty || !worldSuggestions.isEmpty { hairline }
            }

            if !catalogResults.isEmpty {
                sectionHeader("ADRESSES & ACTIVITÉS", icon: "mappin.circle.fill", accent: Color.metacityPrimary, count: catalogResults.count)
                ForEach(catalogResults) { result in
                    Button { onSelect(result) } label: { resultRow(result) }
                        .buttonStyle(.plain)
                    if result.id != catalogResults.last?.id { hairline }
                }
                if !worldSuggestions.isEmpty { hairline }
            }

            // VILLES DU MONDE — MKLocalSearchCompleter (2 chars + 180ms)
            if !worldSuggestions.isEmpty {
                sectionHeader("VILLES DU MONDE", icon: "globe", accent: Color.metacityTextTertiary, count: worldSuggestions.count)
                ForEach(worldSuggestions) { suggestion in
                    if suggestion.isVitrine {
                        Button { onSelectSuggestion(suggestion) } label: { worldSuggestionRow(suggestion) }
                            .buttonStyle(.plain)
                    } else {
                        worldSuggestionRow(suggestion).opacity(0.55)
                    }
                    if suggestion.id != worldSuggestions.last?.id { hairline }
                }
            }
        }
        }  // end ScrollView
        .frame(maxHeight: 360)
        .background {
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .fill(Color.black.opacity(0.82))
                .overlay(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .fill(.ultraThinMaterial.opacity(0.18))
                )
        }
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .strokeBorder(Color.metacityNeonCyan.opacity(0.22), lineWidth: 1)
        )
        .shadow(color: Color.metacityNeonCyan.opacity(0.08), radius: 18, y: 6)
        .shadow(color: .black.opacity(0.30), radius: 12, y: 4)
        .transition(.opacity.combined(with: .move(edge: .top)))
    }

    private var hairline: some View {
        Rectangle()
            .fill(Color.white.opacity(0.07))
            .frame(height: 0.5)
            .padding(.horizontal, 14)
    }

    @ViewBuilder
    private func resultRow(_ result: GlobalSearchResult) -> some View {
        HStack(spacing: 10) {
            ZStack {
                Circle()
                    .fill(iconColor(for: result).opacity(0.18))
                    .frame(width: 28, height: 28)
                Image(systemName: result.icon)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(iconColor(for: result))
            }
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 5) {
                    Text(result.name)
                        .font(.system(size: 13, weight: .medium))
                        .foregroundStyle(Color.white.opacity(0.92))
                        .lineLimit(1)
                    // 3D badge for district results
                    if case .district(let d, _) = result.kind, d.dataBundled {
                        Text("3D")
                            .font(.system(size: 8, weight: .bold, design: .monospaced))
                            .foregroundStyle(Color.metacityNeonCyan)
                            .padding(.horizontal, 4)
                            .padding(.vertical, 2)
                            .background(Color.metacityNeonCyan.opacity(0.14), in: Capsule())
                    }
                }
                Text(result.subtitle)
                    .font(.system(size: 10))
                    .foregroundStyle(Color.white.opacity(0.45))
                    .lineLimit(1)
            }
            Spacer(minLength: 0)
            Image(systemName: "arrow.right")
                .font(.system(size: 9, weight: .semibold))
                .foregroundStyle(iconColor(for: result).opacity(0.60))
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .contentShape(Rectangle())
    }

    @ViewBuilder
    private func worldSuggestionRow(_ suggestion: WorldCitySuggestion) -> some View {
        HStack(spacing: 10) {
            Image(systemName: "mappin.and.ellipse")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(suggestion.isVitrine ? Color.metacityNeonCyan : Color.white.opacity(0.40))
                .frame(width: 22)
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 5) {
                    Text(suggestion.title)
                        .font(.system(size: 13, weight: .medium))
                        .foregroundStyle(Color.white.opacity(0.92))
                        .lineLimit(1)
                    if suggestion.isVitrine {
                        Text("3D")
                            .font(.system(size: 8, weight: .bold, design: .monospaced))
                            .foregroundStyle(Color.metacityNeonCyan)
                            .padding(.horizontal, 5)
                            .padding(.vertical, 2)
                            .background(Color.metacityNeonCyan.opacity(0.14), in: Capsule())
                    }
                }
                Text(suggestion.isVitrine ? suggestion.subtitle : "Bientôt disponible en 3D")
                    .font(.system(size: 10))
                    .foregroundStyle(Color.white.opacity(0.40))
                    .lineLimit(1)
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 9)
        .contentShape(Rectangle())
    }

    private func iconColor(for result: GlobalSearchResult) -> Color {
        switch result.kind {
        case .city:     return Color(red: 0.20, green: 0.82, blue: 0.65)
        case .district: return Color.metacityNeonCyan
        case .building: return Color(red: 0.95, green: 0.72, blue: 0.30)
        case .poi:      return Color(red: 0.95, green: 0.38, blue: 0.20)
        case .catalog:  return Color.metacityPrimary
        }
    }

    @ViewBuilder
    private func sectionHeader(_ title: String, icon: String, accent: Color, count: Int? = nil) -> some View {
        HStack(spacing: 6) {
            Image(systemName: icon)
                .font(.system(size: 9, weight: .bold))
                .foregroundStyle(accent.opacity(0.80))
            Text(title)
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .foregroundStyle(accent.opacity(0.80))
                .tracking(1.2)
            Spacer()
            if let n = count {
                Text("\(n)")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(accent.opacity(0.55))
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(accent.opacity(0.12), in: Capsule())
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 5)
        .background(Color.white.opacity(0.04))
    }

    @ViewBuilder
    private func instantCityRow(_ result: GlobalSearchResult) -> some View {
        let cityEntry = CityManifest.shared.city(id: result.id)
        let districtCount = cityEntry?.districts.count ?? 0
        let isFirst = result.id == instantCities.first?.id
        let accentGreen = Color(red: 0.20, green: 0.82, blue: 0.65)

        HStack(spacing: 10) {
            ZStack {
                Circle()
                    .fill(accentGreen.opacity(0.14))
                    .frame(width: 28, height: 28)
                Image(systemName: result.icon)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(accentGreen)
            }
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 5) {
                    Text(result.name)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(Color.white.opacity(0.95))
                        .lineLimit(1)
                    if isFirst {
                        HStack(spacing: 3) {
                            Image(systemName: "flame.fill")
                                .font(.system(size: 7, weight: .bold))
                            Text("TENDANCE")
                                .font(.system(size: 7, weight: .bold, design: .monospaced))
                                .tracking(0.5)
                        }
                        .foregroundStyle(Color(red: 1.0, green: 0.55, blue: 0.20))
                        .padding(.horizontal, 5)
                        .padding(.vertical, 2)
                        .background(Color(red: 1.0, green: 0.55, blue: 0.20).opacity(0.16), in: Capsule())
                    }
                }
                HStack(spacing: 6) {
                    Text(result.subtitle)
                        .font(.system(size: 10))
                        .foregroundStyle(Color.white.opacity(0.40))
                        .lineLimit(1)
                    if districtCount > 0 {
                        Text("·")
                            .foregroundStyle(Color.white.opacity(0.20))
                        HStack(spacing: 2) {
                            Image(systemName: "building.2")
                                .font(.system(size: 8))
                            Text("\(districtCount) \(districtCount.frNoun("quartier"))")
                                .font(.system(size: 9, design: .monospaced))
                        }
                        .foregroundStyle(accentGreen.opacity(0.70))
                    }
                }
            }
            Spacer(minLength: 0)
            Image(systemName: "arrow.right")
                .font(.system(size: 9, weight: .semibold))
                .foregroundStyle(accentGreen.opacity(0.60))
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 9)
        .contentShape(Rectangle())
    }
}

// MARK: - Featured POI quick-access strip

private struct FeaturedPOIStrip: View {
    let districtId: String
    let pois: [CangguPOI]
    let onSelect: (CangguPOI) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 5) {
                Image(systemName: "mappin.circle.fill")
                    .font(.system(size: 9, weight: .bold))
                    .foregroundStyle(Color.metacityNeonCyan)
                Text("POI RÉCENTS")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(Color.metacityTextSecondary)
                    .tracking(1.0)
            }
            .padding(.horizontal, Spacing.lg)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(pois, id: \.id) { poi in
                        Button { onSelect(poi) } label: {
                            HStack(spacing: 5) {
                                Image(systemName: poi.category.icon)
                                    .font(.system(size: 11, weight: .semibold))
                                    .foregroundStyle(Color.metacityNeonCyan)
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(poi.name)
                                        .font(.system(size: 10, weight: .bold))
                                        .foregroundStyle(Color.metacityTextPrimary)
                                        .lineLimit(1)
                                    Text(poi.category.displayName.uppercased())
                                        .font(.system(size: 7, weight: .semibold, design: .monospaced))
                                        .foregroundStyle(Color.metacityTextTertiary)
                                        .tracking(0.4)
                                }
                                Image(systemName: "arrow.up.right")
                                    .font(.system(size: 8))
                                    .foregroundStyle(Color.metacityTextTertiary)
                            }
                            .padding(.horizontal, 10)
                            .padding(.vertical, 7)
                            .background(Color.metacityNeonCyan.opacity(0.08), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .strokeBorder(Color.metacityNeonCyan.opacity(0.20), lineWidth: 1)
                            )
                        }
                        .buttonStyle(PressableScaleStyle())
                    }
                }
                .padding(.horizontal, Spacing.lg)
            }
        }
    }
}

#Preview {
    DiscoverView(viewModel: DiscoverViewModel())
}
