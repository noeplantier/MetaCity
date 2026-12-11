import Combine
import Foundation

/// Persistence layer for TravelPlan objects — UserDefaults-backed, in-memory cache.
/// Swappable with Supabase/CloudKit by conforming to a protocol in a future iteration.
@MainActor
final class TravelPlanStore: ObservableObject {
    static let shared = TravelPlanStore()

    @Published private(set) var plans: [TravelPlan] = []

    private let key = "metacityTravelPlans"
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    private init() {
        load()
    }

    // MARK: - CRUD

    func save(_ plan: TravelPlan) {
        if let idx = plans.firstIndex(where: { $0.id == plan.id }) {
            plans[idx] = plan
        } else {
            plans.append(plan)
        }
        persist()
    }

    func delete(_ plan: TravelPlan) {
        plans.removeAll { $0.id == plan.id }
        persist()
    }

    func delete(at offsets: IndexSet) {
        plans.remove(atOffsets: offsets)
        persist()
    }

    func addItem(_ item: TravelItem, toPlanId planId: UUID, dayId: UUID) {
        guard let pi = plans.firstIndex(where: { $0.id == planId }),
              let di = plans[pi].days.firstIndex(where: { $0.id == dayId })
        else { return }
        plans[pi].days[di].items.append(item)
        persist()
    }

    func removeItem(id itemId: UUID, planId: UUID, dayId: UUID) {
        guard let pi = plans.firstIndex(where: { $0.id == planId }),
              let di = plans[pi].days.firstIndex(where: { $0.id == dayId })
        else { return }
        plans[pi].days[di].items.removeAll { $0.id == itemId }
        persist()
    }

    func moveItem(planId: UUID, dayId: UUID, from source: IndexSet, to dest: Int) {
        guard let pi = plans.firstIndex(where: { $0.id == planId }),
              let di = plans[pi].days.firstIndex(where: { $0.id == dayId })
        else { return }
        plans[pi].days[di].items.move(fromOffsets: source, toOffset: dest)
        persist()
    }

    // MARK: - Convenience

    var upcoming: [TravelPlan] { plans.filter(\.isUpcoming).sorted { $0.startDate < $1.startDate } }
    var active: [TravelPlan] { plans.filter(\.isActive) }
    var past: [TravelPlan] { plans.filter { !$0.isActive && !$0.isUpcoming }.sorted { $0.startDate > $1.startDate } }

    // MARK: - Persistence

    private func load() {
        guard let data = UserDefaults.standard.data(forKey: key),
              let loaded = try? decoder.decode([TravelPlan].self, from: data)
        else { return }
        plans = loaded
    }

    private func persist() {
        guard let data = try? encoder.encode(plans) else { return }
        UserDefaults.standard.set(data, forKey: key)
    }
}
