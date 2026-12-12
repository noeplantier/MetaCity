import SwiftUI

// MARK: - Plan detail — day-by-day itinerary

struct TravelPlanDetailView: View {
    let planId: UUID
    @StateObject private var store = TravelPlanStore.shared
    @State private var selectedDay: UUID?
    @State private var showAddItem = false
    @State private var showEditPlan = false
    @Environment(\.dismiss) private var dismiss

    private var plan: TravelPlan? {
        store.plans.first { $0.id == planId }
    }

    var body: some View {
        Group {
            if let plan {
                content(plan: plan)
            } else {
                Text("Trip not found")
                    .foregroundStyle(Color.metacityTextSecondary)
            }
        }
        .background(Color.metacityBackground.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder
    private func content(plan: TravelPlan) -> some View {
        ScrollView {
            VStack(spacing: 0) {
                tripHeader(plan: plan)
                if plan.isActive, let nextBanner = nextStepBanner(plan: plan) {
                    nextBanner
                        .padding(.horizontal, Spacing.lg)
                        .padding(.top, Spacing.md)
                        .padding(.bottom, Spacing.xs)
                }
                dayTimeline(plan: plan)
            }
        }
        .navigationTitle(plan.title)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button { showEditPlan = true } label: {
                        Label("Edit trip", systemImage: "pencil")
                    }
                    Button(role: .destructive) {
                        store.delete(plan)
                        dismiss()
                    } label: {
                        Label("Delete trip", systemImage: "trash")
                    }
                } label: {
                    Image(systemName: "ellipsis.circle")
                        .foregroundStyle(Color.metacityPrimary)
                        .accessibilityLabel("Trip options")
                }
            }
        }
        .sheet(isPresented: $showAddItem) {
            if let dayId = selectedDay {
                AddItemSheet(planId: planId, dayId: dayId)
            }
        }
    }

    private func nextStepBanner(plan: TravelPlan) -> AnyView? {
        let today = Date()
        let upcoming = plan.days.filter { $0.date >= Calendar.current.startOfDay(for: today) }
        guard let nextDay = upcoming.first(where: { !$0.items.isEmpty }),
              let item = nextDay.items.first
        else { return nil }
        let dayLabel = nextDay.label
        let accent = Color.metacityNeonCyan
        return AnyView(HStack(spacing: 10) {
            ZStack {
                Circle()
                    .fill(accent.opacity(0.14))
                    .frame(width: 36, height: 36)
                Image(systemName: item.kind.icon)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(accent)
            }
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 5) {
                    Text("PROCHAINE ÉTAPE")
                        .font(.system(size: 8, weight: .bold, design: .monospaced))
                        .foregroundStyle(accent.opacity(0.70))
                        .tracking(0.8)
                    Text("·")
                        .foregroundStyle(Color.metacityTextTertiary)
                    Text(dayLabel)
                        .font(.system(size: 8, weight: .semibold, design: .monospaced))
                        .foregroundStyle(Color.metacityTextSecondary)
                }
                Text(item.name)
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(Color.metacityTextPrimary)
                    .lineLimit(1)
                let sub: String? = item.subtitle ?? (item.notes.isEmpty ? nil : item.notes)
                if let sub {
                    Text(sub)
                        .font(.system(size: 10))
                        .foregroundStyle(Color.metacityTextSecondary)
                        .lineLimit(1)
                }
            }
            Spacer()
            Image(systemName: "chevron.right")
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(accent.opacity(0.50))
        }
        .padding(.horizontal, Spacing.md)
        .padding(.vertical, 10)
        .background(
            RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                .fill(Color.metacitySurface)
                .overlay(
                    LinearGradient(colors: [accent.opacity(0.08), Color.clear],
                                   startPoint: .leading, endPoint: .trailing)
                        .clipShape(RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
                )
        )
        .overlay(RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
            .strokeBorder(accent.opacity(0.22), lineWidth: 1))
        )
    }

    private static let headerFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "d MMM yyyy"
        f.locale = Locale(identifier: "fr_FR")
        return f
    }()

    // MARK: - Trip header

    private func tripHeader(plan: TravelPlan) -> some View {
        VStack(spacing: Spacing.md) {
            // Hero banner
            ZStack(alignment: .bottomLeading) {
                let accent: Color = plan.isActive ? Color.metacityNeonCyan : Color.metacityPrimary
                LinearGradient(
                    colors: [accent.opacity(0.72), accent.opacity(0.22)],
                    startPoint: .topLeading, endPoint: .bottomTrailing
                )
                .frame(maxWidth: .infinity)
                .frame(height: 110)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

                // Decorative icon
                Image(systemName: plan.isActive ? "airplane" : "suitcase.fill")
                    .font(.system(size: 72, weight: .ultraLight))
                    .foregroundStyle(Color.white.opacity(0.07))
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .padding(.trailing, 16)

                // Bottom fade
                LinearGradient(
                    colors: [Color.black.opacity(0), Color.black.opacity(0.45)],
                    startPoint: .top, endPoint: .bottom
                )
                .frame(height: 110)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

                // Content
                VStack(alignment: .leading, spacing: 4) {
                    if plan.isActive {
                        HStack(spacing: 4) {
                            Circle()
                                .fill(Color.metacityNeonCyan)
                                .frame(width: 5, height: 5)
                            Text("EN COURS")
                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                .foregroundStyle(Color.metacityNeonCyan)
                                .tracking(1.0)
                        }
                    }
                    if let city = CityManifest.shared.city(id: plan.destinationId) {
                        Text(city.displayName)
                            .font(.system(size: 22, weight: .black))
                            .foregroundStyle(.white)
                    }
                    Text("\(Self.headerFormatter.string(from: plan.startDate)) → \(Self.headerFormatter.string(from: plan.endDate))")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundStyle(Color.white.opacity(0.70))
                }
                .padding(16)
            }
            .padding(.horizontal, Spacing.lg)
            .shadow(color: (plan.isActive ? Color.metacityNeonCyan : Color.metacityPrimary).opacity(0.22), radius: 12, y: 4)
            .shadow(color: .black.opacity(0.20), radius: 6, y: 2)

            // Stats row
            HStack(spacing: 0) {
                // Completion ring
                ZStack {
                    Circle()
                        .stroke(Color.metacityPrimary.opacity(0.14), lineWidth: 5)
                    Circle()
                        .trim(from: 0, to: plan.completionFraction)
                        .stroke(
                            plan.isActive ? Color.metacityNeonCyan : Color.metacityPrimary,
                            style: StrokeStyle(lineWidth: 5, lineCap: .round)
                        )
                        .rotationEffect(.degrees(-90))
                    Text("\(Int(plan.completionFraction * 100))%")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .foregroundStyle(Color.metacityTextPrimary)
                }
                .frame(width: 52, height: 52)
                .padding(.leading, Spacing.lg)

                Spacer()
                stat(value: "\(plan.totalNights)", label: "Nuits")
                Divider().frame(height: 32)
                stat(value: "\(plan.days.count)", label: "Jours")
                Divider().frame(height: 32)
                stat(value: "\(plan.totalItems)", label: "Étapes")
                Spacer()
            }
            .padding(.vertical, Spacing.lg)
            .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.lg))

            // Progress bar
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text("PROGRESSION")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(Color.metacityTextTertiary)
                        .tracking(0.8)
                    Spacer()
                    Text("\(plan.days.filter { !$0.items.isEmpty }.count) / \(plan.days.count) \(plan.days.count.frNoun("jour"))")
                        .font(.system(size: 9, design: .monospaced))
                        .foregroundStyle(Color.metacityTextTertiary)
                }
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        RoundedRectangle(cornerRadius: 2)
                            .fill(Color.metacityPrimary.opacity(0.14))
                            .frame(height: 4)
                        RoundedRectangle(cornerRadius: 2)
                            .fill(Color.metacityPrimary)
                            .frame(width: geo.size.width * plan.completionFraction, height: 4)
                    }
                }
                .frame(height: 4)
            }
            .padding(.horizontal, Spacing.lg)

            // Referenced districts cards
            if !plan.referencedDistrictIds.isEmpty {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 5) {
                        Image(systemName: "map.fill")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundStyle(Color.metacityPrimary)
                        Text("QUARTIERS DU VOYAGE")
                            .font(.system(size: 9, weight: .bold, design: .monospaced))
                            .foregroundStyle(Color.metacityTextSecondary)
                            .tracking(1.0)
                        Text("\(plan.referencedDistrictIds.count)")
                            .font(.system(size: 8, weight: .bold, design: .monospaced))
                            .foregroundStyle(Color.metacityPrimary.opacity(0.70))
                            .padding(.horizontal, 5)
                            .padding(.vertical, 2)
                            .background(Color.metacityPrimary.opacity(0.12), in: Capsule())
                    }
                    .padding(.horizontal, Spacing.lg)

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(plan.referencedDistrictIds, id: \.self) { id in
                                if let district = CityManifest.shared.district(id: id) {
                                    let chipAccent: Color = district.dataBundled ? .metacityNeonCyan : .metacityPrimary
                                    VStack(alignment: .leading, spacing: 0) {
                                        ZStack(alignment: .bottomLeading) {
                                            LinearGradient(
                                                colors: [chipAccent.opacity(0.65), chipAccent.opacity(0.20)],
                                                startPoint: .topLeading, endPoint: .bottomTrailing
                                            )
                                            .frame(height: 44)

                                            Image(systemName: "building.2.fill")
                                                .font(.system(size: 24, weight: .ultraLight))
                                                .foregroundStyle(Color.white.opacity(0.08))
                                                .frame(maxWidth: .infinity, alignment: .trailing)
                                                .padding(.trailing, 5)

                                            if district.dataBundled {
                                                HStack(spacing: 2) {
                                                    Image(systemName: "cube.fill")
                                                        .font(.system(size: 5, weight: .bold))
                                                    Text("3D")
                                                        .font(.system(size: 6, weight: .black, design: .monospaced))
                                                }
                                                .foregroundStyle(Color.metacityNeonCyan)
                                                .padding(.horizontal, 3)
                                                .padding(.vertical, 1)
                                                .background(Color.black.opacity(0.40), in: Capsule())
                                                .padding(4)
                                            }
                                        }
                                        .clipShape(UnevenRoundedRectangle(topLeadingRadius: Radius.sm, topTrailingRadius: Radius.sm))

                                        VStack(alignment: .leading, spacing: 1) {
                                            Text(district.displayName)
                                                .font(.system(size: 10, weight: .bold))
                                                .foregroundStyle(Color.metacityTextPrimary)
                                                .lineLimit(1)
                                        }
                                        .padding(.horizontal, 7)
                                        .padding(.vertical, 5)
                                    }
                                    .frame(width: 88)
                                    .background(Color.metacitySurface,
                                                in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                                            .strokeBorder(chipAccent.opacity(0.25), lineWidth: 1)
                                    )
                                }
                            }
                        }
                        .padding(.horizontal, Spacing.lg)
                    }
                }
            }

            if !plan.notes.isEmpty {
                Text(plan.notes)
                    .font(Font.metacityBody)
                    .foregroundStyle(Color.metacityTextSecondary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, Spacing.lg)
            }
        }
        .padding(.top, Spacing.lg)
    }

    private func stat(value: String, label: String) -> some View {
        VStack(spacing: 2) {
            Text(value)
                .font(Font.metacityTitle3)
                .foregroundStyle(Color.metacityTextPrimary)
            Text(label)
                .font(Font.metacityCaption)
                .foregroundStyle(Color.metacityTextSecondary)
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: - Day timeline

    private func dayTimeline(plan: TravelPlan) -> some View {
        VStack(spacing: 0) {
            ForEach(plan.days) { day in
                daySection(day: day, plan: plan)
            }
        }
        .padding(.top, Spacing.lg)
    }

    private func daySection(day: TravelDay, plan: TravelPlan) -> some View {
        let dayIndex = (plan.days.firstIndex(where: { $0.id == day.id }) ?? 0) + 1
        let isDone = !day.items.isEmpty
        let accentColor: Color = isDone ? Color.metacitySuccess : Color.metacityPrimary

        return VStack(alignment: .leading, spacing: 0) {
            // Gradient day header card
            ZStack(alignment: .leading) {
                LinearGradient(
                    colors: [accentColor.opacity(0.14), Color.clear],
                    startPoint: .leading, endPoint: .trailing
                )
                HStack(spacing: 12) {
                    // Day number circle
                    ZStack {
                        Circle()
                            .fill(accentColor.opacity(isDone ? 0.20 : 0.10))
                            .frame(width: 36, height: 36)
                        Text("\(dayIndex)")
                            .font(.system(size: 14, weight: .black, design: .rounded))
                            .foregroundStyle(accentColor)
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 6) {
                            Text(day.label)
                                .font(.system(size: 14, weight: .bold))
                                .foregroundStyle(Color.metacityTextPrimary)
                            if !day.items.isEmpty {
                                Text("\(day.items.count) \(day.items.count.frNoun("étape"))")
                                    .font(.system(size: 8, weight: .bold, design: .monospaced))
                                    .foregroundStyle(accentColor)
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(accentColor.opacity(0.14), in: Capsule())
                            }
                        }
                        Text(day.date, style: .date)
                            .font(.system(size: 10, design: .monospaced))
                            .foregroundStyle(Color.metacityTextTertiary)
                    }
                    Spacer()
                    Button {
                        selectedDay = day.id
                        showAddItem = true
                    } label: {
                        Image(systemName: "plus.circle.fill")
                            .font(.system(size: 20))
                            .foregroundStyle(Color.metacityPrimary)
                    }
                    .accessibilityLabel("Add a stop")
                }
                .padding(.horizontal, Spacing.lg)
                .padding(.vertical, Spacing.sm)
            }
            .padding(.bottom, Spacing.xs)

            if day.items.isEmpty {
                HStack(spacing: Spacing.sm) {
                    // "plus.circle.dashed" needs iOS 17.4; the deployment target is 17.0.
                    Image(systemName: "plus.circle")
                        .font(.system(size: 14))
                        .foregroundStyle(Color.metacityTextTertiary.opacity(0.50))
                    Text("Aucune étape — appuie sur + pour en ajouter")
                        .font(Font.metacityCaption)
                        .foregroundStyle(Color.metacityTextTertiary)
                }
                .padding(.horizontal, Spacing.lg)
                .padding(.bottom, Spacing.md)
            } else {
                VStack(spacing: 0) {
                    ForEach(Array(day.items.enumerated()), id: \.element.id) { idx, item in
                        itemRow(item: item, isLast: idx == day.items.count - 1,
                                plan: plan, dayId: day.id)
                    }
                }
                .padding(.horizontal, Spacing.lg)
                .padding(.bottom, Spacing.md)
            }

            Divider()
                .background(Color.metacitySeparator)
                .padding(.leading, Spacing.lg)
        }
    }

    private func itemRow(item: TravelItem, isLast: Bool, plan: TravelPlan, dayId: UUID) -> some View {
        HStack(alignment: .top, spacing: Spacing.md) {
            // Timeline connector
            VStack(spacing: 0) {
                Circle()
                    .fill(Color.metacityPrimary)
                    .frame(width: 8, height: 8)
                    .padding(.top, 6)
                if !isLast {
                    Rectangle()
                        .fill(Color.metacitySeparator)
                        .frame(width: 1)
                        .frame(maxHeight: .infinity)
                }
            }
            .frame(width: 8)

            VStack(alignment: .leading, spacing: 2) {
                HStack {
                    // Kind badge chip
                    HStack(spacing: 3) {
                        Image(systemName: item.kind.icon)
                            .font(.system(size: 9, weight: .semibold))
                        Text(item.kind.label.uppercased())
                            .font(.system(size: 9, weight: .semibold, design: .monospaced))
                    }
                    .foregroundStyle(itemKindColor(item.kind))
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(itemKindColor(item.kind).opacity(0.14), in: Capsule())

                    Text(item.name)
                        .font(Font.metacityHeadline)
                        .foregroundStyle(Color.metacityTextPrimary)
                    Spacer()
                    if let time = item.startTime {
                        Text(time, style: .time)
                            .font(Font.metacityCaption)
                            .foregroundStyle(Color.metacityTextTertiary)
                    }
                }
                if let subtitle = item.subtitle {
                    Text(subtitle)
                        .font(Font.metacityCaption)
                        .foregroundStyle(Color.metacityTextSecondary)
                }

                // District / place contextual chip
                if let districtId = item.districtId,
                   let district = CityManifest.shared.district(id: districtId) {
                    HStack(spacing: 3) {
                        Image(systemName: "building.2.fill")
                            .font(.system(size: 8, weight: .semibold))
                        Text(district.displayName)
                            .font(.system(size: 9, weight: .semibold))
                    }
                    .foregroundStyle(Color.metacityNeonCyan.opacity(0.80))
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(Color.metacityNeonCyan.opacity(0.10), in: Capsule())
                    .padding(.top, 2)
                }

                if !item.notes.isEmpty {
                    Text(item.notes)
                        .font(Font.metacityCaption)
                        .foregroundStyle(Color.metacityTextTertiary)
                        .padding(.top, 2)
                }
            }
            .padding(.bottom, isLast ? 0 : Spacing.md)
        }
        .swipeActions(edge: .trailing) {
            Button(role: .destructive) {
                store.removeItem(id: item.id, planId: plan.id, dayId: dayId)
            } label: {
                Label("Delete", systemImage: "trash")
            }
        }
    }

    private func itemKindColor(_ kind: TravelItem.ItemKind) -> Color {
        switch kind {
        case .district:  return Color.metacityNeonCyan
        case .place:     return Color(red: 0.95, green: 0.72, blue: 0.30)
        case .activity:  return Color(red: 0.35, green: 0.90, blue: 0.55)
        case .note:      return Color.metacityTextSecondary
        case .transport: return Color(red: 0.55, green: 0.75, blue: 1.00)
        }
    }
}

// MARK: - Add item sheet

struct AddItemSheet: View {
    let planId: UUID
    let dayId: UUID
    @StateObject private var store = TravelPlanStore.shared
    @Environment(\.dismiss) private var dismiss

    @State private var name = ""
    @State private var subtitle = ""
    @State private var notes = ""
    @State private var kind: TravelItem.ItemKind = .place
    @State private var hasTime = false
    @State private var startTime = Date()

    private func kindColor(_ k: TravelItem.ItemKind) -> Color {
        switch k {
        case .district:  return Color.metacityNeonCyan
        case .place:     return Color(red: 0.95, green: 0.72, blue: 0.30)
        case .activity:  return Color(red: 0.35, green: 0.90, blue: 0.55)
        case .note:      return Color.metacityTextSecondary
        case .transport: return Color(red: 0.55, green: 0.75, blue: 1.00)
        }
    }

    var body: some View {
        NavigationStack {
            ZStack {
                Color.metacityBackground.ignoresSafeArea()
                Form {
                    // Live preview card
                    if !name.isEmpty {
                        Section {
                            HStack(spacing: 10) {
                                ZStack {
                                    Circle()
                                        .fill(kindColor(kind).opacity(0.15))
                                        .frame(width: 36, height: 36)
                                    Image(systemName: kind.icon)
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundStyle(kindColor(kind))
                                }
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(name.isEmpty ? "Nom de l'étape" : name)
                                        .font(.headline)
                                        .foregroundStyle(name.isEmpty ? Color.metacityTextTertiary : Color.metacityTextPrimary)
                                    if !subtitle.isEmpty {
                                        Text(subtitle)
                                            .font(.caption)
                                            .foregroundStyle(Color.metacityTextSecondary)
                                    }
                                    HStack(spacing: 5) {
                                        Text(kind.label.uppercased())
                                            .font(.system(size: 8, weight: .bold, design: .monospaced))
                                            .foregroundStyle(kindColor(kind))
                                            .padding(.horizontal, 5).padding(.vertical, 2)
                                            .background(kindColor(kind).opacity(0.12), in: Capsule())
                                        if hasTime {
                                            Text(startTime, style: .time)
                                                .font(.system(size: 8, weight: .medium, design: .monospaced))
                                                .foregroundStyle(Color.metacityTextTertiary)
                                        }
                                    }
                                }
                                Spacer()
                            }
                            .padding(.vertical, 4)
                        } header: { Text("Aperçu") }
                    }

                    // Kind picker
                    Section("Type") {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(TravelItem.ItemKind.allCases, id: \.self) { k in
                                    let selected = kind == k
                                    Button { withAnimation(.easeInOut(duration: 0.14)) { kind = k } } label: {
                                        VStack(spacing: 4) {
                                            ZStack {
                                                Circle()
                                                    .fill(selected ? kindColor(k) : kindColor(k).opacity(0.12))
                                                    .frame(width: 38, height: 38)
                                                Image(systemName: k.icon)
                                                    .font(.system(size: 14, weight: .semibold))
                                                    .foregroundStyle(selected ? Color.white : kindColor(k))
                                            }
                                            Text(k.label)
                                                .font(.system(size: 9, weight: selected ? .bold : .medium))
                                                .foregroundStyle(selected ? kindColor(k) : Color.metacityTextSecondary)
                                        }
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                            .padding(.vertical, 4)
                        }
                    }

                    Section("Détails") {
                        TextField("Nom", text: $name)
                        TextField("Lieu / adresse (optionnel)", text: $subtitle)
                        TextField("Notes (optionnel)", text: $notes, axis: .vertical)
                            .lineLimit(3)
                    }
                    Section("Heure") {
                        Toggle("Définir une heure", isOn: $hasTime)
                        if hasTime {
                            DatePicker("Début", selection: $startTime, displayedComponents: .hourAndMinute)
                        }
                    }
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle("Ajouter une étape")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Annuler") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Ajouter") {
                        let item = TravelItem(
                            kind: kind,
                            name: name,
                            subtitle: subtitle.isEmpty ? nil : subtitle,
                            notes: notes,
                            startTime: hasTime ? startTime : nil
                        )
                        store.addItem(item, toPlanId: planId, dayId: dayId)
                        dismiss()
                    }
                    .disabled(name.isEmpty)
                }
            }
        }
    }
}
