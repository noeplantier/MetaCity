import MapKit
import SwiftUI

struct HomeTabView: View {
    @StateObject private var discoverViewModel: DiscoverViewModel
    @StateObject private var activitiesViewModel: ActivitiesViewModel
    @StateObject private var placesViewModel: PlacesViewModel
    @StateObject private var profileViewModel: ProfileViewModel
    @State private var selectedTab: AppTab = .discover

    init(environment: AppEnvironment, session: SessionStore) {
        _discoverViewModel   = StateObject(wrappedValue: environment.makeDiscoverViewModel())
        _activitiesViewModel = StateObject(wrappedValue: ActivitiesViewModel())
        _placesViewModel     = StateObject(wrappedValue: PlacesViewModel())
        _profileViewModel    = StateObject(wrappedValue: environment.makeProfileViewModel(session: session))
    }

    var body: some View {
        TabView(selection: $selectedTab) {
            DiscoverView(viewModel: discoverViewModel)
                .tabItem { Label("Discover", systemImage: "globe.asia.australia.fill") }
                .tag(AppTab.discover)

            TravelPlannerView()
                .tabItem { Label("Plan", systemImage: "calendar") }
                .tag(AppTab.plan)

            PlacesHubView(
                placesViewModel: placesViewModel,
                activitiesViewModel: activitiesViewModel,
                discoverViewModel: discoverViewModel,
                selectedTab: $selectedTab
            )
            .tabItem { Label("Places", systemImage: "map.fill") }
            .tag(AppTab.places)

            ProfileView(viewModel: profileViewModel,
                        onOpenSaved: open,
                        onShowPlanner: { selectedTab = .plan })
                .tabItem { Label("Profile", systemImage: "person.fill") }
                .tag(AppTab.profile)
        }
        .tint(Color.metacityPrimary)
        .onChange(of: selectedTab) { _, newTab in
            if newTab == .places, let city = discoverViewModel.focusedCity {
                placesViewModel.loadPlaces(for: city)
                activitiesViewModel.selectCity(city)
            }
        }
        .task {
            // Build the search catalog off the main thread, before the first keystroke needs it.
            await Task.detached(priority: .utility) { _ = CityCatalog.shared }.value
        }
        .onChange(of: activitiesViewModel.pendingDistrictId) { _, districtId in
            guard let districtId else { return }
            activitiesViewModel.clearPendingNavigation()
            let manifest = CityManifest.shared
            guard let district = manifest.district(id: districtId),
                  let city = manifest.allCities.first(where: { c in
                      c.districts.contains { $0.id == districtId }
                  })
            else { return }
            discoverViewModel.selectDistrict(district, in: city)
            selectedTab = .discover
        }
        .onChange(of: discoverViewModel.selectedDistrict) { _, newDistrict in
            if let id = newDistrict?.id {
                profileViewModel.markVisited(id)
            }
        }
        .onAppear {
            let env = ProcessInfo.processInfo.environment
            if env["UITEST_OPEN_DISTRICT"] != nil || env["UITEST_OPEN_CITY"] != nil {
                selectedTab = .discover
            }
        }
    }

    /// Opens a saved item: in 3D when a district covers it, otherwise in Apple Maps.
    private func open(_ item: SavedItem) {
        if discoverViewModel.show(item) {
            selectedTab = .discover
        } else if let coordinate = item.coordinate {
            let placemark = MKPlacemark(coordinate: coordinate.clLocationCoordinate)
            let mapItem = MKMapItem(placemark: placemark)
            mapItem.name = item.name
            mapItem.openInMaps()
        }
    }
}

#Preview {
    HomeTabView(environment: AppEnvironment(), session: SessionStore(authRepository: MockAuthRepository()))
}
