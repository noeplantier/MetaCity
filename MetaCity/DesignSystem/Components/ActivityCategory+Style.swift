import SwiftUI

// Presentation-only styling, kept out of `Models` so that layer stays framework-agnostic.
extension ActivityCategory {
    var accentColor: Color {
        switch self {
        case .panorama:             return .metacityNeonCyan
        case .experienceRA:         return Color(red: 0.35, green: 0.75, blue: 1.00)
        case .visiteGuidee:         return .metacityPrimary
        case .immersionSensorielle: return .metacitySecondary
        case .lifestyle:            return .metacitySuccess
        case .eat:                  return Color(red: 0.93, green: 0.50, blue: 0.12)
        case .stay:                 return Color(red: 0.50, green: 0.42, blue: 0.90)
        case .explore:              return Color(red: 0.10, green: 0.62, blue: 0.55)
        case .nightlife:            return .metacityNeonMagenta
        case .wellness:             return Color(red: 0.36, green: 0.68, blue: 0.28)
        case .shopping:             return Color(red: 0.88, green: 0.32, blue: 0.58)
        case .sport:                return Color(red: 0.90, green: 0.30, blue: 0.32)
        }
    }
}
