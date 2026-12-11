import Foundation

// MARK: - Root model

struct TravelPlan: Identifiable, Codable, Equatable {
    var id: UUID = UUID()
    var title: String
    var destination: String          // city displayName
    var destinationId: String        // CityEntry.id
    var startDate: Date
    var endDate: Date
    var days: [TravelDay]
    var notes: String = ""
    var createdAt: Date = Date()

    var totalNights: Int {
        Calendar.current.dateComponents([.day], from: startDate, to: endDate).day ?? 0
    }

    var totalItems: Int {
        days.reduce(0) { $0 + $1.items.count }
    }

    /// Fraction (0–1) of days that have at least one item scheduled.
    var completionFraction: Double {
        guard !days.isEmpty else { return 0 }
        let filled = days.filter { !$0.items.isEmpty }.count
        return Double(filled) / Double(days.count)
    }

    /// Unique district IDs referenced by any item in this plan.
    var referencedDistrictIds: [String] {
        Array(Set(days.flatMap(\.items).compactMap(\.districtId)))
    }

    var isActive: Bool {
        let today = Date()
        return today >= startDate && today <= endDate
    }

    var isUpcoming: Bool {
        Date() < startDate
    }
}

// MARK: - Day

struct TravelDay: Identifiable, Codable, Equatable {
    var id: UUID = UUID()
    var date: Date
    var label: String          // "Day 1", "Day 2", etc.
    var items: [TravelItem]

    var dayNumber: Int {
        // Computed from items ordering; label is authoritative
        Int(label.components(separatedBy: " ").last ?? "1") ?? 1
    }
}

// MARK: - Item

struct TravelItem: Identifiable, Codable, Equatable {
    var id: UUID = UUID()
    var kind: ItemKind
    var name: String
    var subtitle: String?       // address, district name, etc.
    var notes: String = ""
    var startTime: Date?
    var districtId: String?     // links to a DistrictEntry
    var placeId: String?        // links to a PlaceEntry
    var activityId: String?     // links to an ActivityEntry
    var order: Int = 0

    enum ItemKind: String, Codable, CaseIterable {
        case district, place, activity, note, transport

        var icon: String {
            switch self {
            case .district:  return "building.2"
            case .place:     return "mappin.circle"
            case .activity:  return "figure.run"
            case .note:      return "note.text"
            case .transport: return "airplane"
            }
        }

        var label: String {
            switch self {
            case .district:  return "District"
            case .place:     return "Place"
            case .activity:  return "Activity"
            case .note:      return "Note"
            case .transport: return "Transport"
            }
        }
    }
}

// MARK: - Factory helpers

extension TravelPlan {
    static func makeNew(destination: String, destinationId: String,
                        start: Date, end: Date) -> TravelPlan {
        let calendar = Calendar.current
        let nights = calendar.dateComponents([.day], from: start, to: end).day ?? 0
        let days: [TravelDay] = (0...nights).map { offset in
            let date = calendar.date(byAdding: .day, value: offset, to: start) ?? start
            return TravelDay(date: date, label: "Day \(offset + 1)", items: [])
        }
        return TravelPlan(
            title: "\(destination) Trip",
            destination: destination,
            destinationId: destinationId,
            startDate: start,
            endDate: end,
            days: days
        )
    }
}
