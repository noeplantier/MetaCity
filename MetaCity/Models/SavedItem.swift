import Foundation

/// Something the user saved, kept with enough of its details to show it and open it again, even
/// when its source (a live map search, say) no longer returns it.
struct SavedItem: Codable, Identifiable, Equatable {
    enum Kind: String, Codable, CaseIterable {
        case district, poi, place, activity

        var title: String {
            switch self {
            case .district: "Districts"
            case .poi:      "Points of interest"
            case .place:    "Places"
            case .activity: "Activities"
            }
        }

        var icon: String {
            switch self {
            case .district: "cube.fill"
            case .poi:      "mappin.and.ellipse"
            case .place:    "mappin.circle.fill"
            case .activity: "ticket.fill"
            }
        }
    }

    let kind: Kind
    let itemId: String
    let name: String
    /// Where it is, for the second line of a row: "Shibuya · Tokyo".
    let subtitle: String
    let cityId: String
    let districtId: String?
    let coordinate: GeoCoord?

    var id: String { Self.id(kind, itemId) }
    static func id(_ kind: Kind, _ itemId: String) -> String { "\(kind.rawValue):\(itemId)" }
}

extension SavedItem {
    init(place: PlaceEntry, manifest: CityManifest = .shared) {
        let district = place.districtId.flatMap { manifest.district(id: $0) }
        let city = manifest.allCities.first { $0.id == place.cityId }
        self.init(kind: .place, itemId: place.id, name: place.name,
                  subtitle: [district?.displayName, city?.displayName].compactMap { $0 }.joined(separator: " · "),
                  cityId: place.cityId, districtId: place.districtId, coordinate: place.coordinate)
    }
}

extension GeoBBox {
    /// Whether the point lies in the box, or no more than `margin` metres outside it.
    func covers(_ coordinate: GeoCoord, margin: Double) -> Bool {
        let dLat = margin / 111_320
        let dLon = dLat / cos(coordinate.latitude * .pi / 180)
        return coordinate.latitude >= south - dLat && coordinate.latitude <= north + dLat
            && coordinate.longitude >= west - dLon && coordinate.longitude <= east + dLon
    }
}

/// A named list of saved items, in the order they were added.
struct SavedCollection: Codable, Identifiable, Equatable {
    let id: UUID
    var name: String
    /// `SavedItem.id` values.
    var itemIds: [String]
}
