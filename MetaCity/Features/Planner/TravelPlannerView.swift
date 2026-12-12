import SwiftUI

// MARK: - Root planner view

struct TravelPlannerView: View {
    @StateObject private var store = TravelPlanStore.shared
    @State private var showCreate = false
    /// Plan ids pushed on the stack.
    @State private var path: [UUID] = []
    /// Trip to open as soon as the planner appears (deep link from Profile). Consumed once, so
    /// popping back to the list doesn't push it again. A pre-populated `path` / pre-set
    /// `navigationDestination(isPresented:)` were both ignored when presented inside a sheet.
    @State private var pendingPlanId: UUID?

    /// Pass a plan id to open the planner already pushed on that trip's detail screen.
    init(initialPlanId: UUID? = nil) {
        _pendingPlanId = State(initialValue: initialPlanId)
    }

    var body: some View {
        NavigationStack(path: $path) {
            ZStack {
                Color.metacityBackground.ignoresSafeArea()
                content
            }
            .task {
                guard let id = pendingPlanId else { return }
                pendingPlanId = nil
                path.append(id)
            }
            .navigationTitle("Travel Planner")
            .navigationBarTitleDisplayMode(.large)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showCreate = true } label: {
                        Image(systemName: "plus")
                            .foregroundStyle(Color.metacityPrimary)
                    }
                    .accessibilityLabel("New trip")
                }
            }
            .sheet(isPresented: $showCreate) {
                CreateTripSheet { plan in
                    store.save(plan)
                }
            }
            .navigationDestination(for: UUID.self) { planId in
                TravelPlanDetailView(planId: planId)
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if store.plans.isEmpty {
            emptyState
        } else {
            planList
        }
    }

    private var emptyState: some View {
        VStack(spacing: Spacing.xl) {
            Spacer()
            // Illustrated icon stack
            ZStack {
                Circle()
                    .fill(Color.metacityPrimary.opacity(0.08))
                    .frame(width: 120, height: 120)
                Circle()
                    .strokeBorder(Color.metacityPrimary.opacity(0.18), lineWidth: 1)
                    .frame(width: 120, height: 120)
                VStack(spacing: 4) {
                    Image(systemName: "airplane.departure")
                        .font(.system(size: 32, weight: .light))
                        .foregroundStyle(Color.metacityPrimary)
                    Image(systemName: "mappin.and.ellipse")
                        .font(.system(size: 14, weight: .light))
                        .foregroundStyle(Color.metacityNeonCyan.opacity(0.70))
                }
            }

            VStack(spacing: Spacing.sm) {
                Text("Aucun voyage planifié")
                    .font(Font.metacityTitle3)
                    .foregroundStyle(Color.metacityTextPrimary)
                Text("Crée ton premier voyage pour organiser\ntes destinations, activités et lieux par jour.")
                    .font(Font.metacityBody)
                    .foregroundStyle(Color.metacityTextSecondary)
                    .multilineTextAlignment(.center)
            }

            Button {
                showCreate = true
            } label: {
                Label("Planifier un voyage", systemImage: "plus")
                    .font(Font.metacityHeadline)
                    .foregroundStyle(.white)
                    .padding(.horizontal, Spacing.xl)
                    .padding(.vertical, Spacing.md)
                    .background(Color.metacityPrimary, in: Capsule())
                    .shadow(color: Color.metacityPrimary.opacity(0.35), radius: 10, y: 4)
            }
            Spacer()
        }
        .padding(Spacing.xl)
    }

    private var planList: some View {
        ScrollView {
            LazyVStack(spacing: 0, pinnedViews: .sectionHeaders) {
                plannerSummary
                if !store.active.isEmpty {
                    Section {
                        ForEach(store.active) { plan in tripRow(plan) }
                    } header: {
                        sectionHeader("Active", count: store.active.count)
                    }
                }
                if !store.upcoming.isEmpty {
                    Section {
                        ForEach(store.upcoming) { plan in tripRow(plan) }
                    } header: {
                        sectionHeader("Upcoming", count: store.upcoming.count)
                    }
                }
                if !store.past.isEmpty {
                    Section {
                        ForEach(store.past) { plan in tripRow(plan) }
                    } header: {
                        sectionHeader("Past", count: store.past.count)
                    }
                }
            }
            .padding(.vertical, Spacing.sm)
        }
    }

    private func tripRow(_ plan: TravelPlan) -> some View {
        TripCard(plan: plan)
            .clipShape(RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                    .strokeBorder(Color.metacityBorder, lineWidth: 1)
            )
            .shadow(color: .black.opacity(0.10), radius: 4, y: 2)
            .padding(.horizontal, Spacing.lg)
            .padding(.vertical, Spacing.xs)
            .onTapGesture { path.append(plan.id) }
    }

    private var plannerSummary: some View {
        let nights = store.plans.reduce(0) { $0 + $1.totalNights }
        let destinations = Set(store.plans.map(\.destinationId)).count
        let items = store.plans.reduce(0) { $0 + $1.totalItems }
        return HStack(spacing: 0) {
            summaryTile(icon: "suitcase.fill", value: "\(store.plans.count)", label: "VOYAGES", accent: .metacityPrimary)
            Divider().frame(height: 30)
            summaryTile(icon: "moon.fill", value: "\(nights)", label: "NUITS", accent: .metacityNeonCyan)
            Divider().frame(height: 30)
            summaryTile(icon: "globe.europe.africa.fill", value: "\(destinations)", label: "VILLES", accent: .metacitySuccess)
            Divider().frame(height: 30)
            summaryTile(icon: "checkmark.circle.fill", value: "\(items)", label: "ÉTAPES", accent: .metacityWarning)
        }
        .padding(.vertical, Spacing.md)
        .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                .strokeBorder(Color.metacityBorder, lineWidth: 1)
        )
        .padding(.horizontal, Spacing.lg)
        .padding(.top, Spacing.xs)
        .padding(.bottom, Spacing.sm)
    }

    private func summaryTile(icon: String, value: String, label: String, accent: Color) -> some View {
        VStack(spacing: 3) {
            Image(systemName: icon)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(accent)
            Text(value)
                .font(.system(size: 17, weight: .black, design: .rounded))
                .foregroundStyle(Color.metacityTextPrimary)
            Text(label)
                .font(.system(size: 7, weight: .bold, design: .monospaced))
                .foregroundStyle(Color.metacityTextTertiary)
                .tracking(0.6)
        }
        .frame(maxWidth: .infinity)
    }

    private func sectionHeader(_ title: String, count: Int = 0) -> some View {
        let (accent, icon): (Color, String) = {
            switch title.lowercased() {
            case "active":   return (.metacityNeonCyan, "airplane")
            case "upcoming": return (.metacityPrimary, "calendar")
            default:         return (.metacityTextTertiary, "checkmark.circle")
            }
        }()
        return HStack(spacing: 6) {
            Image(systemName: icon)
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(accent)
            Text(title.uppercased())
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .foregroundStyle(accent)
                .tracking(1.2)
            if count > 0 {
                Text("\(count)")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(accent.opacity(0.70))
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2)
                    .background(accent.opacity(0.14), in: Capsule())
            }
            Spacer()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Spacing.lg)
        .padding(.vertical, Spacing.sm)
        .background(Color.metacityBackground)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(accent.opacity(0.15))
                .frame(height: 1)
                .padding(.horizontal, Spacing.lg)
        }
    }
}

// MARK: - Trip card

struct TripCard: View {
    let plan: TravelPlan

    private var dateRange: String {
        let f = DateFormatter()
        f.dateStyle = .medium
        f.timeStyle = .none
        return "\(f.string(from: plan.startDate)) → \(f.string(from: plan.endDate))"
    }

    private var statusColor: Color {
        if plan.isActive { return .metacitySuccess }
        if plan.isUpcoming { return .metacityPrimary }
        return .metacityTextTertiary
    }

    private var statusLabel: String {
        if plan.isActive { return "NOW" }
        guard plan.isUpcoming else { return "Past" }
        let days = Calendar.current.dateComponents([.day], from: Date(), to: plan.startDate).day ?? 0
        return days <= 30 ? "in \(days)d" : "Upcoming"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Destination gradient header
            ZStack(alignment: .bottomLeading) {
                LinearGradient(
                    colors: [statusColor.opacity(0.60), statusColor.opacity(0.18)],
                    startPoint: .topLeading, endPoint: .bottomTrailing
                )
                .frame(maxWidth: .infinity)
                .frame(height: 64)

                Image(systemName: plan.isActive ? "airplane" : "suitcase.fill")
                    .font(.system(size: 48, weight: .ultraLight))
                    .foregroundStyle(Color.white.opacity(0.07))
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .padding(.trailing, 12)

                // Bottom content
                HStack(alignment: .bottom, spacing: 6) {
                    VStack(alignment: .leading, spacing: 1) {
                        if let city = CityManifest.shared.city(id: plan.destinationId) {
                            Text(city.displayName.uppercased())
                                .font(.system(size: 11, weight: .black, design: .monospaced))
                                .foregroundStyle(Color.white.opacity(0.90))
                                .tracking(1.2)
                        }
                        Text(plan.title)
                            .font(.system(size: 9, weight: .medium))
                            .foregroundStyle(Color.white.opacity(0.55))
                            .lineLimit(1)
                    }
                    Spacer()
                    HStack(spacing: 4) {
                        if plan.isActive {
                            Circle()
                                .fill(Color.metacitySuccess)
                                .frame(width: 5, height: 5)
                                .symbolEffect(.pulse)
                        }
                        Text(statusLabel)
                            .font(.system(size: 8, weight: .bold, design: .monospaced))
                            .foregroundStyle(statusColor)
                    }
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(Color.black.opacity(0.30), in: Capsule())
                }
                .padding(.horizontal, Spacing.md)
                .padding(.bottom, 8)
            }
            .clipShape(UnevenRoundedRectangle(topLeadingRadius: Radius.card, topTrailingRadius: Radius.card))

            HStack(spacing: Spacing.md) {
                // Completion ring
                ZStack {
                    Circle()
                        .stroke(statusColor.opacity(0.18), lineWidth: 3)
                    Circle()
                        .trim(from: 0, to: plan.completionFraction)
                        .stroke(statusColor, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    Text("\(Int(plan.completionFraction * 100))%")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(statusColor)
                }
                .frame(width: 36, height: 36)

                VStack(alignment: .leading, spacing: 4) {
                    Text(dateRange)
                        .font(Font.metacityCaption)
                        .foregroundStyle(Color.metacityTextTertiary)
                    // Stats row
                    HStack(spacing: 8) {
                        statBadge(value: "\(plan.totalNights)", unit: plan.totalNights.frNoun("nuit"), icon: "moon.fill")
                        statBadge(value: "\(plan.totalItems)", unit: plan.totalItems.frNoun("étape"), icon: "checkmark.circle.fill")
                        if !plan.referencedDistrictIds.isEmpty {
                            let districtCount = plan.referencedDistrictIds.count
                            statBadge(value: "\(districtCount)", unit: districtCount.frNoun("quartier"), icon: "building.2.fill")
                        }
                    }
                    .padding(.top, 2)
                }

                Image(systemName: "chevron.right")
                    .font(.caption)
                    .foregroundStyle(Color.metacityTextTertiary)
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.top, Spacing.md)
            .padding(.bottom, plan.referencedDistrictIds.isEmpty ? Spacing.md : Spacing.sm)

            // Daily completion dot strip
            if plan.days.count > 0 {
                HStack(spacing: 3) {
                    ForEach(plan.days) { day in
                        let filled = !day.items.isEmpty
                        RoundedRectangle(cornerRadius: 1.5)
                            .fill(filled ? statusColor : statusColor.opacity(0.14))
                            .frame(height: 4)
                    }
                }
                .padding(.horizontal, Spacing.lg)
                .padding(.bottom, Spacing.xs)
            }

            // District chips strip
            if !plan.referencedDistrictIds.isEmpty {
                let manifest = CityManifest.shared
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 5) {
                        ForEach(plan.referencedDistrictIds.prefix(5), id: \.self) { id in
                            if let district = manifest.district(id: id) {
                                let chipAccent: Color = district.dataBundled ? .metacityNeonCyan : statusColor
                                HStack(spacing: 3) {
                                    Image(systemName: district.dataBundled ? "cube.fill" : "building.2")
                                        .font(.system(size: 7, weight: .semibold))
                                    Text(district.displayName)
                                        .font(.system(size: 9, weight: .semibold))
                                    if district.dataBundled {
                                        Text("3D")
                                            .font(.system(size: 6, weight: .black, design: .monospaced))
                                            .padding(.horizontal, 2)
                                            .padding(.vertical, 1)
                                            .background(Color.metacityNeonCyan.opacity(0.20), in: Capsule())
                                    }
                                }
                                .foregroundStyle(chipAccent.opacity(0.90))
                                .padding(.horizontal, 6)
                                .padding(.vertical, 3)
                                .background(chipAccent.opacity(0.10), in: Capsule())
                                .overlay(Capsule().strokeBorder(chipAccent.opacity(0.25), lineWidth: 1))
                            }
                        }
                    }
                    .padding(.horizontal, Spacing.lg)
                }
                .padding(.bottom, Spacing.md)
            }
        }
        .background(Color.metacitySurface)
        .contentShape(Rectangle())
    }

    private func statBadge(value: String, unit: String, icon: String) -> some View {
        HStack(spacing: 3) {
            Image(systemName: icon)
                .font(.system(size: 8, weight: .semibold))
            Text("\(value) \(unit)")
                .font(.system(size: 9, weight: .semibold, design: .monospaced))
        }
        .foregroundStyle(statusColor.opacity(0.70))
        .padding(.horizontal, 6)
        .padding(.vertical, 3)
        .background(statusColor.opacity(0.08), in: Capsule())
    }
}

// MARK: - Create trip sheet

struct CreateTripSheet: View {
    var onSave: (TravelPlan) -> Void
    @Environment(\.dismiss) private var dismiss

    @State private var title = ""
    @State private var destinationId = ""
    @State private var destinationName = ""
    @State private var startDate = Date()
    @State private var endDate = Calendar.current.date(byAdding: .day, value: 3, to: Date()) ?? Date()
    @State private var showCityPicker = false

    private let cities = CityManifest.shared.allCities

    var body: some View {
        NavigationStack {
            ZStack {
                Color.metacityBackground.ignoresSafeArea()
                Form {
                    Section("Trip details") {
                        TextField("Trip name", text: $title)
                            .foregroundStyle(Color.metacityTextPrimary)
                        Button {
                            showCityPicker = true
                        } label: {
                            HStack {
                                Text(destinationName.isEmpty ? "Choose destination" : destinationName)
                                    .foregroundStyle(destinationName.isEmpty ? Color.metacityTextTertiary : Color.metacityTextPrimary)
                                Spacer()
                                Image(systemName: "chevron.right").foregroundStyle(Color.metacityTextTertiary)
                            }
                        }
                    }
                    Section("Dates") {
                        DatePicker("Start", selection: $startDate, displayedComponents: .date)
                        DatePicker("End", selection: $endDate, in: startDate..., displayedComponents: .date)
                    }
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle("New Trip")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Create") {
                        let name = title.isEmpty ? "\(destinationName) Trip" : title
                        let plan = TravelPlan.makeNew(
                            destination: destinationName.isEmpty ? "My Trip" : destinationName,
                            destinationId: destinationId,
                            start: startDate,
                            end: endDate
                        )
                        var named = plan
                        named.title = name
                        onSave(named)
                        dismiss()
                    }
                    .disabled(destinationName.isEmpty)
                }
            }
            .sheet(isPresented: $showCityPicker) {
                CityPickerSheet { city in
                    destinationId = city.id
                    destinationName = city.displayName
                    if title.isEmpty { title = "\(city.displayName) Trip" }
                }
            }
        }
    }
}

// MARK: - City picker

struct CityPickerSheet: View {
    var onSelect: (CityEntry) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    @State private var hovered: String? = nil

    private var filtered: [CityEntry] {
        let all = CityManifest.shared.allCities
        let key = query.searchKey
        guard !key.isEmpty else { return all }
        return all.filter { $0.displayName.searchKey.contains(key) }
    }

    private let cols = [GridItem(.flexible()), GridItem(.flexible())]

    var body: some View {
        NavigationStack {
            ZStack {
                Color.metacityBackground.ignoresSafeArea()
                ScrollView {
                    LazyVGrid(columns: cols, spacing: Spacing.md) {
                        ForEach(filtered) { city in
                            Button {
                                onSelect(city)
                                dismiss()
                            } label: {
                                ZStack(alignment: .bottomLeading) {
                                    // Gradient slab
                                    LinearGradient(
                                        colors: [Color.metacityPrimary.opacity(0.55), Color.metacityPrimary.opacity(0.18)],
                                        startPoint: .topLeading, endPoint: .bottomTrailing
                                    )
                                    .frame(height: 90)
                                    .clipShape(RoundedRectangle(cornerRadius: Radius.card, style: .continuous))

                                    // Large decorative globe icon
                                    Image(systemName: "globe.europe.africa")
                                        .font(.system(size: 42, weight: .ultraLight))
                                        .foregroundStyle(Color.white.opacity(0.10))
                                        .frame(maxWidth: .infinity, alignment: .trailing)
                                        .padding(.trailing, 8)

                                    // City name + district count
                                    VStack(alignment: .leading, spacing: 3) {
                                        Text(city.displayName)
                                            .font(.system(size: 14, weight: .bold))
                                            .foregroundStyle(Color.white)
                                        HStack(spacing: 4) {
                                            Image(systemName: "building.2")
                                                .font(.system(size: 8, weight: .semibold))
                                            Text("\(city.districts.count) \(city.districts.count.frNoun("quartier"))")
                                                .font(.system(size: 9, design: .monospaced))
                                        }
                                        .foregroundStyle(Color.white.opacity(0.70))
                                    }
                                    .padding(10)
                                }
                            }
                            .buttonStyle(PressableScaleStyle())
                        }
                    }
                    .padding(Spacing.md)
                }
            }
            .navigationTitle("Destination")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Annuler") { dismiss() }
                }
            }
            .searchable(text: $query, prompt: "Rechercher une ville…")
        }
    }
}
