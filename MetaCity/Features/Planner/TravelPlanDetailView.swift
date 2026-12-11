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
                }
            }
        }
        .sheet(isPresented: $showAddItem) {
            if let dayId = selectedDay {
                AddItemSheet(planId: planId, dayId: dayId)
            }
        }
    }

    // MARK: - Trip header

    private func tripHeader(plan: TravelPlan) -> some View {
        VStack(spacing: Spacing.md) {
            // Stats row
            HStack(spacing: Spacing.xl) {
                stat(value: "\(plan.totalNights)", label: "Nuits")
                Divider().frame(height: 32)
                stat(value: "\(plan.days.count)", label: "Jours")
                Divider().frame(height: 32)
                stat(value: "\(plan.totalItems)", label: "Étapes")
                Divider().frame(height: 32)
                stat(value: "\(Int(plan.completionFraction * 100))%", label: "Planifié")
            }
            .padding(Spacing.lg)
            .background(Color.metacitySurface, in: RoundedRectangle(cornerRadius: Radius.lg))

            // Progress bar
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text("PROGRESSION")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(Color.metacityTextTertiary)
                        .tracking(0.8)
                    Spacer()
                    Text("\(plan.days.filter { !$0.items.isEmpty }.count) / \(plan.days.count) jours")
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

            // Referenced districts chips
            if !plan.referencedDistrictIds.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(plan.referencedDistrictIds, id: \.self) { id in
                            if let district = CityManifest.shared.district(id: id) {
                                Label(district.displayName, systemImage: "building.2")
                                    .font(.system(size: 10, weight: .semibold))
                                    .foregroundStyle(Color.metacityPrimary)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 5)
                                    .background(Color.metacityPrimary.opacity(0.10), in: Capsule())
                            }
                        }
                    }
                    .padding(.horizontal, Spacing.lg)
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
        VStack(alignment: .leading, spacing: 0) {
            // Day header
            HStack(spacing: Spacing.sm) {
                // Drag handle (visual cue)
                Image(systemName: "line.3.horizontal")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(Color.metacityTextTertiary.opacity(0.50))
                    .frame(width: 20)

                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 6) {
                        Text(day.label)
                            .font(Font.metacityHeadline)
                            .foregroundStyle(Color.metacityTextPrimary)
                        // Item count pill
                        if !day.items.isEmpty {
                            Text("\(day.items.count)")
                                .font(.system(size: 9, weight: .bold, design: .monospaced))
                                .foregroundStyle(Color.metacityPrimary)
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(Color.metacityPrimary.opacity(0.14), in: Capsule())
                        }
                    }
                    Text(day.date, style: .date)
                        .font(Font.metacityCaption)
                        .foregroundStyle(Color.metacityTextSecondary)
                }
                Spacer()
                Button {
                    selectedDay = day.id
                    showAddItem = true
                } label: {
                    Image(systemName: "plus.circle")
                        .foregroundStyle(Color.metacityPrimary)
                        .font(.title3)
                }
            }
            .padding(.horizontal, Spacing.lg)
            .padding(.vertical, Spacing.md)

            if day.items.isEmpty {
                Text("Nothing planned yet — tap + to add")
                    .font(Font.metacityCaption)
                    .foregroundStyle(Color.metacityTextTertiary)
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

    var body: some View {
        NavigationStack {
            ZStack {
                Color.metacityBackground.ignoresSafeArea()
                Form {
                    Section("Type") {
                        Picker("Kind", selection: $kind) {
                            ForEach(TravelItem.ItemKind.allCases, id: \.self) { k in
                                Label(k.label, systemImage: k.icon).tag(k)
                            }
                        }
                        .pickerStyle(.segmented)
                    }
                    Section("Details") {
                        TextField("Name", text: $name)
                        TextField("Location / address (optional)", text: $subtitle)
                        TextField("Notes (optional)", text: $notes, axis: .vertical)
                            .lineLimit(3)
                    }
                    Section("Time") {
                        Toggle("Set a time", isOn: $hasTime)
                        if hasTime {
                            DatePicker("Start", selection: $startTime, displayedComponents: .hourAndMinute)
                        }
                    }
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle("Add to Itinerary")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add") {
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
