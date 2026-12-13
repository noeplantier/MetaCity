import SwiftUI

/// The Places tab: the places of a city and the things to do there, side by side.
struct PlacesHubView: View {
    private enum Segment: String, CaseIterable, Identifiable {
        case places = "Places", activities = "Activities"
        var id: String { rawValue }
    }

    @ObservedObject var placesViewModel: PlacesViewModel
    @ObservedObject var activitiesViewModel: ActivitiesViewModel
    let discoverViewModel: DiscoverViewModel
    @Binding var selectedTab: AppTab
    @State private var segment: Segment = .places

    var body: some View {
        VStack(spacing: 0) {
            Picker("Show", selection: $segment) {
                ForEach(Segment.allCases) { Text($0.rawValue).tag($0) }
            }
            .pickerStyle(.segmented)
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, Spacing.sm)

            switch segment {
            case .places:
                PlacesView(viewModel: placesViewModel, discoverViewModel: discoverViewModel, selectedTab: $selectedTab)
            case .activities:
                ActivitiesView(viewModel: activitiesViewModel)
            }
        }
        .background(Color.metacityBackground.ignoresSafeArea())
    }
}
