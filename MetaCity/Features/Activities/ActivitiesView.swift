import SwiftUI

struct ActivitiesView: View {
    @ObservedObject var viewModel: ActivitiesViewModel
    @State private var selectedActivity: ActivityEntry? = nil
    @State private var sortByName = false

    var body: some View {
        NavigationStack {
            ZStack {
                Color.metacityBackground.ignoresSafeArea()
                VStack(spacing: 0) {
                    cityPicker
                    categoryBar
                    filterBar
                    // Result count + sort row
                    if !viewModel.searchText.isEmpty || viewModel.selectedCategory != nil
                        || viewModel.selectedDuration != nil || viewModel.selectedPriceRange != nil {
                        searchResultBar
                    }
                    Divider().background(Color.metacityBorder)
                    if viewModel.selectedCategory == nil && viewModel.searchText.isEmpty {
                        featuredStrip
                    }
                    activityGrid(sortByName: sortByName)
                }
            }
            .navigationTitle("Activités")
            .navigationBarTitleDisplayMode(.large)
            .searchable(text: $viewModel.searchText, prompt: "Rechercher une activité…")
            .sheet(item: $selectedActivity) { activity in
                ActivityDetailSheet(activity: activity, allActivities: viewModel.allActivities) { districtId in
                    selectedActivity = nil
                    viewModel.requestNavigation(to: districtId)
                }
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
                .presentationBackground(.ultraThinMaterial)
            }
        }
    }

    // MARK: - Featured strip

    private var featuredStrip: some View {
        let premiums = Array(viewModel.allActivities.filter { $0.tier == .premium }.prefix(5))
        guard !premiums.isEmpty else { return AnyView(EmptyView()) }
        return AnyView(VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 5) {
                Image(systemName: "star.fill")
                    .font(.system(size: 9, weight: .bold))
                    .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                Text("À LA UNE")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(Color.metacityTextSecondary)
                    .tracking(1.2)
                Text("\(premiums.count)")
                    .font(.system(size: 8, weight: .bold, design: .monospaced))
                    .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20).opacity(0.70))
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2)
                    .background(Color(red: 1.0, green: 0.80, blue: 0.20).opacity(0.12), in: Capsule())
            }
            .padding(.horizontal, Spacing.lg)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(premiums, id: \.id) { activity in
                        Button { selectedActivity = activity } label: {
                            VStack(alignment: .leading, spacing: 0) {
                                ZStack(alignment: .bottomLeading) {
                                    let accent: Color = {
                                        switch activity.category {
                                        case .panorama: return .metacityNeonCyan
                                        case .experienceRA: return Color(red: 0.35, green: 0.75, blue: 1.00)
                                        default: return .metacityPrimary
                                        }
                                    }()
                                    LinearGradient(
                                        colors: [accent.opacity(0.70), accent.opacity(0.22)],
                                        startPoint: .topLeading, endPoint: .bottomTrailing
                                    )
                                    .frame(height: 54)

                                    Image(systemName: activity.category.icon)
                                        .font(.system(size: 30, weight: .ultraLight))
                                        .foregroundStyle(Color.white.opacity(0.08))
                                        .frame(maxWidth: .infinity, alignment: .trailing)
                                        .padding(.trailing, 6)

                                    HStack(spacing: 2) {
                                        Image(systemName: "star.fill")
                                            .font(.system(size: 6))
                                        Text("PREMIUM")
                                            .font(.system(size: 6, weight: .black, design: .monospaced))
                                    }
                                    .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                                    .padding(.horizontal, 4)
                                    .padding(.vertical, 2)
                                    .background(Color.black.opacity(0.35), in: Capsule())
                                    .padding(5)
                                }
                                .clipShape(UnevenRoundedRectangle(topLeadingRadius: Radius.control, topTrailingRadius: Radius.control))

                                VStack(alignment: .leading, spacing: 1) {
                                    Text(activity.name)
                                        .font(.system(size: 10, weight: .bold))
                                        .foregroundStyle(Color.metacityTextPrimary)
                                        .lineLimit(2)
                                        .multilineTextAlignment(.leading)
                                    Text(activity.area)
                                        .font(.system(size: 8, design: .monospaced))
                                        .foregroundStyle(Color.metacityTextTertiary)
                                        .lineLimit(1)
                                }
                                .padding(.horizontal, 7)
                                .padding(.vertical, 6)
                            }
                            .frame(width: 108)
                            .background(Color.metacitySurface,
                                        in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                                    .strokeBorder(Color.metacityBorder, lineWidth: 1)
                            )
                        }
                        .buttonStyle(PressableScaleStyle())
                    }
                }
                .padding(.horizontal, Spacing.lg)
            }
        }
        .padding(.top, Spacing.sm)
        .padding(.bottom, Spacing.xs)
        )
    }

    // MARK: - City picker

    private var cityPicker: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(viewModel.availableCities) { city in
                    VitrineCityChip(
                        city: city,
                        isSelected: viewModel.selectedCity.id == city.id
                    ) { viewModel.selectCity(city) }
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.vertical, 10)
        }
    }

    // MARK: - Category filter bar

    private var categoryBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(viewModel.presentCategories) { category in
                    CategoryChip(
                        category: category,
                        isSelected: viewModel.selectedCategory == category,
                        count: viewModel.countPerCategory[category]
                    ) { viewModel.selectCategory(category) }
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.vertical, 10)
        }
    }

    // MARK: - Price + duration filter bar

    private var filterBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                // Duration chips
                ForEach(ActivitiesViewModel.DurationFilter.allCases) { dur in
                    let active = viewModel.selectedDuration == dur
                    Button { viewModel.selectedDuration = active ? nil : dur } label: {
                        HStack(spacing: 4) {
                            Image(systemName: "clock")
                                .font(.system(size: 9, weight: .bold))
                            Text(dur.label)
                                .font(.system(size: 11, weight: .semibold))
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(active ? Color.metacityPrimary : Color.metacitySurface,
                                    in: Capsule())
                        .foregroundStyle(active ? .white : Color.metacityTextSecondary)
                        .overlay(Capsule().strokeBorder(active ? Color.clear : Color.metacityBorder, lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                    .animation(.easeInOut(duration: 0.14), value: active)
                }

                Divider().frame(height: 16)

                // Price chips
                ForEach(viewModel.presentPriceRanges, id: \.self) { price in
                    let active = viewModel.selectedPriceRange == price
                    Button { viewModel.selectedPriceRange = active ? nil : price } label: {
                        Text(price)
                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .background(active ? Color.metacityPrimary : Color.metacitySurface,
                                        in: Capsule())
                            .foregroundStyle(active ? .white : Color.metacityTextSecondary)
                            .overlay(Capsule().strokeBorder(active ? Color.clear : Color.metacityBorder, lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                    .animation(.easeInOut(duration: 0.14), value: active)
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.vertical, 6)
        }
    }

    // MARK: - Search result bar

    private var searchResultBar: some View {
        HStack {
            let count = viewModel.filteredActivities.count
            Text("\(count) résultat\(count == 1 ? "" : "s")")
                .font(.system(size: 11, weight: .semibold, design: .monospaced))
                .foregroundStyle(Color.metacityNeonCyan)
            Spacer()
            Button {
                withAnimation(.easeInOut(duration: 0.14)) { sortByName.toggle() }
            } label: {
                HStack(spacing: 4) {
                    Image(systemName: sortByName ? "textformat.abc" : "star.fill")
                        .font(.system(size: 9, weight: .semibold))
                    Text(sortByName ? "A–Z" : "Premium d'abord")
                        .font(.system(size: 10, weight: .semibold))
                }
                .foregroundStyle(Color.metacityPrimary)
                .padding(.horizontal, 9)
                .padding(.vertical, 4)
                .background(Color.metacityPrimary.opacity(0.12), in: Capsule())
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, Spacing.lg)
        .padding(.vertical, 6)
    }

    // MARK: - Card grid

    private func activityGrid(sortByName: Bool) -> some View {
        Group {
            if viewModel.filteredActivities.isEmpty {
                emptyState
            } else {
                ScrollView {
                    VStack(spacing: 0) {
                        // Spotlight — top premium activity when no category filter is active
                        if viewModel.selectedCategory == nil,
                           let spotlight = viewModel.spotlightActivity {
                            ActivitySpotlightCard(activity: spotlight, cityId: viewModel.selectedCity.id) {
                                selectedActivity = spotlight
                            }
                            .padding(.horizontal, Spacing.lg)
                            .padding(.top, Spacing.md)
                            .padding(.bottom, Spacing.sm)
                        }
                        // Grid
                        let base = viewModel.selectedCategory == nil
                            ? viewModel.filteredActivities.filter { $0.id != viewModel.spotlightActivity?.id }
                            : viewModel.filteredActivities
                        let gridActivities = sortByName ? base.sorted { $0.name < $1.name } : base
                        LazyVGrid(
                            columns: [
                                GridItem(.flexible(), spacing: Spacing.md),
                                GridItem(.flexible(), spacing: Spacing.md)
                            ],
                            spacing: Spacing.md
                        ) {
                            ForEach(gridActivities) { activity in
                                ActivityCard(
                                    activity: activity,
                                    cityId: viewModel.selectedCity.id
                                ) { selectedActivity = activity }
                            }
                        }
                        .padding(.horizontal, Spacing.lg)
                        .padding(.top, viewModel.selectedCategory == nil && viewModel.spotlightActivity != nil ? 0 : Spacing.md)
                        .padding(.bottom, Spacing.xl)
                    }
                }
            }
        }
    }

    private var emptyState: some View {
        VStack(spacing: Spacing.md) {
            Spacer()
            ZStack {
                Circle()
                    .fill(Color.metacityPrimary.opacity(0.08))
                    .frame(width: 80, height: 80)
                Image(systemName: viewModel.selectedCategory?.icon ?? "map.fill")
                    .font(.system(size: 32, weight: .light))
                    .foregroundStyle(Color.metacityPrimary.opacity(0.55))
            }
            VStack(spacing: 6) {
                Text("Aucune activité trouvée")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(Color.metacityTextSecondary)
                Text("Essaie une autre catégorie ou destination.")
                    .font(.system(size: 12))
                    .foregroundStyle(Color.metacityTextTertiary)
                    .multilineTextAlignment(.center)
            }
            if viewModel.selectedCategory != nil || !viewModel.searchText.isEmpty {
                Button {
                    viewModel.selectedCategory = nil
                    viewModel.searchText = ""
                    viewModel.selectedDuration = nil
                    viewModel.selectedPriceRange = nil
                } label: {
                    Text("Effacer les filtres")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(Color.metacityPrimary)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 8)
                        .background(Color.metacityPrimary.opacity(0.12), in: Capsule())
                }
                .buttonStyle(.plain)
            }
            Spacer()
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, Spacing.xl)
    }
}

// MARK: - Vitrine city chip (with gradient accent)

private struct VitrineCityChip: View {
    let city: CityEntry
    let isSelected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 5) {
                if isSelected {
                    Circle()
                        .fill(Color.metacityNeonCyan)
                        .frame(width: 5, height: 5)
                }
                Text(city.displayName)
                    .font(.subheadline.weight(isSelected ? .semibold : .regular))
                    .foregroundStyle(isSelected ? Color.metacityNeonCyan : Color.metacityTextSecondary)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 7)
            .background(
                RoundedRectangle(cornerRadius: Radius.pill, style: .continuous)
                    .fill(isSelected
                          ? Color.metacityNeonCyan.opacity(0.10)
                          : Color.metacitySurface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: Radius.pill, style: .continuous)
                    .strokeBorder(
                        isSelected ? Color.metacityNeonCyan.opacity(0.55) : Color.metacityBorder,
                        lineWidth: 1
                    )
            )
        }
        .buttonStyle(.plain)
        .animation(.easeInOut(duration: 0.18), value: isSelected)
    }
}

// MARK: - Category chip

private struct CategoryChip: View {
    let category: ActivityCategory
    let isSelected: Bool
    var count: Int? = nil
    let action: () -> Void

    private var accent: Color {
        switch category {
        case .panorama:             return Color.metacityNeonCyan
        case .experienceRA:         return Color(red: 0.35, green: 0.75, blue: 1.00)
        case .visiteGuidee:         return Color.metacityPrimary
        case .immersionSensorielle: return Color.metacitySecondary
        case .lifestyle:            return Color.metacitySuccess
        default:                    return Color.metacityPrimary
        }
    }

    var body: some View {
        Button(action: action) {
            HStack(spacing: 5) {
                Image(systemName: category.icon)
                    .font(.caption.weight(.semibold))
                Text(category.displayName)
                    .font(.caption.weight(isSelected ? .semibold : .regular))
                if let n = count {
                    Text("\(n)")
                        .font(.system(size: 8, weight: .bold, design: .monospaced))
                        .padding(.horizontal, 4)
                        .padding(.vertical, 1)
                        .background(
                            isSelected ? Color.white.opacity(0.22) : accent.opacity(0.14),
                            in: Capsule()
                        )
                        .foregroundStyle(isSelected ? Color.white.opacity(0.85) : accent)
                }
            }
            .foregroundStyle(isSelected ? Color.white : Color.metacityTextSecondary)
            .padding(.horizontal, 11)
            .padding(.vertical, 6)
            .background(
                Capsule()
                    .fill(isSelected ? accent : Color.metacitySurface)
            )
            .overlay(
                Capsule()
                    .strokeBorder(isSelected ? accent.opacity(0) : Color.metacityBorder, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
        .animation(.easeInOut(duration: 0.18), value: isSelected)
    }
}

// MARK: - Spotlight card (full-width, premium activity)

private struct ActivitySpotlightCard: View {
    let activity: ActivityEntry
    let cityId: String
    let onTap: () -> Void

    private var accent: Color {
        switch activity.category {
        case .panorama:             return Color.metacityNeonCyan
        case .experienceRA:         return Color(red: 0.35, green: 0.75, blue: 1.00)
        case .visiteGuidee:         return Color.metacityPrimary
        case .immersionSensorielle: return Color.metacitySecondary
        case .lifestyle:            return Color.metacitySuccess
        default:                    return Color.metacityTextSecondary
        }
    }

    private func spotlightChip(icon: String, text: String) -> some View {
        HStack(spacing: 3) {
            Image(systemName: icon).font(.system(size: 8, weight: .semibold))
            Text(text).font(.system(size: 9, weight: .medium, design: .monospaced))
        }
        .foregroundStyle(Color.white.opacity(0.85))
        .padding(.horizontal, 7)
        .padding(.vertical, 3)
        .background(Color.black.opacity(0.35), in: Capsule())
        .overlay(Capsule().strokeBorder(Color.white.opacity(0.15), lineWidth: 1))
    }

    var body: some View {
        Button(action: onTap) {
            ZStack(alignment: .bottomLeading) {
                // Category-colored gradient background
                LinearGradient(
                    colors: [accent.opacity(0.75), accent.opacity(0.28)],
                    startPoint: .topLeading, endPoint: .bottomTrailing
                )
                .frame(maxWidth: .infinity)
                .frame(height: 170)

                // Oversized decorative category icon
                Image(systemName: activity.category.icon)
                    .font(.system(size: 90, weight: .ultraLight))
                    .foregroundStyle(Color.white.opacity(0.08))
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .padding(.trailing, 16)

                // Bottom gradient fade
                LinearGradient(
                    colors: [Color.black.opacity(0.0), Color.black.opacity(0.60)],
                    startPoint: .top, endPoint: .bottom
                )
                .frame(height: 170)

                // Content
                VStack(alignment: .leading, spacing: 5) {
                    // Top chips row
                    HStack(spacing: 6) {
                        HStack(spacing: 4) {
                            Image(systemName: "star.fill")
                                .font(.system(size: 8, weight: .bold))
                            Text("DÉCOUVERTE DU JOUR")
                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                .tracking(1.0)
                        }
                        .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Color(red: 1.0, green: 0.80, blue: 0.20).opacity(0.18), in: Capsule())

                        HStack(spacing: 3) {
                            Image(systemName: activity.category.icon)
                                .font(.system(size: 8, weight: .bold))
                            Text(activity.category.displayName.uppercased())
                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                .tracking(0.6)
                        }
                        .foregroundStyle(accent)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(Color.black.opacity(0.30), in: Capsule())
                    }

                    Text(activity.name)
                        .font(.system(size: 19, weight: .bold))
                        .foregroundStyle(Color.white)
                        .lineLimit(2)
                        .shadow(color: .black.opacity(0.4), radius: 3, y: 1)

                    HStack(spacing: 6) {
                        spotlightChip(icon: "mappin.circle.fill", text: activity.area)
                        spotlightChip(icon: "clock.fill", text: activity.duration)
                        if !activity.priceRange.isEmpty {
                            spotlightChip(icon: "yensign.circle.fill", text: activity.priceRange)
                        }
                    }
                }
                .padding(14)
            }
        }
        .buttonStyle(PressableScaleStyle())
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .shadow(color: accent.opacity(0.30), radius: 14, y: 5)
        .shadow(color: Color.black.opacity(0.20), radius: 6, y: 2)
    }
}

// MARK: - Activity card (2-col grid)

private struct ActivityCard: View {
    let activity: ActivityEntry
    let cityId: String
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            VStack(alignment: .leading, spacing: 0) {
                // Category-colored gradient header
                ZStack(alignment: .bottomLeading) {
                    LinearGradient(
                        colors: [categoryAccent.opacity(0.60), categoryAccent.opacity(0.18)],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    )
                    .frame(height: 80)

                    Image(systemName: activity.category.icon)
                        .font(.system(size: 42, weight: .ultraLight))
                        .foregroundStyle(Color.white.opacity(0.10))
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .padding(.trailing, 8)

                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 3) {
                            Image(systemName: activity.category.icon)
                                .font(.system(size: 7, weight: .bold))
                            Text(activity.category.displayName.uppercased())
                                .font(.system(size: 7, weight: .bold, design: .monospaced))
                                .tracking(0.8)
                        }
                        .foregroundStyle(Color.white.opacity(0.65))

                        Text(activity.name)
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(.white)
                            .lineLimit(2)
                            .shadow(color: .black.opacity(0.35), radius: 3, y: 1)
                    }
                    .padding(.horizontal, 10)
                    .padding(.bottom, 10)

                    if activity.tier == .premium {
                        HStack(spacing: 3) {
                            Image(systemName: "sparkles")
                                .font(.system(size: 7, weight: .bold))
                            Text("PREMIUM")
                                .font(.system(size: 7, weight: .bold, design: .monospaced))
                                .tracking(0.6)
                        }
                        .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                        .padding(.horizontal, 6)
                        .padding(.vertical, 3)
                        .background(Color.black.opacity(0.35), in: Capsule())
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                        .padding(8)
                    }
                }

                // Content body
                VStack(alignment: .leading, spacing: 4) {
                    Spacer(minLength: 6)

                    // District chip
                    if let districtId = activity.districtId,
                       let district = CityManifest.shared.district(id: districtId) {
                        HStack(spacing: 3) {
                            Image(systemName: district.dataBundled ? "cube.fill" : "building.fill")
                                .font(.system(size: 7, weight: .bold))
                            Text(district.displayName)
                                .font(.system(size: 8, weight: .semibold, design: .monospaced))
                        }
                        .foregroundStyle(district.dataBundled ? Color.metacityNeonCyan.opacity(0.85) : Color.metacityPrimary.opacity(0.75))
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background((district.dataBundled ? Color.metacityNeonCyan : Color.metacityPrimary).opacity(0.10), in: Capsule())
                    }

                    // Footer: duration + price + favorite
                    HStack(spacing: 4) {
                        Image(systemName: "clock")
                            .font(.system(size: 9))
                            .foregroundStyle(Color.metacityTextTertiary)
                        Text(activity.duration)
                            .font(.system(size: 9, design: .monospaced))
                            .foregroundStyle(Color.metacityTextTertiary)
                        if !activity.priceRange.isEmpty {
                            Text("·")
                                .foregroundStyle(Color.metacityTextTertiary.opacity(0.40))
                            Text(activity.priceRange)
                                .font(.system(size: 9, weight: .bold, design: .monospaced))
                                .foregroundStyle(Color.metacitySuccess)
                        }
                        Spacer(minLength: 0)
                        FavoriteButton(id: activity.id, kind: .activity)
                    }
                    .padding(.bottom, 10)
                }
                .padding(.horizontal, 10)
            }
            .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                    .strokeBorder(Color.metacityBorder, lineWidth: 1)
            )
            .shadow(color: .black.opacity(0.10), radius: 4, y: 2)
        }
        .buttonStyle(PressableScaleStyle())
    }

    private var categoryAccent: Color {
        switch activity.category {
        case .panorama:             return Color.metacityNeonCyan
        case .experienceRA:         return Color(red: 0.35, green: 0.75, blue: 1.00)
        case .visiteGuidee:         return Color.metacityPrimary
        case .immersionSensorielle: return Color.metacitySecondary
        case .lifestyle:            return Color.metacitySuccess
        default:                    return Color.metacityTextSecondary
        }
    }
}

// MARK: - Activity detail sheet

private struct ActivityDetailSheet: View {
    let activity: ActivityEntry
    let allActivities: [ActivityEntry]
    let onSeeIn3D: (String) -> Void

    @State private var selectedSimilar: ActivityEntry? = nil

    private var similarActivities: [ActivityEntry] {
        allActivities
            .filter { $0.category == activity.category && $0.id != activity.id }
            .prefix(5)
            .map { $0 }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Hero gradient banner — full-bleed 200pt
            ZStack(alignment: .bottomLeading) {
                LinearGradient(
                    colors: [categoryAccent.opacity(0.80), categoryAccent.opacity(0.30), Color.metacityBackground.opacity(0.90)],
                    startPoint: .topLeading, endPoint: .bottomTrailing
                )
                .frame(height: 200)

                // Large decorative icon
                Image(systemName: activity.category.icon)
                    .font(.system(size: 110, weight: .ultraLight))
                    .foregroundStyle(Color.white.opacity(0.07))
                    .frame(maxWidth: .infinity, maxHeight: 200, alignment: .trailing)
                    .padding(.trailing, 20)

                // Bottom fade
                LinearGradient(
                    colors: [Color.clear, Color.metacityBackground.opacity(0.85)],
                    startPoint: .center, endPoint: .bottom
                )
                .frame(height: 200)

                // Bottom-left labels
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 6) {
                        if activity.tier == .premium {
                            HStack(spacing: 4) {
                                Image(systemName: "sparkles")
                                    .font(.system(size: 8, weight: .bold))
                                Text("PREMIUM")
                                    .font(.system(size: 8, weight: .bold, design: .monospaced))
                                    .tracking(0.8)
                            }
                            .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                            .padding(.horizontal, 7)
                            .padding(.vertical, 3)
                            .background(Color.black.opacity(0.30), in: Capsule())
                        }
                        HStack(spacing: 3) {
                            Image(systemName: activity.category.icon)
                                .font(.system(size: 8, weight: .bold))
                            Text(activity.category.displayName.uppercased())
                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                .tracking(0.6)
                        }
                        .foregroundStyle(categoryAccent)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(Color.black.opacity(0.30), in: Capsule())
                    }
                    Text(activity.name)
                        .font(.system(size: 22, weight: .black))
                        .foregroundStyle(Color.white)
                        .lineLimit(2)
                        .shadow(color: .black.opacity(0.5), radius: 5, y: 2)
                    if let districtId = activity.districtId,
                       let district = CityManifest.shared.district(id: districtId) {
                        HStack(spacing: 3) {
                            Image(systemName: district.dataBundled ? "cube.fill" : "building.fill")
                                .font(.system(size: 8, weight: .semibold))
                            Text(district.displayName)
                                .font(.system(size: 9, weight: .semibold))
                        }
                        .foregroundStyle(district.dataBundled ? Color.metacityNeonCyan : Color.white.opacity(0.70))
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(Color.black.opacity(0.30), in: Capsule())
                    }
                }
                .padding(Spacing.md)
            }

            // Header
            HStack(spacing: Spacing.md) {
                ZStack {
                    RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                        .fill(categoryAccent.opacity(0.12))
                        .frame(width: 44, height: 44)
                    Image(systemName: activity.category.icon)
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundStyle(categoryAccent)
                }

                VStack(alignment: .leading, spacing: 2) {
                    Text(activity.category.displayName.uppercased())
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .foregroundStyle(categoryAccent)
                        .tracking(1.2)
                    Text(activity.area)
                        .font(Font.metacityCaption)
                        .foregroundStyle(Color.metacityTextSecondary)
                }
                Spacer()
                HStack(spacing: Spacing.sm) {
                    ShareLink(
                        item: "Check out \(activity.name) on MetaCity! metacityapp://activity/\(activity.id)",
                        subject: Text(activity.name),
                        message: Text(activity.description)
                    ) {
                        Image(systemName: "square.and.arrow.up")
                            .font(.system(size: 16))
                            .foregroundStyle(Color.metacityTextSecondary)
                    }
                    FavoriteButton(id: activity.id, kind: .activity)
                    if activity.tier == .premium {
                        VStack(spacing: 2) {
                            Image(systemName: "sparkles")
                                .font(.system(size: 14, weight: .bold))
                                .foregroundStyle(Color.metacityNeonCyan)
                            Text("PREMIUM")
                                .font(.system(size: 7, weight: .bold, design: .monospaced))
                                .foregroundStyle(Color.metacityNeonCyan.opacity(0.75))
                                .tracking(0.8)
                        }
                    }
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.top, Spacing.lg)
            .padding(.bottom, Spacing.md)

            Divider().padding(.horizontal, Spacing.lg)

            // Meta chips row
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    metaChip(icon: "mappin.circle.fill", text: activity.area, accent: categoryAccent)
                    metaChip(icon: "clock.fill", text: activity.duration, accent: Color(red: 0.55, green: 0.75, blue: 1.0))
                    metaChip(icon: "yensign.circle.fill", text: activity.priceRange, accent: Color.metacitySuccess)
                    if activity.tier == .premium {
                        metaChip(icon: "sparkles", text: "Premium", accent: Color(red: 1.0, green: 0.80, blue: 0.20))
                    }
                }
                .padding(.horizontal, Spacing.lg)
                .padding(.vertical, Spacing.md)
            }

            Divider().padding(.horizontal, Spacing.lg)

            // Description + similar strip
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text(activity.description)
                        .font(.metacityBody)
                        .foregroundStyle(Color.metacityTextSecondary)
                        .lineSpacing(4)
                        .padding(.horizontal, Spacing.lg)
                        .padding(.vertical, Spacing.md)

                    if !similarActivities.isEmpty {
                        Divider().padding(.horizontal, Spacing.lg)
                        VStack(alignment: .leading, spacing: Spacing.sm) {
                            Text("ACTIVITÉS SIMILAIRES")
                                .font(.system(size: 9, weight: .bold, design: .monospaced))
                                .foregroundStyle(Color.metacityTextTertiary)
                                .tracking(1.0)
                                .padding(.horizontal, Spacing.lg)
                                .padding(.top, Spacing.md)

                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: Spacing.sm) {
                                    ForEach(similarActivities) { sim in
                                        let simAccent = simCategoryAccent(sim.category)
                                        Button { selectedSimilar = sim } label: {
                                            VStack(alignment: .leading, spacing: 0) {
                                                // Gradient header
                                                ZStack(alignment: .bottomLeading) {
                                                    LinearGradient(
                                                        colors: [simAccent.opacity(0.70), simAccent.opacity(0.22)],
                                                        startPoint: .topLeading, endPoint: .bottomTrailing
                                                    )
                                                    .frame(height: 52)

                                                    Image(systemName: sim.category.icon)
                                                        .font(.system(size: 30, weight: .ultraLight))
                                                        .foregroundStyle(Color.white.opacity(0.08))
                                                        .frame(maxWidth: .infinity, alignment: .trailing)
                                                        .padding(.trailing, 6)

                                                    if sim.tier == .premium {
                                                        HStack(spacing: 2) {
                                                            Image(systemName: "sparkles")
                                                                .font(.system(size: 6, weight: .bold))
                                                            Text("PREMIUM")
                                                                .font(.system(size: 6, weight: .bold, design: .monospaced))
                                                        }
                                                        .foregroundStyle(Color(red: 1.0, green: 0.80, blue: 0.20))
                                                        .padding(.horizontal, 4).padding(.vertical, 1)
                                                        .background(Color.black.opacity(0.35), in: Capsule())
                                                        .frame(maxWidth: .infinity, maxHeight: 52, alignment: .topTrailing)
                                                        .padding(4)
                                                    }
                                                }
                                                .clipShape(UnevenRoundedRectangle(topLeadingRadius: Radius.sm, topTrailingRadius: Radius.sm))

                                                // Footer
                                                VStack(alignment: .leading, spacing: 3) {
                                                    Text(sim.name)
                                                        .font(.system(size: 11, weight: .bold))
                                                        .foregroundStyle(Color.metacityTextPrimary)
                                                        .lineLimit(2)
                                                        .multilineTextAlignment(.leading)
                                                    HStack(spacing: 4) {
                                                        Image(systemName: "clock")
                                                            .font(.system(size: 8))
                                                        Text(sim.duration)
                                                            .font(.system(size: 8, design: .monospaced))
                                                    }
                                                    .foregroundStyle(Color.metacityTextTertiary)
                                                }
                                                .padding(8)
                                            }
                                            .frame(width: 130)
                                            .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                                            .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                                                .strokeBorder(simAccent.opacity(0.20), lineWidth: 1))
                                        }
                                        .buttonStyle(PressableScaleStyle())
                                    }
                                }
                                .padding(.horizontal, Spacing.lg)
                                .padding(.bottom, Spacing.md)
                            }
                        }
                    }
                }
            }
            .sheet(item: $selectedSimilar) { sim in
                ActivityDetailSheet(activity: sim, allActivities: allActivities, onSeeIn3D: onSeeIn3D)
                    .presentationDetents([.medium, .large])
                    .presentationDragIndicator(.visible)
                    .presentationBackground(.ultraThinMaterial)
            }

            Spacer(minLength: 0)

            // CTA footer
            VStack(spacing: Spacing.sm) {
                Divider()
                if let districtId = activity.districtId,
                   let district = CityManifest.shared.district(id: districtId),
                   district.dataBundled {
                    Button {
                        onSeeIn3D(districtId)
                    } label: {
                        ZStack {
                            LinearGradient(
                                colors: [Color.metacityNeonCyan, Color.metacityPrimary],
                                startPoint: .leading, endPoint: .trailing
                            )
                            .clipShape(RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                            HStack(spacing: 8) {
                                Image(systemName: "cube.fill")
                                    .font(.system(size: 14, weight: .semibold))
                                Text("Explorer \(district.displayName) en 3D")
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
                } else if activity.districtId != nil {
                    // District exists but no 3D data yet
                    HStack(spacing: 6) {
                        Image(systemName: "cube")
                            .font(.system(size: 12))
                            .foregroundStyle(Color.metacityTextTertiary)
                        VStack(alignment: .leading, spacing: 1) {
                            Text("Vue 3D bientôt disponible")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(Color.metacityTextSecondary)
                            Text("Ce quartier n'a pas encore de données 3D.")
                                .font(.system(size: 10, design: .monospaced))
                                .foregroundStyle(Color.metacityTextTertiary)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, Spacing.lg)
                    .padding(.vertical, 10)
                    .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: Radius.control, style: .continuous).strokeBorder(Color.metacityBorder, lineWidth: 1))
                    .padding(.horizontal, Spacing.lg)
                }
                if let urlString = activity.officialURL, let url = URL(string: urlString) {
                    Link(destination: url) {
                        HStack(spacing: 6) {
                            Image(systemName: "safari")
                                .font(.system(size: 13, weight: .medium))
                            Text("Site officiel")
                                .font(.system(size: 13, weight: .medium))
                        }
                        .foregroundStyle(Color.metacityPrimary)
                        .frame(maxWidth: .infinity)
                    }
                }
            }
            .padding(.bottom, Spacing.xl)
        }
    }

    private func metaItem(icon: String, text: String) -> some View {
        HStack(spacing: 4) {
            Image(systemName: icon)
                .font(.system(size: 11))
                .foregroundStyle(Color.metacityTextTertiary)
            Text(text)
                .font(.system(size: 12, design: .monospaced))
                .foregroundStyle(Color.metacityTextSecondary)
        }
    }

    private func metaChip(icon: String, text: String, accent: Color) -> some View {
        HStack(spacing: 4) {
            Image(systemName: icon)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(accent)
            Text(text)
                .font(.system(size: 11, weight: .medium, design: .monospaced))
                .foregroundStyle(Color.metacityTextPrimary)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(accent.opacity(0.10), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous)
            .strokeBorder(accent.opacity(0.22), lineWidth: 1))
    }

    private var categoryAccent: Color {
        switch activity.category {
        case .panorama:             return Color.metacityNeonCyan
        case .experienceRA:         return Color(red: 0.35, green: 0.75, blue: 1.00)
        case .visiteGuidee:         return Color.metacityPrimary
        case .immersionSensorielle: return Color.metacitySecondary
        case .lifestyle:            return Color.metacitySuccess
        default:                    return Color.metacityPrimary
        }
    }

    private func simCategoryAccent(_ cat: ActivityCategory) -> Color {
        switch cat {
        case .panorama:             return Color.metacityNeonCyan
        case .experienceRA:         return Color(red: 0.35, green: 0.75, blue: 1.00)
        case .visiteGuidee:         return Color.metacityPrimary
        case .immersionSensorielle: return Color.metacitySecondary
        case .lifestyle:            return Color.metacitySuccess
        default:                    return Color.metacityPrimary
        }
    }
}

#Preview {
    ActivitiesView(viewModel: ActivitiesViewModel())
        .preferredColorScheme(.dark)
}
