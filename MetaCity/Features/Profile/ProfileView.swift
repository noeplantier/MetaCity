import SwiftUI

struct ProfileView: View {
    @ObservedObject var viewModel: ProfileViewModel
    @StateObject private var planStore = TravelPlanStore.shared
    @StateObject private var favStore = FavoritesStore.shared
    @State private var isLoggingOut = false
    @State private var showSettings = false
    /// What the planner sheet should open on. Carried by `sheet(item:)` so the trip id reaches the
    /// sheet's content directly instead of being re-read from `@State` at presentation time.
    private struct PlannerRoute: Identifiable {
        let id = UUID()
        let planId: UUID?
    }
    @State private var plannerRoute: PlannerRoute?
    @State private var favoritesTab: String = "district"
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        Group {
            if viewModel.isLocked {
                lockedView
            } else {
                passport
            }
        }
        .background(Color.metacityBackground)
        .task { await viewModel.unlock() }
        .onChange(of: scenePhase) { _, newPhase in
            if newPhase == .background {
                viewModel.flushPendingSave()
                viewModel.lockIfEnabled()
            }
        }
        .errorAlert($viewModel.presentedError)
    }

    // MARK: - Main scroll content

    private var passport: some View {
        ScrollView {
            VStack(spacing: 0) {
                identityCard
                kpiRow
                virtualKmBanner
                districtHeatRow
                lastExploredCard
                badgesRow
                travelSection
                tripsSection
                favoritesSection
                proLinks
                if showSettings { settingsSection }
                settingsToggle
                logoutSection
            }
        }
        .scrollIndicators(.hidden)
    }

    // MARK: - HUD Identity card hero

    private var identityCard: some View {
        ZStack(alignment: .bottom) {
            // Background gradient
            LinearGradient(
                colors: [
                    Color.metacityHUDBackground,
                    Color.metacityHUDBackground.opacity(0.40),
                    Color.metacityBackground
                ],
                startPoint: .top, endPoint: .bottom
            )
            .frame(height: 260)

            // Scan grid overlay
            HUDScanGridOverlay()
                .frame(height: 260)
                .clipped()

            // Neon liseré accent line
            VStack {
                Rectangle()
                    .fill(
                        LinearGradient(
                            colors: [Color.clear, Color.metacityNeonCyan.opacity(0.55), Color.clear],
                            startPoint: .leading, endPoint: .trailing
                        )
                    )
                    .frame(height: 1)
                Spacer()
            }
            .frame(height: 260)

            // Content
            VStack(spacing: Spacing.sm) {
                Avatar(
                    name: viewModel.currentUser?.displayName ?? "Explorateur",
                    size: 76,
                    backgroundColor: Color.metacityNeonCyan.opacity(0.18),
                    systemImage: viewModel.preferences.avatarSymbol
                )
                .shadow(color: Color.metacityNeonCyan.opacity(0.35), radius: 12, y: 4)
                .overlay(
                    Circle()
                        .strokeBorder(Color.metacityNeonCyan.opacity(0.45), lineWidth: 1.5)
                )

                VStack(spacing: 4) {
                    Text(viewModel.currentUser?.displayName ?? "Explorateur")
                        .font(.metacityTitle3)
                        .foregroundStyle(Color.metacityTextPrimary)

                    // Computed from visited districts — updates as the user explores
                    HStack(spacing: 5) {
                        Image(systemName: viewModel.voyageurPersonality.icon)
                            .font(.system(size: 8, weight: .bold))
                        Text(viewModel.voyageurPersonality.title)
                            .font(.system(size: 9, weight: .bold, design: .monospaced))
                            .tracking(1.4)
                    }
                    .foregroundStyle(Color.metacityNeonCyan)
                    Text(viewModel.voyageurPersonality.subtitle)
                        .font(.system(size: 8, weight: .medium, design: .monospaced))
                        .foregroundStyle(Color.metacityNeonCyan.opacity(0.55))
                        .tracking(0.8)
                        .multilineTextAlignment(.center)

                    // Experience level badge
                    let xpLevel = min(10, 1 + viewModel.preferences.visitedDistrictIds.count / 3)
                    HStack(spacing: 4) {
                        Image(systemName: "bolt.fill")
                            .font(.system(size: 8, weight: .bold))
                        Text("NIV. \(xpLevel)")
                            .font(.system(size: 8, weight: .black, design: .monospaced))
                            .tracking(0.8)
                        Text("·")
                            .foregroundStyle(Color.metacityPrimary.opacity(0.40))
                        let exploredCount = viewModel.preferences.visitedDistrictIds.count
                        Text("\(exploredCount) \(exploredCount.frNoun("quartier")) \(exploredCount.frNoun("exploré"))")
                            .font(.system(size: 8, design: .monospaced))
                    }
                    .foregroundStyle(Color.metacityPrimary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(Color.metacityPrimary.opacity(0.10), in: Capsule())
                    .overlay(Capsule().strokeBorder(Color.metacityPrimary.opacity(0.25), lineWidth: 1))

                    if !viewModel.preferences.bio.isEmpty {
                        Text(viewModel.preferences.bio)
                            .font(.metacityCaption)
                            .foregroundStyle(Color.metacityTextSecondary)
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, Spacing.xl)
                            .lineLimit(2)
                    }
                }
            }
            .padding(.bottom, Spacing.lg)
        }
    }

    // MARK: - 4 KPI chips

    private var kpiRow: some View {
        let totalNights = planStore.plans.reduce(0) { $0 + $1.totalNights }
        let citiesExplored = Set(planStore.plans.map(\.destinationId)).count
        let favStore = FavoritesStore.shared
        return LazyVGrid(
            columns: [
                GridItem(.flexible(), spacing: Spacing.sm),
                GridItem(.flexible(), spacing: Spacing.sm),
                GridItem(.flexible(), spacing: Spacing.sm)
            ],
            spacing: Spacing.sm
        ) {
            ProKPICard(
                value: "\(viewModel.preferences.visitedDistrictIds.count)",
                total: viewModel.districtCount,
                label: "Quartiers 3D",
                icon: "building.2.fill",
                accent: Color.metacityNeonCyan
            )
            ProKPICard(
                value: "\(planStore.plans.count)",
                total: nil,
                label: "Voyages",
                icon: "airplane",
                accent: Color(red: 0.35, green: 0.75, blue: 1.00)
            )
            ProKPICard(
                value: "\(totalNights)",
                total: nil,
                label: "Nuits",
                icon: "moon.stars.fill",
                accent: Color.metacitySecondary
            )
            ProKPICard(
                value: "\(max(citiesExplored, viewModel.preferences.visitedDistrictIds.isEmpty ? 0 : 1))",
                total: nil,
                label: "Villes",
                icon: "globe.europe.africa",
                accent: Color.metacitySuccess
            )
            ProKPICard(
                value: "\(favStore.placeIds.count + favStore.activityIds.count)",
                total: nil,
                label: "Favoris",
                icon: "heart.fill",
                accent: Color(red: 0.95, green: 0.35, blue: 0.45)
            )
            ProKPICard(
                value: "\(favStore.poiIds.count)",
                total: nil,
                label: "POIs sauvés",
                icon: "mappin.and.ellipse",
                accent: Color(red: 0.95, green: 0.72, blue: 0.30)
            )
        }
        .padding(.horizontal, Spacing.md)
        .padding(.top, Spacing.md)
        .padding(.bottom, Spacing.sm)
    }

    // MARK: - Virtual km banner

    private var virtualKmBanner: some View {
        let km = viewModel.virtualKm
        let visited = viewModel.preferences.visitedDistrictIds.count
        let level = max(1, min(10, visited / 3 + 1))
        let xpInLevel = visited % 3
        let xpFraction = Double(xpInLevel) / 3.0
        let cyan = Color.metacityNeonCyan

        return VStack(spacing: 10) {
            // Top row: km stat + level badge
            HStack(spacing: 12) {
                ZStack {
                    Circle()
                        .fill(cyan.opacity(0.14))
                        .frame(width: 44, height: 44)
                    Image(systemName: "figure.walk.motion")
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundStyle(cyan)
                }
                VStack(alignment: .leading, spacing: 1) {
                    HStack(alignment: .firstTextBaseline, spacing: 4) {
                        Text("\(km)")
                            .font(.system(size: 26, weight: .black, design: .rounded))
                            .foregroundStyle(Color.metacityTextPrimary)
                        Text("km")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(cyan.opacity(0.80))
                    }
                    Text("distances virtuelles explorées")
                        .font(.system(size: 9, design: .monospaced))
                        .foregroundStyle(Color.metacityTextTertiary)
                        .tracking(0.3)
                }
                Spacer()
                VStack(spacing: 3) {
                    ZStack {
                        Circle()
                            .fill(cyan.opacity(0.18))
                            .frame(width: 42, height: 42)
                        Text("\(level)")
                            .font(.system(size: 18, weight: .black, design: .rounded))
                            .foregroundStyle(cyan)
                    }
                    Text("NIV.")
                        .font(.system(size: 7, weight: .bold, design: .monospaced))
                        .foregroundStyle(Color.metacityTextTertiary)
                        .tracking(0.5)
                }
            }

            // XP progress bar
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text("XP · \(visited) \(visited.frNoun("quartier"))")
                        .font(.system(size: 8, weight: .semibold, design: .monospaced))
                        .foregroundStyle(Color.metacityTextTertiary)
                        .tracking(0.5)
                    Spacer()
                    Text("NIV. \(level + 1) dans \(3 - xpInLevel) \((3 - xpInLevel).frNoun("quartier"))")
                        .font(.system(size: 8, weight: .semibold, design: .monospaced))
                        .foregroundStyle(cyan.opacity(0.55))
                }
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule()
                            .fill(Color.white.opacity(0.07))
                            .frame(height: 5)
                        Capsule()
                            .fill(LinearGradient(colors: [cyan, Color.metacityPrimary], startPoint: .leading, endPoint: .trailing))
                            .frame(width: geo.size.width * xpFraction, height: 5)
                    }
                }
                .frame(height: 5)
            }
        }
        .padding(.horizontal, Spacing.md)
        .padding(.vertical, 14)
        .background(
            RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                .fill(Color.metacitySurface)
                .overlay(
                    LinearGradient(
                        colors: [cyan.opacity(0.06), Color.clear],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    )
                    .clipShape(RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
                )
        )
        .overlay(
            RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                .strokeBorder(cyan.opacity(0.18), lineWidth: 1)
        )
        .padding(.horizontal, Spacing.md)
        .padding(.top, Spacing.sm)
    }

    // MARK: - District heat row

    private var districtHeatRow: some View {
        let visitedIds = viewModel.preferences.visitedDistrictIds
        let manifest = CityManifest.shared
        return ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(manifest.allCities) { city in
                    let explored = city.districts.filter { visitedIds.contains($0.id) }.count
                    let total = city.districts.count
                    guard total > 0 else { return AnyView(EmptyView()) }
                    return AnyView(VStack(alignment: .leading, spacing: 4) {
                        Text(city.displayName)
                            .font(.system(size: 8, weight: .semibold, design: .monospaced))
                            .foregroundStyle(Color.metacityTextSecondary)
                            .lineLimit(1)
                        HStack(spacing: 3) {
                            ForEach(0..<min(total, 10), id: \.self) { idx in
                                let done = idx < explored
                                Circle()
                                    .fill(done ? Color.metacityNeonCyan : Color.metacityBorder)
                                    .frame(width: 6, height: 6)
                            }
                            if total > 10 {
                                Text("+\(total - 10)")
                                    .font(.system(size: 7, design: .monospaced))
                                    .foregroundStyle(Color.metacityTextTertiary)
                            }
                        }
                        Text("\(explored)/\(total)")
                            .font(.system(size: 7, design: .monospaced))
                            .foregroundStyle(explored > 0 ? Color.metacityNeonCyan.opacity(0.70) : Color.metacityTextTertiary)
                    })
                }
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, Spacing.sm)
        }
        .padding(.top, Spacing.xs)
    }

    // MARK: - Last explored card

    private var lastExploredCard: some View {
        let recentIds = UserDefaults.standard.stringArray(forKey: "recent_districts") ?? []
        let manifest = CityManifest.shared
        let recentDistricts: [(district: DistrictEntry, city: CityEntry)] = recentIds.prefix(3).compactMap { id in
            for city in manifest.allCities {
                if let d = city.districts.first(where: { $0.id == id }) { return (d, city) }
            }
            return nil
        }

        return Group {
            if !recentDistricts.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    HStack {
                        Text("RÉCEMMENT EXPLORÉS")
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(Color.metacityTextTertiary)
                            .tracking(1.1)
                        Spacer()
                        Text("\(recentIds.count) au total")
                            .font(.system(size: 9, design: .monospaced))
                            .foregroundStyle(Color.metacityTextTertiary.opacity(0.60))
                    }
                    .padding(.horizontal, Spacing.md)
                    .padding(.top, Spacing.sm)

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 10) {
                            ForEach(recentDistricts, id: \.district.id) { pair in
                                let moodAccent = profileMoodColor(pair.district.moodKey)
                                let poiCount = CangguPOICollection.load(for: pair.district.id)?.pois.count ?? 0
                                VStack(alignment: .leading, spacing: 0) {
                                    // Mini gradient header with mood color
                                    ZStack(alignment: .bottomLeading) {
                                        LinearGradient(
                                            colors: [moodAccent.opacity(0.70), moodAccent.opacity(0.22)],
                                            startPoint: .topLeading, endPoint: .bottomTrailing
                                        )
                                        .frame(height: 64)

                                        Image(systemName: "building.2.fill")
                                            .font(.system(size: 36, weight: .ultraLight))
                                            .foregroundStyle(Color.white.opacity(0.07))
                                            .frame(maxWidth: .infinity, alignment: .trailing)
                                            .padding(.trailing, 8)

                                        // 3D badge top-right
                                        HStack(spacing: 3) {
                                            Image(systemName: "cube.fill")
                                                .font(.system(size: 6, weight: .bold))
                                            Text("3D")
                                                .font(.system(size: 7, weight: .black, design: .monospaced))
                                        }
                                        .foregroundStyle(Color.metacityNeonCyan)
                                        .padding(.horizontal, 4).padding(.vertical, 2)
                                        .background(Color.black.opacity(0.40), in: Capsule())
                                        .frame(maxWidth: .infinity, maxHeight: 64, alignment: .topTrailing)
                                        .padding(5)

                                        // District name bottom-left
                                        Text(pair.district.displayName)
                                            .font(.system(size: 10, weight: .bold))
                                            .foregroundStyle(.white)
                                            .lineLimit(1)
                                            .padding(.horizontal, 7)
                                            .padding(.bottom, 5)
                                    }
                                    .clipShape(UnevenRoundedRectangle(topLeadingRadius: Radius.control, topTrailingRadius: Radius.control))

                                    // Footer: city + POI count
                                    HStack(spacing: 0) {
                                        Text(pair.city.displayName)
                                            .font(.system(size: 9))
                                            .foregroundStyle(Color.metacityTextSecondary)
                                            .lineLimit(1)
                                        Spacer(minLength: 2)
                                        if poiCount > 0 {
                                            HStack(spacing: 2) {
                                                Image(systemName: "mappin.circle.fill")
                                                    .font(.system(size: 7))
                                                Text("\(poiCount)")
                                                    .font(.system(size: 8, weight: .bold, design: .monospaced))
                                            }
                                            .foregroundStyle(Color.metacityNeonCyan.opacity(0.70))
                                        }
                                    }
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 6)
                                }
                                .frame(width: 110)
                                .background(Color.metacitySurface,
                                            in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                                .overlay(
                                    RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                                        .strokeBorder(moodAccent.opacity(0.25), lineWidth: 1)
                                )
                            }
                        }
                        .padding(.horizontal, Spacing.md)
                    }
                }
                .padding(.bottom, Spacing.sm)
            }
        }
    }

    // MARK: - Achievement badges

    private var badgesRow: some View {
        let visitedCount = viewModel.preferences.visitedDistrictIds.count
        let tripCount = planStore.plans.count
        let favCount = favStore.placeIds.count + favStore.poiIds.count

        let badges: [(icon: String, label: String, earned: Bool, progress: Double)] = [
            ("mappin.circle.fill",        "Explorateur",    visitedCount >= 1,  min(1.0, Double(visitedCount) / 1.0)),
            ("building.2.fill",          "Urbaniste",      visitedCount >= 5,  min(1.0, Double(visitedCount) / 5.0)),
            ("globe.europe.africa.fill", "Voyageur",       visitedCount >= 10, min(1.0, Double(visitedCount) / 10.0)),
            ("airplane.departure",       "Planificateur",  tripCount >= 1,     min(1.0, Double(tripCount) / 1.0)),
            ("star.fill",                "Collectionneur", favCount >= 5,      min(1.0, Double(favCount) / 5.0)),
            ("crown.fill",               "Maître voyageur", visitedCount >= 20, min(1.0, Double(visitedCount) / 20.0)),
        ]

        let earned = badges.filter(\.earned)
        let locked = badges.filter { !$0.earned }

        return VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack {
                Text("BADGES · \(earned.count)/\(badges.count)")
                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                    .foregroundStyle(Color.metacityTextTertiary)
                    .tracking(1.1)
                Spacer()
            }
            .padding(.horizontal, Spacing.md)
            .padding(.top, Spacing.sm)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: Spacing.sm) {
                    ForEach(earned, id: \.label) { badge in
                        ProfileBadge(icon: badge.icon, label: badge.label, earned: true, progress: badge.progress)
                    }
                    ForEach(locked.prefix(3), id: \.label) { badge in
                        ProfileBadge(icon: badge.icon, label: badge.label, earned: false, progress: badge.progress)
                    }
                }
                .padding(.horizontal, Spacing.md)
            }
        }
        .padding(.bottom, Spacing.sm)
    }

    // MARK: - Traveler profile

    private var travelSection: some View {
        let visitedIds = viewModel.preferences.visitedDistrictIds
        let visitedCities = CityManifest.shared.allCities
            .filter { city in city.districts.contains { visitedIds.contains($0.id) } }
        let discoverCities = CityManifest.shared.allCities
            .filter { $0.districts.contains { $0.dataBundled } }

        return VStack(alignment: .leading, spacing: Spacing.sm) {
            travelSectionLabel("MON PARCOURS")

            if visitedCities.isEmpty {
                HStack(spacing: 10) {
                    Image(systemName: "globe.europe.africa.fill")
                        .font(.system(size: 20))
                        .foregroundStyle(Color.metacityNeonCyan.opacity(0.50))
                    Text("Explore une ville 3D pour commencer ton parcours")
                        .font(.metacityCaption)
                        .foregroundStyle(Color.metacityTextTertiary)
                }
                .padding(Spacing.md)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.metacitySurface,
                             in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                .padding(.horizontal, Spacing.md)
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: Spacing.sm) {
                        ForEach(visitedCities) { city in
                            travelCityCard(city: city, visitedIds: visitedIds)
                        }
                    }
                    .padding(.horizontal, Spacing.md)
                }
            }

            // DESTINATIONS SUGGÉRÉES — personality-matched unvisited districts
            let allCities = CityManifest.shared.allCities
            let personality = viewModel.voyageurPersonality
            let suggestedIds: [String] = {
                switch personality {
                case .europeanFlaneur:      return ["VieuxBordeaux", "Montmartre", "CentroStorico"]
                case .tropicalNomad:        return ["Uluwatu", "Canggu", "Kraton"]
                case .urbanFuturist:        return ["Shibuya", "MidtownManhattan", "VancouverDowntown"]
                case .mediterraneanVoyager: return ["Salamanca", "CentroStorico", "Westminster"]
                case .heritageSeekerl:      return ["KotaTua", "Kraton", "Braga"]
                case .eclecticExplorer, .newExplorer:
                                            return ["LeMarais", "Shibuya", "Canggu"]
                }
            }()
            let suggestions: [(city: CityEntry, district: DistrictEntry)] = suggestedIds.compactMap { did in
                for city in allCities {
                    if let d = city.districts.first(where: {
                        $0.id == did && $0.dataBundled && !visitedIds.contains($0.id)
                    }) { return (city, d) }
                }
                return nil
            }

            if !suggestions.isEmpty {
                travelSectionLabel("DESTINATIONS SUGGÉRÉES")
                    .padding(.top, Spacing.xs)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: Spacing.sm) {
                        ForEach(suggestions, id: \.district.id) { pair in
                            suggestedDestinationCard(city: pair.city, district: pair.district)
                        }
                    }
                    .padding(.horizontal, Spacing.md)
                }
            }

            travelSectionLabel("DESTINATIONS 3D")
                .padding(.top, Spacing.xs)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: Spacing.sm) {
                    ForEach(discoverCities.prefix(6), id: \.id) { city in
                        travelDestinationChip(city: city)
                    }
                }
                .padding(.horizontal, Spacing.md)
            }
        }
        .padding(.top, Spacing.md)
        .padding(.bottom, Spacing.lg)
    }

    private func suggestedDestinationCard(city: CityEntry, district: DistrictEntry) -> some View {
        let accent = Self.moodAccentColor(moodKey: district.moodKey)
        return VStack(alignment: .leading, spacing: 0) {
            // Mood-tinted top strip
            accent.frame(height: 3)

            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 5) {
                    Circle().fill(accent).frame(width: 4, height: 4)
                    Text(city.displayName.uppercased())
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(accent)
                        .tracking(2)
                }
                Text(district.displayName)
                    .font(.system(size: 19, weight: .black))
                    .foregroundStyle(Color.metacityTextPrimary)
                    .lineLimit(1)
                Text(Self.architecturePeriodTag(moodKey: district.moodKey))
                    .font(.system(size: 7, weight: .medium, design: .monospaced))
                    .foregroundStyle(Color.white.opacity(0.36))
                    .tracking(0.8)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)

                Spacer(minLength: 6)

                HStack {
                    Text(district.moodKey)
                        .font(.system(size: 7, weight: .bold, design: .monospaced))
                        .foregroundStyle(accent.opacity(0.80))
                        .tracking(0.3)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 3)
                        .background(accent.opacity(0.12), in: Capsule())
                    Spacer()
                    Image(systemName: "arrow.right")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(accent)
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, 12)
            .padding(.bottom, 14)
        }
        .frame(width: 210, alignment: .topLeading)
        .background {
            ZStack {
                Color.metacitySurface
                LinearGradient(
                    colors: [accent.opacity(0.10), Color.clear],
                    startPoint: .topLeading, endPoint: .bottomTrailing
                )
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(accent.opacity(0.28), lineWidth: 1)
        )
    }

    private static func moodAccentColor(moodKey: String) -> Color {
        switch moodKey {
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
        case "skyscraperCorridor": return Color(red: 0.20, green: 0.66, blue: 1.00)
        case "beachResort":        return Color(red: 0.22, green: 0.92, blue: 0.74)
        case "sacredSite":         return Color(red: 0.88, green: 0.66, blue: 0.30)
        case "colonialSquare":     return Color(red: 0.88, green: 0.48, blue: 0.24)
        default:                   return Color.metacityPrimary
        }
    }

    private static func architecturePeriodTag(moodKey: String) -> String {
        switch moodKey {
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

    private func travelSectionLabel(_ text: String) -> some View {
        HStack(spacing: 6) {
            Rectangle()
                .fill(Color.metacityNeonCyan)
                .frame(width: 3, height: 14)
            Text(text)
                .font(.system(size: 10, weight: .bold, design: .monospaced))
                .foregroundStyle(Color.metacityTextTertiary)
                .tracking(1.5)
        }
        .padding(.horizontal, Spacing.md)
    }

    private func travelCityCard(city: CityEntry, visitedIds: Set<String>) -> some View {
        let count = city.districts.filter { visitedIds.contains($0.id) }.count
        let total = max(city.districts.count, 1)
        return VStack(alignment: .leading, spacing: 0) {
            // Mini gradient header
            ZStack(alignment: .bottomLeading) {
                LinearGradient(
                    colors: [Color.metacityNeonCyan.opacity(0.55), Color.metacityPrimary.opacity(0.25)],
                    startPoint: .topLeading, endPoint: .bottomTrailing
                )
                .frame(height: 44)
                Image(systemName: "building.2.fill")
                    .font(.system(size: 24, weight: .ultraLight))
                    .foregroundStyle(Color.white.opacity(0.10))
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .padding(.trailing, 6)
            }
            .clipShape(UnevenRoundedRectangle(topLeadingRadius: 12, topTrailingRadius: 12))

            VStack(alignment: .leading, spacing: 4) {
                Text(city.displayName)
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(Color.metacityTextPrimary)
                    .lineLimit(1)

                // District dot strip
                HStack(spacing: 3) {
                    ForEach(0..<min(total, 8), id: \.self) { idx in
                        Circle()
                            .fill(idx < count ? Color.metacityNeonCyan : Color.metacityBorder)
                            .frame(width: 5, height: 5)
                    }
                    if total > 8 {
                        Text("+")
                            .font(.system(size: 6, design: .monospaced))
                            .foregroundStyle(Color.metacityTextTertiary)
                    }
                }

                Text("\(count)/\(total)")
                    .font(.system(size: 7, weight: .bold, design: .monospaced))
                    .foregroundStyle(count > 0 ? Color.metacityNeonCyan.opacity(0.70) : Color.metacityTextTertiary)
            }
            .padding(.horizontal, 8)
            .padding(.top, 6)
            .padding(.bottom, 8)
        }
        .frame(width: 100)
        .background(Color.metacitySurface,
                     in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(Color.metacityNeonCyan.opacity(0.28), lineWidth: 1)
        )
    }

    private func travelDestinationChip(city: CityEntry) -> some View {
        let n = city.districts.filter { $0.dataBundled }.count
        return HStack(spacing: 8) {
            Image(systemName: "mappin.circle.fill")
                .foregroundStyle(Color.metacityNeonCyan)
                .font(.system(size: 13))
            VStack(alignment: .leading, spacing: 1) {
                Text(city.displayName)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.metacityTextPrimary)
                Text("\(n) district\(n > 1 ? "s" : "") 3D")
                    .font(.system(size: 9))
                    .foregroundStyle(Color.metacityTextTertiary)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(Color.metacitySurface,
                     in: RoundedRectangle(cornerRadius: 8, style: .continuous))
    }

    // MARK: - My Trips section

    private var tripsSection: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack {
                Text("MY TRIPS")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .tracking(2)
                    .foregroundStyle(Color.metacityTextSecondary)
                Spacer()
                Button {
                    openPlanner()
                } label: {
                    Text("See all")
                        .font(Font.metacityCaption.bold())
                        .foregroundStyle(Color.metacityPrimary)
                }
            }
            .padding(.horizontal, Spacing.md)

            // Upcoming trip countdown card
            if let next = planStore.plans.filter({ $0.isUpcoming || $0.isActive }).min(by: { $0.startDate < $1.startDate }) {
                Button { openPlanner(next.id) } label: {
                    TripCountdownCard(plan: next)
                }
                .buttonStyle(PressableScaleStyle())
                .padding(.horizontal, Spacing.md)
            }

            if planStore.plans.isEmpty {
                // Empty state CTA
                Button {
                    openPlanner()
                } label: {
                    HStack(spacing: Spacing.md) {
                        Image(systemName: "map.fill")
                            .font(.title3)
                            .foregroundStyle(Color.metacityPrimary.opacity(0.7))
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Plan your next trip")
                                .font(Font.metacityHeadline)
                                .foregroundStyle(Color.metacityTextPrimary)
                            Text("Organize destinations, activities and places by day")
                                .font(Font.metacityCaption)
                                .foregroundStyle(Color.metacityTextSecondary)
                        }
                        Spacer()
                        Image(systemName: "chevron.right")
                            .font(.caption)
                            .foregroundStyle(Color.metacityTextTertiary)
                    }
                    .padding(Spacing.md)
                    .background(Color.metacitySurface,
                                in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                }
                .buttonStyle(.plain)
                .padding(.horizontal, Spacing.md)
            } else {
                // Show up to 3 trips
                VStack(spacing: 0) {
                    ForEach(Array((planStore.active + planStore.upcoming + planStore.past).prefix(3))) { plan in
                        // A NavigationLink here was inert: Profile has no NavigationStack.
                        // Open the planner sheet deep-linked to this trip instead.
                        Button { openPlanner(plan.id) } label: {
                            HStack(spacing: Spacing.md) {
                                Circle()
                                    .fill(plan.isActive ? Color.metacitySuccess : (plan.isUpcoming ? Color.metacityPrimary : Color.metacityTextTertiary))
                                    .frame(width: 6, height: 6)
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(plan.title)
                                        .font(Font.metacityCaption.bold())
                                        .foregroundStyle(Color.metacityTextPrimary)
                                    Text("\(plan.destination) · \(plan.totalNights) \(plan.totalNights == 1 ? "night" : "nights")")
                                        .font(Font.metacityCaption)
                                        .foregroundStyle(Color.metacityTextSecondary)
                                }
                                Spacer()
                                Image(systemName: "chevron.right")
                                    .font(.caption2)
                                    .foregroundStyle(Color.metacityTextTertiary)
                            }
                            .padding(.horizontal, Spacing.md)
                            .padding(.vertical, Spacing.sm)
                            .contentShape(Rectangle())   // whole row is the hit area, not just the text
                        }
                        .buttonStyle(.plain)
                        if plan.id != (planStore.active + planStore.upcoming + planStore.past).prefix(3).last?.id {
                            Divider().padding(.leading, Spacing.md)
                        }
                    }
                    if planStore.plans.count > 3 {
                        Button {
                            openPlanner()
                        } label: {
                            Text("+ \(planStore.plans.count - 3) more trips")
                                .font(Font.metacityCaption.bold())
                                .foregroundStyle(Color.metacityPrimary)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, Spacing.sm)
                        }
                    }
                }
                .background(Color.metacitySurface,
                            in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                .padding(.horizontal, Spacing.md)
            }
        }
        .padding(.top, Spacing.md)
        .padding(.bottom, Spacing.sm)
        .sheet(item: $plannerRoute) { route in
            TravelPlannerView(initialPlanId: route.planId)
        }
    }

    /// Opens the planner sheet, optionally deep-linked to one trip's detail screen.
    private func openPlanner(_ planId: UUID? = nil) {
        plannerRoute = PlannerRoute(planId: planId)
    }

    // MARK: - Favorites section

    private var favoritesSection: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack {
                Text("FAVORIS")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .tracking(2)
                    .foregroundStyle(Color.metacityTextSecondary)
                Spacer()
                let total = favStore.totalCount
                if total > 0 {
                    Text("\(total) sauvegardés")
                        .font(Font.metacityCaption)
                        .foregroundStyle(Color.metacityTextTertiary)
                }
            }
            .padding(.horizontal, Spacing.md)

            if favStore.totalCount == 0 {
                HStack(spacing: Spacing.md) {
                    Image(systemName: "bookmark")
                        .font(.title3)
                        .foregroundStyle(Color.metacityTextTertiary.opacity(0.5))
                    Text("Sauvegarde des lieux et activités pour les retrouver ici.")
                        .font(Font.metacityBody)
                        .foregroundStyle(Color.metacityTextTertiary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(Spacing.md)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
                .padding(.horizontal, Spacing.md)
            } else {
                // Tab picker row
                let tabs: [(id: String, icon: String, count: Int, accent: Color)] = [
                    ("district", "cube.fill",          favStore.districtIds.count,  Color.indigo),
                    ("poi",      "mappin.and.ellipse",  favStore.poiIds.count,       Color.orange),
                    ("place",    "mappin.circle.fill",  favStore.placeIds.count,     Color.teal),
                    ("act",      "figure.walk",         favStore.activityIds.count,  Color.metacityPrimary)
                ].filter { $0.count > 0 }

                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: Spacing.sm) {
                        ForEach(tabs, id: \.id) { tab in
                            let isActive = favoritesTab == tab.id
                            Button { withAnimation(.easeInOut(duration: 0.14)) { favoritesTab = tab.id } } label: {
                                HStack(spacing: 5) {
                                    Image(systemName: tab.icon)
                                        .font(.system(size: 11, weight: .semibold))
                                    Text("\(tab.count)")
                                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                                }
                                .foregroundStyle(isActive ? .white : tab.accent)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .background(isActive ? tab.accent : tab.accent.opacity(0.12), in: Capsule())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.horizontal, Spacing.md)
                }

                // Content for active tab
                Group {
                    switch favoritesTab {
                    case "district":
                        let manifest = CityManifest.shared
                        let favDistricts: [(DistrictEntry, CityEntry)] = Array(favStore.districtIds.prefix(6)).compactMap { id in
                            for city in manifest.allCities {
                                if let d = city.districts.first(where: { $0.id == id }) { return (d, city) }
                            }
                            return nil
                        }
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: Spacing.sm) {
                                ForEach(favDistricts, id: \.0.id) { pair in
                                    HStack(spacing: 5) {
                                        Image(systemName: "cube.fill")
                                            .font(.system(size: 9, weight: .semibold))
                                            .foregroundStyle(Color.indigo)
                                        VStack(alignment: .leading, spacing: 1) {
                                            Text(pair.0.displayName)
                                                .font(.system(size: 11, weight: .semibold))
                                                .foregroundStyle(Color.metacityTextPrimary)
                                            Text(pair.1.displayName)
                                                .font(.system(size: 9))
                                                .foregroundStyle(Color.metacityTextSecondary)
                                        }
                                    }
                                    .padding(.horizontal, Spacing.sm)
                                    .padding(.vertical, 7)
                                    .background(Color.metacitySurface,
                                                in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                                    .overlay(RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                                        .strokeBorder(Color.indigo.opacity(0.25), lineWidth: 1))
                                }
                            }
                            .padding(.horizontal, Spacing.md)
                        }

                    case "poi":
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: Spacing.sm) {
                                ForEach(Array(favStore.poiIds.prefix(6)), id: \.self) { id in
                                    HStack(spacing: 4) {
                                        Image(systemName: "mappin.and.ellipse")
                                            .font(.system(size: 9, weight: .semibold))
                                            .foregroundStyle(Color.orange)
                                        Text(id)
                                            .font(.system(size: 11, weight: .semibold))
                                            .foregroundStyle(Color.metacityTextPrimary)
                                            .lineLimit(1)
                                    }
                                    .padding(.horizontal, Spacing.sm)
                                    .padding(.vertical, 7)
                                    .background(Color.metacitySurface,
                                                in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                                    .overlay(RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                                        .strokeBorder(Color.orange.opacity(0.25), lineWidth: 1))
                                }
                            }
                            .padding(.horizontal, Spacing.md)
                        }

                    default:
                        EmptyView()
                    }
                }
                .frame(height: 42)
            }
        }
        .padding(.top, Spacing.md)
        .padding(.bottom, Spacing.sm)
    }

    // MARK: - Pro links section

    private var proLinks: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack(spacing: 6) {
                Rectangle()
                    .fill(Color.metacityNeonCyan)
                    .frame(width: 3, height: 14)
                Text("LIENS PRO")
                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                    .foregroundStyle(Color.metacityTextTertiary)
                    .tracking(1.5)
            }
            .padding(.horizontal, Spacing.md)

            VStack(spacing: 0) {
                proLinkRow(icon: "arkit", label: "MetaCity — App 3D & RA")
                Divider().padding(.leading, 52)
                proLinkRow(icon: "globe", label: "OpenStreetMap Data")
                Divider().padding(.leading, 52)
                proLinkRow(icon: "chart.bar.xaxis", label: "\(viewModel.districtCount) districts · \(viewModel.cityCount) villes")
            }
            .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            .padding(.horizontal, Spacing.md)
        }
        .padding(.bottom, Spacing.lg)
    }

    private func proLinkRow(icon: String, label: String) -> some View {
        HStack(spacing: Spacing.md) {
            ZStack {
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .fill(Color.metacityNeonCyan.opacity(0.10))
                    .frame(width: 34, height: 34)
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(Color.metacityNeonCyan)
            }
            Text(label)
                .font(.metacityBody)
                .foregroundStyle(Color.metacityTextPrimary)
            Spacer()
            Image(systemName: "arrow.up.right")
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(Color.metacityTextTertiary)
        }
        .padding(.horizontal, Spacing.md)
        .padding(.vertical, 10)
    }

    // MARK: - Settings (collapsible)

    private var settingsToggle: some View {
        Button {
            withAnimation(.easeInOut(duration: 0.25)) { showSettings.toggle() }
        } label: {
            HStack {
                Image(systemName: "gearshape.fill")
                    .font(.system(size: 13))
                    .foregroundStyle(Color.metacityTextTertiary)
                Text(showSettings ? "Masquer les réglages" : "Réglages")
                    .font(.metacitySubheadline.weight(.medium))
                    .foregroundStyle(Color.metacityTextSecondary)
                Spacer()
                Image(systemName: showSettings ? "chevron.up" : "chevron.down")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(Color.metacityTextTertiary)
            }
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, Spacing.sm)
            .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            .padding(.horizontal, Spacing.md)
        }
        .buttonStyle(.plain)
        .padding(.bottom, showSettings ? 0 : Spacing.xl)
    }

    private var settingsSection: some View {
        VStack(spacing: Spacing.md) {
            // Avatar picker
            VStack(alignment: .leading, spacing: Spacing.sm) {
                settingsSectionHeader("Avatar")
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    HStack(spacing: Spacing.sm) {
                        ForEach(AvatarColorName.allCases, id: \.self) { colorName in
                            Circle()
                                .fill(colorName.color)
                                .frame(width: 28, height: 28)
                                .overlay(Circle().strokeBorder(Color.metacityTextPrimary, lineWidth: viewModel.preferences.avatarColorName == colorName ? 2 : 0))
                                .onTapGesture { viewModel.updatePreferences { $0.avatarColorName = colorName } }
                        }
                    }
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 6), spacing: Spacing.sm) {
                        ForEach(UserPreferences.symbolChoices, id: \.self) { symbol in
                            Image(systemName: symbol)
                                .font(.system(size: 18))
                                .foregroundStyle(Color.metacityTextPrimary)
                                .frame(width: 36, height: 36)
                                .background(viewModel.preferences.avatarSymbol == symbol ? Color.metacitySurfaceElevated : Color.clear, in: Circle())
                                .onTapGesture { viewModel.updatePreferences { $0.avatarSymbol = symbol } }
                        }
                    }
                }
                .padding(Spacing.md)
                .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            }

            // Bio
            VStack(alignment: .leading, spacing: Spacing.sm) {
                settingsSectionHeader("Bio")
                TextField("Ajoutez une courte bio", text: bioBinding, axis: .vertical)
                    .lineLimit(3, reservesSpace: true)
                    .font(.metacityBody)
                    .foregroundStyle(Color.metacityTextPrimary)
                    .padding(Spacing.md)
                    .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            }

            // Privacy
            VStack(alignment: .leading, spacing: Spacing.sm) {
                settingsSectionHeader("Confidentialité")
                VStack(spacing: 0) {
                    settingsRow { Toggle("Profil public", isOn: publicProfileBinding).tint(Color.metacityPrimary) }
                    Divider().padding(.leading, Spacing.md)
                    settingsRow { Toggle("Partager localisation", isOn: locationSharingBinding).tint(Color.metacityPrimary) }
                }
                .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            }

            // Security
            VStack(alignment: .leading, spacing: Spacing.sm) {
                settingsSectionHeader("Sécurité")
                settingsRow {
                    if viewModel.isBiometricAvailable {
                        Toggle("Requérir \(viewModel.biometryDisplayName)", isOn: biometricLockBinding).tint(Color.metacityPrimary)
                    } else {
                        HStack {
                            Text("Requérir \(viewModel.biometryDisplayName)").foregroundStyle(Color.metacityTextSecondary)
                            Spacer()
                            Text("Indisponible").font(.metacityCaption).foregroundStyle(Color.metacityTextTertiary)
                        }
                    }
                }
                .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            }
        }
        .padding(.horizontal, Spacing.md)
        .padding(.vertical, Spacing.md)
    }

    private var logoutSection: some View {
        PrimaryButton(title: "Se déconnecter", isLoading: isLoggingOut) {
            Task {
                isLoggingOut = true
                await viewModel.logout()
                isLoggingOut = false
            }
        }
        .padding(.horizontal, Spacing.md)
        .padding(.bottom, Spacing.xl + 40)
    }

    // MARK: - Locked view

    private var lockedView: some View {
        VStack(spacing: Spacing.lg) {
            Image(systemName: viewModel.biometryDisplayName == "Face ID" ? "faceid" : "touchid")
                .font(.system(size: 48))
                .foregroundStyle(Color.metacityNeonCyan)
            Text("Profil verrouillé")
                .font(.metacityTitle)
                .foregroundStyle(Color.metacityTextPrimary)
            Text("Déverrouillez avec \(viewModel.biometryDisplayName) pour voir votre passeport et vos réglages.")
                .font(.metacitySubheadline)
                .foregroundStyle(Color.metacityTextSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, Spacing.xl)
            PrimaryButton(title: "Déverrouiller", isLoading: false) {
                Task { await viewModel.unlock() }
            }
            .padding(.horizontal, Spacing.xl)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    // MARK: - Helpers

    private func settingsSectionHeader(_ title: String) -> some View {
        Text(title.uppercased())
            .font(.system(size: 10, weight: .bold, design: .monospaced))
            .foregroundStyle(Color.metacityTextTertiary)
            .tracking(1.5)
    }

    private func settingsRow<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        content()
            .font(.metacityBody)
            .foregroundStyle(Color.metacityTextPrimary)
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, 10)
    }

    // MARK: - Bindings

    private var bioBinding: Binding<String> {
        Binding(get: { viewModel.preferences.bio },
                set: { newValue in viewModel.updatePreferences { $0.bio = newValue } })
    }

    private var publicProfileBinding: Binding<Bool> {
        Binding(get: { viewModel.preferences.isProfilePublic },
                set: { newValue in viewModel.updatePreferences { $0.isProfilePublic = newValue } })
    }

    private var locationSharingBinding: Binding<Bool> {
        Binding(get: { viewModel.preferences.isLocationSharingEnabled },
                set: { newValue in viewModel.updatePreferences { $0.isLocationSharingEnabled = newValue } })
    }

    private var biometricLockBinding: Binding<Bool> {
        Binding(get: { viewModel.preferences.isBiometricLockEnabled },
                set: { newValue in viewModel.updatePreferences { $0.isBiometricLockEnabled = newValue } })
    }

    private func profileMoodColor(_ mood: String) -> Color {
        switch mood {
        case "shibuyaNeon":   return Color.metacityPrimary
        case "sacredSite":    return Color(red: 0.80, green: 0.55, blue: 0.20)
        case "tropicalEden":  return Color(red: 0.22, green: 0.72, blue: 0.42)
        case "desertSands":   return Color(red: 0.85, green: 0.60, blue: 0.25)
        case "arcticLight":   return Color(red: 0.55, green: 0.80, blue: 0.95)
        default:              return Color.metacityPrimary
        }
    }
}

// MARK: - HUD scan grid overlay

private struct HUDScanGridOverlay: View {
    var body: some View {
        Canvas { context, size in
            let step: CGFloat = 24
            var x: CGFloat = 0
            while x < size.width {
                var path = Path()
                path.move(to: CGPoint(x: x, y: 0))
                path.addLine(to: CGPoint(x: x, y: size.height))
                context.stroke(path, with: .color(.white.opacity(0.035)), lineWidth: 0.5)
                x += step
            }
            var y: CGFloat = 0
            while y < size.height {
                var path = Path()
                path.move(to: CGPoint(x: 0, y: y))
                path.addLine(to: CGPoint(x: size.width, y: y))
                context.stroke(path, with: .color(.white.opacity(0.035)), lineWidth: 0.5)
                y += step
            }
        }
        .allowsHitTesting(false)
    }
}

// MARK: - Pro KPI card

private struct ProKPICard: View {
    let value: String
    let total: Int?
    let label: String
    let icon: String
    let accent: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                ZStack {
                    Circle()
                        .fill(accent.opacity(0.14))
                        .frame(width: 26, height: 26)
                    Image(systemName: icon)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(accent)
                }
                Spacer()
                if let total {
                    Text("/ \(total)")
                        .font(.system(size: 10, design: .monospaced))
                        .foregroundStyle(Color.metacityTextTertiary)
                }
            }
            HStack(alignment: .firstTextBaseline, spacing: 2) {
                Text(value)
                    .font(.system(size: 26, weight: .bold, design: .rounded))
                    .foregroundStyle(Color.metacityTextPrimary)
            }
            Text(label)
                .font(.system(size: 10, weight: .medium))
                .foregroundStyle(Color.metacityTextSecondary)
                .lineLimit(1)
                .minimumScaleFactor(0.8)

            // Progress bar when total is set
            if let total, total > 0, let intValue = Int(value) {
                let fraction = min(Double(intValue) / Double(total), 1.0)
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        RoundedRectangle(cornerRadius: 1.5)
                            .fill(accent.opacity(0.14))
                            .frame(height: 3)
                        RoundedRectangle(cornerRadius: 1.5)
                            .fill(accent)
                            .frame(width: geo.size.width * fraction, height: 3)
                    }
                }
                .frame(height: 3)
            }
        }
        .padding(Spacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                .fill(Color.metacitySurfaceElevated)
                .overlay(
                    LinearGradient(
                        colors: [accent.opacity(0.08), Color.clear],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                    .clipShape(RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                )
        )
        .overlay(
            RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                .strokeBorder(accent.opacity(0.20), lineWidth: 1)
        )
    }

}

// MARK: - Trip countdown card

private struct TripCountdownCard: View {
    let plan: TravelPlan

    private var daysUntil: Int {
        Calendar.current.dateComponents([.day], from: Date(), to: plan.startDate).day ?? 0
    }

    private static let dateFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "d MMM"
        f.locale = Locale(identifier: "fr_FR")
        return f
    }()

    private var accent: Color {
        plan.isActive ? Color.metacityNeonCyan : Color.metacityPrimary
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Gradient header slab
            ZStack(alignment: .bottomLeading) {
                LinearGradient(
                    colors: [accent.opacity(0.72), accent.opacity(0.22)],
                    startPoint: .topLeading, endPoint: .bottomTrailing
                )
                .frame(height: 56)

                Image(systemName: plan.isActive ? "airplane" : "suitcase.fill")
                    .font(.system(size: 42, weight: .ultraLight))
                    .foregroundStyle(Color.white.opacity(0.08))
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .padding(.trailing, 12)

                HStack(spacing: 8) {
                    if plan.isActive {
                        HStack(spacing: 4) {
                            Circle().fill(Color.metacityNeonCyan).frame(width: 5, height: 5)
                            Text("EN COURS")
                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                .foregroundStyle(Color.metacityNeonCyan)
                                .tracking(1.0)
                        }
                        .padding(.horizontal, 6).padding(.vertical, 3)
                        .background(Color.black.opacity(0.30), in: Capsule())
                    } else {
                        HStack(spacing: 3) {
                            Text("\(max(daysUntil, 0))")
                                .font(.system(size: 18, weight: .black, design: .monospaced))
                                .foregroundStyle(.white)
                            Text("j")
                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                .foregroundStyle(Color.white.opacity(0.70))
                        }
                    }
                    if let city = CityManifest.shared.city(id: plan.destinationId) {
                        Text(city.displayName.uppercased())
                            .font(.system(size: 11, weight: .black, design: .monospaced))
                            .foregroundStyle(.white)
                            .tracking(0.6)
                    }
                }
                .padding(.horizontal, 12)
                .padding(.bottom, 10)
            }
            .clipShape(UnevenRoundedRectangle(topLeadingRadius: Radius.card, topTrailingRadius: Radius.card))

            HStack(spacing: Spacing.md) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(plan.title)
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(Color.metacityTextPrimary)
                        .lineLimit(1)
                    Text("\(Self.dateFormatter.string(from: plan.startDate)) – \(Self.dateFormatter.string(from: plan.endDate))  ·  \(plan.totalNights) \(plan.totalNights.frNoun("nuit"))")
                        .font(.system(size: 10))
                        .foregroundStyle(Color.metacityTextSecondary)
                }

                Spacer()

                // Completion ring
                ZStack {
                    Circle()
                        .stroke(accent.opacity(0.20), lineWidth: 3)
                    Circle()
                        .trim(from: 0, to: plan.completionFraction)
                        .stroke(accent, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    Text("\(Int(plan.completionFraction * 100))%")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(accent)
                }
                .frame(width: 38, height: 38)
            }
            .padding(Spacing.md)

            // District chips strip
            if !plan.referencedDistrictIds.isEmpty {
                let manifest = CityManifest.shared
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 4) {
                        ForEach(plan.referencedDistrictIds.prefix(4), id: \.self) { id in
                            if let district = manifest.district(id: id) {
                                HStack(spacing: 3) {
                                    Image(systemName: "building.2")
                                        .font(.system(size: 7, weight: .semibold))
                                    Text(district.displayName)
                                        .font(.system(size: 9, weight: .semibold))
                                }
                                .foregroundStyle(accent.opacity(0.80))
                                .padding(.horizontal, 6)
                                .padding(.vertical, 3)
                                .background(accent.opacity(0.10), in: Capsule())
                            }
                        }
                    }
                    .padding(.horizontal, Spacing.md)
                }
                .padding(.bottom, Spacing.sm)
            }
        }
        .background(accent.opacity(0.08), in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                .strokeBorder(accent.opacity(0.22), lineWidth: 1)
        )
    }
}

// MARK: - District badge (refactored from DistrictStamp)

private struct DistrictBadge: View {
    let district: DistrictEntry
    let visited: Bool

    var body: some View {
        VStack(spacing: 4) {
            ZStack {
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .fill(visited
                          ? Color.metacityNeonCyan.opacity(0.12)
                          : Color.metacitySurface)
                    .overlay(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .strokeBorder(
                                visited
                                    ? Color.metacityNeonCyan.opacity(0.45)
                                    : Color.metacityBorder,
                                lineWidth: 1
                            )
                    )
                    .frame(height: 52)

                if visited {
                    Image(systemName: "checkmark.seal.fill")
                        .font(.system(size: 20))
                        .foregroundStyle(Color.metacityNeonCyan)
                } else {
                    Image(systemName: "seal")
                        .font(.system(size: 20))
                        .foregroundStyle(Color.metacityTextTertiary.opacity(0.35))
                }
            }
            Text(district.displayName)
                .font(.system(size: 9, weight: .medium, design: .monospaced))
                .foregroundStyle(visited ? Color.metacityTextPrimary : Color.metacityTextTertiary)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
        }
    }
}

// MARK: - Profile badge chip

private struct ProfileBadge: View {
    let icon: String
    let label: String
    let earned: Bool
    var progress: Double = 1.0

    private let gold = Color(red: 1.0, green: 0.80, blue: 0.20)

    var body: some View {
        VStack(spacing: 5) {
            ZStack {
                // Glow ring for earned badges
                if earned {
                    Circle()
                        .fill(gold.opacity(0.22))
                        .frame(width: 56, height: 56)
                        .blur(radius: 6)
                }
                Circle()
                    .fill(earned ? gold.opacity(0.16) : Color.metacitySurface)
                    .frame(width: 48, height: 48)
                    .overlay(
                        Circle().strokeBorder(
                            earned ? gold.opacity(0.55) : Color.metacityBorder,
                            lineWidth: earned ? 1.5 : 1
                        )
                    )
                Image(systemName: icon)
                    .font(.system(size: 20, weight: earned ? .semibold : .thin))
                    .foregroundStyle(earned ? gold : Color.metacityTextTertiary.opacity(0.30))
                    .symbolEffect(.pulse, isActive: earned)

                // Lock overlay for locked badges
                if !earned {
                    Circle()
                        .fill(Color.black.opacity(0.30))
                        .frame(width: 48, height: 48)
                    Image(systemName: "lock.fill")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(Color.white.opacity(0.35))
                        .offset(x: 14, y: 14)
                }
            }
            Text(label)
                .font(.system(size: 9, weight: earned ? .semibold : .regular))
                .foregroundStyle(earned ? Color.white.opacity(0.85) : Color.metacityTextTertiary.opacity(0.40))
                .lineLimit(1)
                .frame(width: 64)
                .multilineTextAlignment(.center)

            // XP micro progress bar
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule()
                        .fill(Color.white.opacity(0.08))
                        .frame(height: 3)
                    Capsule()
                        .fill(earned ? gold.opacity(0.80) : Color.metacityPrimary.opacity(0.55))
                        .frame(width: geo.size.width * min(progress, 1.0), height: 3)
                }
            }
            .frame(width: 48, height: 3)
        }
        .opacity(earned ? 1.0 : 0.60)
    }
}

#Preview {
    ProfileView(viewModel: AppEnvironment().makeProfileViewModel(session: SessionStore(authRepository: MockAuthRepository())))
        .preferredColorScheme(.dark)
}
