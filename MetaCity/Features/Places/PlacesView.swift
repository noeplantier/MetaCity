import MapKit
import SwiftUI

struct PlacesView: View {
    @ObservedObject var viewModel: PlacesViewModel
    @ObservedObject var discoverViewModel: DiscoverViewModel
    @Binding var selectedTab: AppTab
    @State private var selectedPlace: PlaceEntry? = nil
    @State private var showMap = false

    var body: some View {
        NavigationStack {
            ZStack {
                Color.metacityBackground.ignoresSafeArea()
                VStack(spacing: 0) {
                    typeFilterBar
                    if !viewModel.presentDistrictIds.isEmpty {
                        districtFilterBar
                    }
                    if !viewModel.searchText.isEmpty || viewModel.selectedType != nil
                        || viewModel.selectedDistrictId != nil {
                        placesResultBar
                    }
                    Divider().background(Color.metacityBorder)
                    if showMap {
                        placesMap
                    } else {
                        placesList
                    }
                }
            }
            .navigationTitle(discoverViewModel.focusedCity.map { "\($0.displayName)" } ?? "Places")
            .navigationBarTitleDisplayMode(.large)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { showMap.toggle() }
                    } label: {
                        Image(systemName: showMap ? "list.bullet" : "map")
                            .font(.subheadline)
                            .foregroundStyle(Color.metacityPrimary)
                    }
                }
            }
            .sheet(item: $selectedPlace) { place in
                PlaceDetailView(
                    place: place,
                    discoverViewModel: discoverViewModel,
                    selectedTab: $selectedTab
                )
            }
            .searchable(text: $viewModel.searchText, prompt: "Rechercher un lieu…")
            .task(id: discoverViewModel.focusedCity?.id) {
                if let city = discoverViewModel.focusedCity {
                    await viewModel.refreshLivePlaces(for: city)
                }
            }
        }
    }

    // MARK: - Map view

    private var placesMap: some View {
        Map(initialPosition: mapPosition) {
            ForEach(viewModel.filteredPlaces) { place in
                Annotation(place.name, coordinate: place.coordinate.clLocationCoordinate) {
                    Button { selectedPlace = place } label: {
                        ZStack {
                            Circle()
                                .fill(place.isFeatured ? Color.metacityPrimary : Color.metacitySurface)
                                .frame(width: 32, height: 32)
                                .shadow(color: .black.opacity(0.3), radius: 3, y: 1)
                            Image(systemName: place.type.icon)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(place.isFeatured ? .white : Color.metacityTextSecondary)
                        }
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .mapStyle(.imagery(elevation: .flat))
        .ignoresSafeArea(edges: .bottom)
    }

    private var mapPosition: MapCameraPosition {
        if let city = discoverViewModel.focusedCity {
            return .region(MKCoordinateRegion(
                center: city.anchor.clLocationCoordinate,
                latitudinalMeters: city.mapZoomRadius * 2,
                longitudinalMeters: city.mapZoomRadius * 2
            ))
        }
        return .automatic
    }

    private var districtFilterBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                // "All" chip
                let allActive = viewModel.selectedDistrictId == nil
                Button { viewModel.selectedDistrictId = nil } label: {
                    Text("Tous")
                        .font(.caption.weight(allActive ? .semibold : .regular))
                        .foregroundStyle(allActive ? Color.white : Color.metacityTextSecondary)
                        .padding(.horizontal, 11)
                        .padding(.vertical, 5)
                        .background(allActive ? Color.metacitySecondary : Color.metacitySurface, in: Capsule())
                        .overlay(Capsule().strokeBorder(Color.metacityBorder, lineWidth: allActive ? 0 : 1))
                }
                .buttonStyle(.plain)
                .animation(.easeInOut(duration: 0.14), value: allActive)

                ForEach(viewModel.presentDistrictIds, id: \.self) { districtId in
                    let isActive = viewModel.selectedDistrictId == districtId
                    let district = CityManifest.shared.district(id: districtId)
                    let name = district?.displayName ?? districtId
                    let is3D = district?.dataBundled == true
                    let chipColor: Color = is3D ? Color.metacityNeonCyan : Color.metacityPrimary
                    Button { viewModel.selectedDistrictId = isActive ? nil : districtId } label: {
                        HStack(spacing: 4) {
                            Image(systemName: is3D ? "cube.fill" : "building.2")
                                .font(.system(size: 9, weight: .semibold))
                            Text(name)
                                .font(.caption.weight(isActive ? .semibold : .regular))
                            if is3D {
                                Text("3D")
                                    .font(.system(size: 6, weight: .black, design: .monospaced))
                                    .padding(.horizontal, 3)
                                    .padding(.vertical, 1)
                                    .background(isActive ? Color.white.opacity(0.20) : chipColor.opacity(0.15), in: Capsule())
                            }
                        }
                        .foregroundStyle(isActive ? Color.black.opacity(0.85) : (is3D ? chipColor.opacity(0.85) : Color.metacityTextSecondary))
                        .padding(.horizontal, 11)
                        .padding(.vertical, 5)
                        .background(isActive ? chipColor : Color.metacitySurface, in: Capsule())
                        .overlay(Capsule().strokeBorder(isActive ? chipColor.opacity(0) : chipColor.opacity(0.28), lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                    .animation(.easeInOut(duration: 0.14), value: isActive)
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.vertical, 6)
        }
    }

    private var placesResultBar: some View {
        HStack {
            let count = viewModel.filteredPlaces.count
            Text("\(count) lieu\(count == 1 ? "" : "x")")
                .font(.system(size: 11, weight: .semibold, design: .monospaced))
                .foregroundStyle(Color(red: 0.95, green: 0.72, blue: 0.30))
            Spacer()
            if !viewModel.searchText.isEmpty {
                Button {
                    viewModel.searchText = ""
                    viewModel.selectedType = nil
                    viewModel.selectedDistrictId = nil
                } label: {
                    HStack(spacing: 3) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 10))
                        Text("Effacer")
                            .font(.system(size: 10, weight: .semibold))
                    }
                    .foregroundStyle(Color.metacityTextSecondary)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.metacitySurface, in: Capsule())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, Spacing.lg)
        .padding(.vertical, 5)
    }

    private var typeFilterBar: some View {
        let allPlaces = viewModel.places
        return ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                PlaceTypeChip(
                    label: "Tout",
                    icon: "square.grid.2x2.fill",
                    isSelected: viewModel.selectedType == nil,
                    count: allPlaces.count
                ) {
                    viewModel.selectedType = nil
                }
                ForEach(viewModel.presentTypes) { type in
                    let typeCount = allPlaces.filter { $0.type == type }.count
                    PlaceTypeChip(
                        label: type.displayName,
                        icon: type.icon,
                        isSelected: viewModel.selectedType == type,
                        accent: placeTypeColor(type),
                        count: typeCount
                    ) {
                        viewModel.selectedType = (viewModel.selectedType == type) ? nil : type
                    }
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.vertical, Spacing.sm)
        }
    }

    private func placeTypeColor(_ type: PlaceType) -> Color {
        switch type {
        case .beach:        return .teal
        case .mountain:     return .blue
        case .cultural:     return .purple
        case .culinary:     return Color(red: 0.9, green: 0.5, blue: 0.1)
        case .religious:    return .yellow
        case .nature:       return .green
        case .nightlife:    return .indigo
        case .heritage:     return Color(red: 0.6, green: 0.4, blue: 0.2)
        case .neighborhood: return Color.metacityPrimary
        case .wellness:     return Color(red: 0.3, green: 0.8, blue: 0.6)
        case .shopping:     return Color(red: 0.8, green: 0.3, blue: 0.7)
        }
    }

    private var placesList: some View {
        Group {
            if viewModel.filteredPlaces.isEmpty {
                emptyState
            } else {
                ScrollView {
                    LazyVStack(spacing: Spacing.sm) {
                        let featured = viewModel.filteredPlaces.filter(\.isFeatured)
                        // Hero banner — only the #1 featured place, no type/district filter active
                        if viewModel.selectedType == nil && viewModel.selectedDistrictId == nil,
                           let hero = featured.first {
                            FeaturedPlaceHero(place: hero) { selectedPlace = hero }
                                .padding(.horizontal, Spacing.lg)
                                .padding(.top, Spacing.md)
                                .padding(.bottom, Spacing.xs)
                        }
                        if !featured.isEmpty {
                            sectionHeader("INCONTOURNABLES · \(featured.count) lieux")
                            ForEach(Array(featured.enumerated()), id: \.element.id) { idx, place in
                                PlaceCard(place: place, rank: idx < 3 ? idx + 1 : nil) { selectedPlace = place }
                                    .padding(.horizontal, Spacing.lg)
                            }
                        }
                        let rest = viewModel.filteredPlaces.filter { !$0.isFeatured }
                        if !rest.isEmpty {
                            sectionHeader(featured.isEmpty ? "TOUS LES LIEUX · \(rest.count)" : "À EXPLORER · \(rest.count)")
                            ForEach(rest) { place in
                                PlaceCard(place: place, rank: nil) { selectedPlace = place }
                                    .padding(.horizontal, Spacing.lg)
                            }
                        }
                    }
                    .padding(.vertical, Spacing.md)
                    .padding(.bottom, Spacing.xl)
                }
            }
        }
    }

    private func sectionHeader(_ title: String) -> some View {
        let isFeatured = title.hasPrefix("INCONTOURNABLES")
        let isExplore = title.hasPrefix("À EXPLORER")
        let accent: Color = isFeatured ? Color.metacityWarning : (isExplore ? Color.metacityPrimary : Color.metacityTextSecondary)
        let icon: String = isFeatured ? "star.fill" : (isExplore ? "compass.drawing" : "list.bullet")
        return HStack(spacing: 5) {
            Image(systemName: icon)
                .font(.system(size: 9, weight: .bold))
                .foregroundStyle(accent)
            Text(title)
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .foregroundStyle(accent.opacity(0.85))
                .tracking(0.6)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Spacing.lg)
        .padding(.top, Spacing.md)
        .padding(.bottom, Spacing.xs)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(accent.opacity(0.12))
                .frame(height: 1)
                .padding(.horizontal, Spacing.lg)
        }
    }

    private var emptyState: some View {
        VStack(spacing: Spacing.md) {
            Spacer()
            Image(systemName: "map.fill")
                .font(.system(size: 42))
                .foregroundStyle(Color.metacityTextTertiary)
            Text("No places yet")
                .font(.headline)
                .foregroundStyle(Color.metacityTextSecondary)
            Text("Explore a city in Discover to load its places.")
                .font(.footnote)
                .foregroundStyle(Color.metacityTextTertiary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, Spacing.xl)
            Spacer()
        }
        .frame(maxWidth: .infinity)
    }
}

// MARK: - Type filter chip

private struct PlaceTypeChip: View {
    let label: String
    let icon: String
    let isSelected: Bool
    var accent: Color = Color.metacityPrimary
    var count: Int = 0
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 5) {
                Image(systemName: icon).font(.caption.weight(.semibold))
                Text(label).font(.caption.weight(isSelected ? .semibold : .regular))
                if count > 0 {
                    Text("\(count)")
                        .font(.system(size: 8, weight: .bold, design: .monospaced))
                        .foregroundStyle(isSelected ? Color.white.opacity(0.75) : Color.metacityTextTertiary)
                        .padding(.horizontal, 4)
                        .padding(.vertical, 1)
                        .background(
                            isSelected ? Color.white.opacity(0.20) : Color.metacitySurface,
                            in: Capsule()
                        )
                }
            }
            .foregroundStyle(isSelected ? Color.white : Color.metacityTextSecondary)
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(Capsule().fill(isSelected ? accent : Color.metacitySurface))
            .overlay(Capsule().strokeBorder(isSelected ? accent.opacity(0) : Color.metacityBorder, lineWidth: 1))
        }
        .buttonStyle(.plain)
        .animation(.easeInOut(duration: 0.18), value: isSelected)
    }
}

// MARK: - Place card

private struct PlaceCard: View {
    let place: PlaceEntry
    var rank: Int? = nil
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            HStack(spacing: 0) {
                // Type-colored left accent stripe
                RoundedRectangle(cornerRadius: 1.5)
                    .fill(rank != nil ? Color.metacityWarning : placeColor)
                    .frame(width: 3)
                    .padding(.vertical, Spacing.sm)
                    .padding(.leading, Spacing.sm)

                HStack(alignment: .top, spacing: Spacing.md) {
                    ZStack {
                        RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                            .fill(placeColor.opacity(0.16))
                            .frame(width: 44, height: 44)
                        Image(systemName: place.type.icon)
                            .font(.system(size: 20, weight: .semibold))
                            .foregroundStyle(placeColor)
                    }

                    VStack(alignment: .leading, spacing: 4) {
                        HStack(alignment: .firstTextBaseline, spacing: 6) {
                            Text(place.name)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(Color.metacityTextPrimary)
                            if let r = rank {
                                Text("#\(r)")
                                    .font(.system(size: 9, weight: .black, design: .monospaced))
                                    .foregroundStyle(Color.metacityWarning)
                                    .padding(.horizontal, 5)
                                    .padding(.vertical, 2)
                                    .background(Color.metacityWarning.opacity(0.14), in: Capsule())
                            } else if place.isFeatured {
                                Image(systemName: "star.fill")
                                    .font(.system(size: 9))
                                    .foregroundStyle(Color.metacityWarning)
                            }
                            Spacer(minLength: 4)
                            // Price range badge
                            if let pr = place.priceRange, !pr.isEmpty {
                                Text(pr)
                                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                                    .foregroundStyle(Color.metacitySuccess)
                                    .padding(.horizontal, 5)
                                    .padding(.vertical, 2)
                                    .background(Color.metacitySuccess.opacity(0.12), in: Capsule())
                            }
                            FavoriteButton(id: place.id, kind: .place)
                        }
                        // Subtitle: type + first highlight tag
                        HStack(spacing: 6) {
                            HStack(spacing: 3) {
                                Image(systemName: place.type.icon)
                                    .font(.system(size: 8))
                                Text(place.type.displayName.uppercased())
                                    .font(.system(size: 8, weight: .semibold, design: .monospaced))
                                    .tracking(0.4)
                            }
                            .foregroundStyle(placeColor.opacity(0.75))

                            if let firstHighlight = place.highlights.first {
                                Text("·")
                                    .foregroundStyle(Color.metacityTextTertiary)
                                Text(firstHighlight)
                                    .font(.system(size: 9, weight: .semibold))
                                    .foregroundStyle(Color.metacityTextSecondary)
                            }
                        }

                        Text(place.description)
                            .font(.footnote)
                            .foregroundStyle(Color.metacityTextSecondary)
                            .lineLimit(1)

                        // District chip if available
                        if let districtId = place.districtId,
                           let district = CityManifest.shared.district(id: districtId) {
                            HStack(spacing: 3) {
                                Image(systemName: district.dataBundled ? "cube.fill" : "building.fill")
                                    .font(.system(size: 8, weight: .semibold))
                                Text(district.displayName)
                                    .font(.system(size: 9, weight: .semibold))
                                if district.dataBundled {
                                    Text("3D")
                                        .font(.system(size: 7, weight: .black, design: .monospaced))
                                        .foregroundStyle(Color.metacityNeonCyan)
                                        .padding(.horizontal, 3)
                                        .padding(.vertical, 1)
                                        .background(Color.metacityNeonCyan.opacity(0.15), in: Capsule())
                                }
                            }
                            .foregroundStyle(district.dataBundled ? Color.metacityNeonCyan.opacity(0.85) : Color.metacityPrimary.opacity(0.80))
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(
                                (district.dataBundled ? Color.metacityNeonCyan : Color.metacityPrimary).opacity(0.10),
                                in: Capsule()
                            )
                            .overlay(
                                Capsule().strokeBorder(
                                    (district.dataBundled ? Color.metacityNeonCyan : Color.metacityBorder).opacity(0.30),
                                    lineWidth: 1
                                )
                            )
                        }
                    }
                }
                .padding(Spacing.md)
            }
            .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                    .strokeBorder(rank != nil ? Color.metacityWarning.opacity(0.25) : Color.metacityBorder, lineWidth: 1)
            )
        }
        .buttonStyle(PressableScaleStyle())
    }

    private var placeColor: Color {
        switch place.type {
        case .beach:        return .teal
        case .mountain:     return .blue
        case .cultural:     return .purple
        case .culinary:     return Color(red: 0.9, green: 0.5, blue: 0.1)
        case .religious:    return .yellow
        case .nature:       return .green
        case .nightlife:    return .indigo
        case .heritage:     return Color(red: 0.6, green: 0.4, blue: 0.2)
        case .neighborhood: return Color.metacityPrimary
        case .wellness:     return Color(red: 0.3, green: 0.8, blue: 0.6)
        case .shopping:     return Color(red: 0.8, green: 0.3, blue: 0.7)
        }
    }
}

// MARK: - Place detail sheet

struct PlaceDetailView: View {
    let place: PlaceEntry
    @ObservedObject var discoverViewModel: DiscoverViewModel
    @Binding var selectedTab: AppTab
    @Environment(\.dismiss) private var dismiss

    @State private var nearbyActivities: [ActivityEntry] = []

    private var typeAccent: Color {
        switch place.type {
        case .beach:        return .teal
        case .mountain:     return .blue
        case .cultural:     return .purple
        case .culinary:     return Color(red: 0.9, green: 0.5, blue: 0.1)
        case .religious:    return .yellow
        case .nature:       return .green
        case .nightlife:    return .indigo
        case .heritage:     return Color(red: 0.6, green: 0.4, blue: 0.2)
        case .neighborhood: return Color.metacityPrimary
        case .wellness:     return Color(red: 0.3, green: 0.8, blue: 0.6)
        case .shopping:     return Color(red: 0.8, green: 0.3, blue: 0.7)
        }
    }

    private func activityAccent(_ category: ActivityCategory) -> Color {
        switch category {
        case .panorama:             return Color.metacityNeonCyan
        case .experienceRA:         return Color(red: 0.35, green: 0.75, blue: 1.00)
        case .visiteGuidee:         return Color.metacityPrimary
        case .immersionSensorielle: return Color.metacitySecondary
        case .lifestyle:            return Color.metacitySuccess
        default:                    return Color.metacityPrimary
        }
    }

    private func placeMetaChip(icon: String, text: String, accent: Color) -> some View {
        HStack(spacing: 4) {
            Image(systemName: icon)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(accent)
            Text(text)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(Color.metacityTextPrimary)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(accent.opacity(0.10), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous)
            .strokeBorder(accent.opacity(0.22), lineWidth: 1))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.lg) {
                    // Hero banner — 200pt full-bleed, fades into the sheet background
                    ZStack(alignment: .bottomLeading) {
                        LinearGradient(
                            colors: [typeAccent.opacity(0.80), typeAccent.opacity(0.30), Color.metacityBackground.opacity(0.90)],
                            startPoint: .topLeading, endPoint: .bottomTrailing
                        )
                        .frame(height: 200)

                        Image(systemName: place.type.icon)
                            .font(.system(size: 110, weight: .ultraLight))
                            .foregroundStyle(Color.white.opacity(0.07))
                            .frame(maxWidth: .infinity, maxHeight: 200, alignment: .trailing)
                            .padding(.trailing, 20)

                        LinearGradient(
                            colors: [Color.clear, Color.metacityBackground.opacity(0.85)],
                            startPoint: .center, endPoint: .bottom
                        )
                        .frame(height: 200)

                        VStack(alignment: .leading, spacing: 4) {
                            HStack(spacing: 4) {
                                Image(systemName: place.type.icon)
                                    .font(.system(size: 9, weight: .bold))
                                Text(place.type.displayName.uppercased())
                                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                                    .tracking(1.0)
                            }
                            .foregroundStyle(Color.white.opacity(0.70))
                            Text(place.name)
                                .font(.system(size: 22, weight: .bold))
                                .foregroundStyle(Color.white)
                                .lineLimit(2)
                                .shadow(color: .black.opacity(0.4), radius: 4, y: 1)
                            if place.isFeatured {
                                HStack(spacing: 3) {
                                    Image(systemName: "star.fill")
                                        .font(.system(size: 7, weight: .bold))
                                    Text("COUP DE CŒUR")
                                        .font(.system(size: 7, weight: .bold, design: .monospaced))
                                        .tracking(0.6)
                                }
                                .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                                .padding(.horizontal, 6)
                                .padding(.vertical, 3)
                                .background(Color.black.opacity(0.30), in: Capsule())
                            }
                        }
                        .padding(Spacing.md)
                    }

                    // Meta chips
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            placeMetaChip(icon: place.type.icon, text: place.type.displayName, accent: typeAccent)
                            if let price = place.priceRange, !price.isEmpty {
                                placeMetaChip(icon: "yensign.circle.fill", text: price, accent: Color.metacitySuccess)
                            }
                            if let districtId = place.districtId,
                               let district = CityManifest.shared.district(id: districtId) {
                                placeMetaChip(icon: "cube.fill", text: district.displayName, accent: Color.metacityPrimary)
                            }
                        }
                        .padding(.horizontal, Spacing.lg)
                    }

                    // Description
                    VStack(alignment: .leading, spacing: Spacing.sm) {
                        Text(place.description)
                            .font(.body)
                            .foregroundStyle(Color.metacityTextPrimary)
                    }
                    .padding(.horizontal, Spacing.lg)

                    // Highlights — pill strip
                    if !place.highlights.isEmpty {
                        VStack(alignment: .leading, spacing: Spacing.sm) {
                            Text("POINTS FORTS")
                                .font(.system(size: 9, weight: .bold, design: .monospaced))
                                .foregroundStyle(Color.metacityTextTertiary)
                                .tracking(1.0)
                                .padding(.horizontal, Spacing.lg)
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 6) {
                                    ForEach(place.highlights, id: \.self) { highlight in
                                        HStack(spacing: 4) {
                                            Image(systemName: "checkmark.circle.fill")
                                                .font(.system(size: 9, weight: .semibold))
                                                .foregroundStyle(typeAccent)
                                            Text(highlight)
                                                .font(.system(size: 11, weight: .medium))
                                                .foregroundStyle(Color.metacityTextPrimary)
                                        }
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 6)
                                        .background(typeAccent.opacity(0.10), in: Capsule())
                                        .overlay(Capsule().strokeBorder(typeAccent.opacity(0.20), lineWidth: 1))
                                    }
                                }
                                .padding(.horizontal, Spacing.lg)
                            }
                        }
                    }

                    // Mini map
                    Map(initialPosition: .region(MKCoordinateRegion(
                        center: place.coordinate.clLocationCoordinate,
                        latitudinalMeters: 2500,
                        longitudinalMeters: 2500
                    ))) {
                        Marker(place.name, coordinate: place.coordinate.clLocationCoordinate)
                            .tint(Color.metacityPrimary)
                    }
                    .frame(height: 180)
                    .clipShape(RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
                    .padding(.horizontal, Spacing.lg)

                    // Nearby activities (same district or same city)
                    if !nearbyActivities.isEmpty {
                        VStack(alignment: .leading, spacing: Spacing.sm) {
                            Text("ACTIVITÉS À PROXIMITÉ")
                                .font(.system(size: 9, weight: .bold, design: .monospaced))
                                .tracking(1.0)
                                .foregroundStyle(Color.metacityTextTertiary)
                                .padding(.horizontal, Spacing.lg)

                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: Spacing.sm) {
                                    ForEach(nearbyActivities) { act in
                                        let accent = activityAccent(act.category)
                                        VStack(alignment: .leading, spacing: 0) {
                                            ZStack(alignment: .bottomLeading) {
                                                LinearGradient(
                                                    colors: [accent.opacity(0.70), accent.opacity(0.22)],
                                                    startPoint: .topLeading, endPoint: .bottomTrailing
                                                )
                                                .frame(height: 52)

                                                Image(systemName: act.category.icon)
                                                    .font(.system(size: 30, weight: .ultraLight))
                                                    .foregroundStyle(Color.white.opacity(0.08))
                                                    .frame(maxWidth: .infinity, alignment: .trailing)
                                                    .padding(.trailing, 6)

                                                HStack(spacing: 3) {
                                                    Image(systemName: act.category.icon)
                                                        .font(.system(size: 7, weight: .bold))
                                                    Text(act.category.displayName.uppercased())
                                                        .font(.system(size: 7, weight: .bold, design: .monospaced))
                                                        .tracking(0.5)
                                                        .lineLimit(1)
                                                }
                                                .foregroundStyle(Color.white.opacity(0.85))
                                                .padding(.horizontal, 7)
                                                .padding(.bottom, 5)
                                            }
                                            .clipShape(UnevenRoundedRectangle(topLeadingRadius: Radius.sm, topTrailingRadius: Radius.sm))

                                            VStack(alignment: .leading, spacing: 3) {
                                                Text(act.name)
                                                    .font(.system(size: 11, weight: .bold))
                                                    .foregroundStyle(Color.metacityTextPrimary)
                                                    .lineLimit(2)
                                                    .multilineTextAlignment(.leading)
                                                HStack(spacing: 4) {
                                                    Image(systemName: "clock")
                                                        .font(.system(size: 8))
                                                    Text(act.duration)
                                                        .font(.system(size: 8, design: .monospaced))
                                                }
                                                .foregroundStyle(Color.metacityTextTertiary)
                                            }
                                            .padding(8)
                                        }
                                        .frame(width: 130, alignment: .leading)
                                        .background(Color.metacitySurface,
                                                    in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                                        .overlay(
                                            RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                                                .strokeBorder(accent.opacity(0.20), lineWidth: 1)
                                        )
                                    }
                                }
                                .padding(.horizontal, Spacing.lg)
                            }
                        }
                    }

                    // Explore in 3D
                    if let districtId = place.districtId,
                       let district = CityManifest.shared.district(id: districtId),
                       let city = CityManifest.shared.allCities.first(where: { $0.districts.contains(where: { $0.id == districtId }) }) {
                        Button {
                            dismiss()
                            discoverViewModel.selectDistrict(district, in: city)
                            selectedTab = .discover
                        } label: {
                            ZStack {
                                LinearGradient(
                                    colors: district.dataBundled
                                        ? [Color.metacityNeonCyan, Color.metacityPrimary]
                                        : [Color.metacityPrimary, Color.metacityPrimary.opacity(0.70)],
                                    startPoint: .leading, endPoint: .trailing
                                )
                                .clipShape(RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                                HStack(spacing: 8) {
                                    Image(systemName: district.dataBundled ? "cube.fill" : "building.2.fill")
                                        .font(.system(size: 14, weight: .semibold))
                                    Text(district.dataBundled
                                         ? "Explorer \(district.displayName) en 3D"
                                         : "Voir \(district.displayName)")
                                        .font(.system(size: 14, weight: .bold))
                                    Image(systemName: "arrow.right")
                                        .font(.system(size: 11, weight: .bold))
                                }
                                .foregroundStyle(Color.black.opacity(0.80))
                                .padding(.vertical, 14)
                            }
                            .frame(maxWidth: .infinity)
                            .frame(height: 48)
                        }
                        .buttonStyle(PressableScaleStyle())
                        .padding(.horizontal, Spacing.lg)
                    }
                }
                .padding(.top, Spacing.md)
                .padding(.bottom, Spacing.xl)
            }
            .background(Color.metacityBackground.ignoresSafeArea())
            .navigationTitle(place.name)
            .navigationBarTitleDisplayMode(.inline)
            .task {
                // Load activities matching this place's district or the focused city
                let distId = place.districtId
                let cityId = discoverViewModel.focusedCity?.id
                await Task.detached(priority: .userInitiated) {
                    var acts: [ActivityEntry] = []
                    if let d = distId {
                        acts = CityActivities.load(for: d.lowercased())
                    }
                    if acts.isEmpty, let c = cityId {
                        acts = CityActivities.load(for: c)
                    }
                    let result = Array(acts.prefix(5))
                    await MainActor.run { nearbyActivities = result }
                }.value
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    HStack(spacing: Spacing.md) {
                        ShareLink(
                            item: "Check out \(place.name) on MetaCity! metacityapp://place/\(place.id)",
                            subject: Text(place.name),
                            message: Text(place.description)
                        ) {
                            Image(systemName: "square.and.arrow.up")
                                .font(.subheadline)
                                .foregroundStyle(Color.metacityTextSecondary)
                        }
                        FavoriteButton(id: place.id, kind: .place)
                        Button("Done") { dismiss() }
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Color.metacityPrimary)
                    }
                }
            }
        }
    }
}

// MARK: - Featured place hero banner

private struct FeaturedPlaceHero: View {
    let place: PlaceEntry
    let onTap: () -> Void

    private var typeAccent: Color {
        switch place.type {
        case .culinary:     return Color(red: 0.95, green: 0.42, blue: 0.22)
        case .wellness:     return Color(red: 0.35, green: 0.78, blue: 0.65)
        case .nightlife:    return Color(red: 0.70, green: 0.25, blue: 0.75)
        case .shopping:     return Color(red: 0.90, green: 0.30, blue: 0.55)
        case .cultural:     return Color(red: 0.60, green: 0.35, blue: 0.95)
        case .heritage:     return Color(red: 0.80, green: 0.60, blue: 0.30)
        case .nature:       return Color(red: 0.30, green: 0.80, blue: 0.40)
        case .religious:    return Color(red: 0.85, green: 0.50, blue: 0.20)
        case .beach:        return Color(red: 0.22, green: 0.72, blue: 0.90)
        case .mountain:     return Color(red: 0.45, green: 0.60, blue: 0.80)
        case .neighborhood: return Color.metacityPrimary
        }
    }

    var body: some View {
        Button(action: onTap) {
            ZStack(alignment: .bottomLeading) {
                // Type-colored gradient slab
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(
                        LinearGradient(
                            colors: [typeAccent.opacity(0.80), typeAccent.opacity(0.28)],
                            startPoint: .topLeading, endPoint: .bottomTrailing
                        )
                    )
                    .frame(height: 180)
                    .overlay(
                        RoundedRectangle(cornerRadius: 18, style: .continuous)
                            .strokeBorder(typeAccent.opacity(0.35), lineWidth: 1)
                    )

                // Large type icon (decorative)
                Image(systemName: place.type.icon)
                    .font(.system(size: 88, weight: .ultraLight))
                    .foregroundStyle(Color.white.opacity(0.07))
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing)
                    .padding(.trailing, 20)

                // Bottom fade
                LinearGradient(
                    colors: [Color.black.opacity(0), Color.black.opacity(0.55)],
                    startPoint: .top, endPoint: .bottom
                )
                .frame(height: 180)
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))

                // Content
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 6) {
                        HStack(spacing: 5) {
                            Image(systemName: "star.fill")
                                .font(.system(size: 8, weight: .bold))
                            Text("COUP DE CŒUR")
                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                .tracking(1.0)
                        }
                        .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Color(red: 1.0, green: 0.80, blue: 0.20).opacity(0.16), in: Capsule())

                        HStack(spacing: 3) {
                            Image(systemName: place.type.icon)
                                .font(.system(size: 8))
                            Text(place.type.displayName.uppercased())
                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                .tracking(0.6)
                        }
                        .foregroundStyle(typeAccent)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(Color.black.opacity(0.30), in: Capsule())
                    }

                    Text(place.name)
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(Color.white)
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)
                        .shadow(color: .black.opacity(0.4), radius: 2, y: 1)

                    // Highlights strip
                    if !place.highlights.isEmpty {
                        HStack(spacing: 5) {
                            ForEach(place.highlights.prefix(3), id: \.self) { tag in
                                Text(tag)
                                    .font(.system(size: 9, weight: .semibold))
                                    .foregroundStyle(Color.white.opacity(0.85))
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(Color.white.opacity(0.12), in: Capsule())
                            }
                        }
                    } else {
                        HStack(spacing: 10) {
                            Label(place.type.displayName, systemImage: place.type.icon)
                            if let price = place.priceRange {
                                Label(price, systemImage: "creditcard")
                            }
                        }
                        .font(.system(size: 11, weight: .medium))
                        .foregroundStyle(Color.white.opacity(0.65))
                    }
                }
                .padding(16)
            }
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
        .buttonStyle(.plain)
        .shadow(color: typeAccent.opacity(0.28), radius: 14, y: 5)
        .shadow(color: Color.black.opacity(0.22), radius: 6, y: 2)
    }
}

#Preview {
    PlacesView(
        viewModel: PlacesViewModel(),
        discoverViewModel: DiscoverViewModel(),
        selectedTab: .constant(.places)
    )
    .preferredColorScheme(.dark)
}
