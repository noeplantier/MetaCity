import SwiftUI
import UIKit

/// MetaCity design-system color tokens — navy/electric-blue identity.
/// Background: deep navy #071426. Accent: electric blue #3987FF.
/// Dark-only app (MetaCityApp forces `.preferredColorScheme(.dark)` at root),
/// so light values are kept for SwiftUI previews but never ship.
private extension Color {
    init(light: UIColor, dark: UIColor) {
        self = Color(UIColor { traits in
            traits.userInterfaceStyle == .dark ? dark : light
        })
    }
    init(hex: UInt32, alpha: Double = 1) {
        let r = Double((hex >> 16) & 0xFF) / 255
        let g = Double((hex >> 8) & 0xFF) / 255
        let b = Double(hex & 0xFF) / 255
        self = Color(red: r, green: g, blue: b, opacity: alpha)
    }
}

extension Color {
    // MARK: - Surfaces (back → front)

    /// Deep navy — #071426
    static let metacityBackground = Color(
        light: UIColor(red: 0.961, green: 0.961, blue: 0.969, alpha: 1),
        dark:  UIColor(red: 0.027, green: 0.078, blue: 0.149, alpha: 1)
    )
    /// Mid-navy — #0C1D33
    static let metacitySurface = Color(
        light: UIColor.white,
        dark:  UIColor(red: 0.047, green: 0.114, blue: 0.200, alpha: 1)
    )
    /// Elevated navy — #122944
    static let metacitySurfaceElevated = Color(
        light: UIColor.white,
        dark:  UIColor(red: 0.071, green: 0.161, blue: 0.267, alpha: 1)
    )
    /// Card/chip navy — #1A3A5C
    static let metacitySurfaceCard = Color(
        light: UIColor(red: 0.95, green: 0.96, blue: 0.98, alpha: 1),
        dark:  UIColor(red: 0.102, green: 0.227, blue: 0.361, alpha: 1)
    )

    // MARK: - Hairlines

    static let metacityBorder = Color(
        light: UIColor(red: 0.890, green: 0.890, blue: 0.898, alpha: 1),
        dark:  UIColor(red: 0.141, green: 0.263, blue: 0.388, alpha: 1)
    )
    static let metacitySeparator = Color(
        light: UIColor(red: 0.820, green: 0.820, blue: 0.839, alpha: 1),
        dark:  UIColor(red: 0.106, green: 0.196, blue: 0.286, alpha: 1)
    )

    // MARK: - Text

    /// Pure white — #FFFFFF
    static let metacityTextPrimary = Color(
        light: UIColor(red: 0.110, green: 0.110, blue: 0.118, alpha: 1),
        dark:  UIColor.white
    )
    /// Soft blue-grey — #A8B7C9
    static let metacityTextSecondary = Color(
        light: UIColor(red: 0.431, green: 0.431, blue: 0.451, alpha: 1),
        dark:  UIColor(red: 0.659, green: 0.718, blue: 0.788, alpha: 1)
    )
    /// Muted — #6B7E91
    static let metacityTextTertiary = Color(
        light: UIColor(red: 0.557, green: 0.557, blue: 0.576, alpha: 1),
        dark:  UIColor(red: 0.420, green: 0.494, blue: 0.569, alpha: 1)
    )

    // MARK: - Brand accents

    /// Electric blue — #3987FF
    static let metacityPrimary = Color(
        light: UIColor(red: 0.000, green: 0.478, blue: 1.000, alpha: 1),
        dark:  UIColor(red: 0.224, green: 0.529, blue: 1.000, alpha: 1)
    )
    /// Sky blue — #61B8FF
    static let metacitySecondary = Color(
        light: UIColor(red: 0.345, green: 0.337, blue: 0.839, alpha: 1),
        dark:  UIColor(red: 0.380, green: 0.722, blue: 1.000, alpha: 1)
    )

    // MARK: - Semantic

    static let metacitySuccess = Color(
        light: UIColor(red: 0.204, green: 0.780, blue: 0.349, alpha: 1),
        dark:  UIColor(red: 0.188, green: 0.820, blue: 0.345, alpha: 1)
    )
    static let metacityDanger = Color(
        light: UIColor(red: 1.000, green: 0.231, blue: 0.188, alpha: 1),
        dark:  UIColor(red: 1.000, green: 0.271, blue: 0.227, alpha: 1)
    )
    static let metacityWarning = Color(
        light: UIColor(red: 1.000, green: 0.584, blue: 0.000, alpha: 1),
        dark:  UIColor(red: 1.000, green: 0.624, blue: 0.039, alpha: 1)
    )

    // MARK: - HUD / Futuristic overlays (unchanged)

    static let metacityNeonCyan = Color(
        light: UIColor(red: 0.000, green: 0.820, blue: 0.960, alpha: 1),
        dark:  UIColor(red: 0.000, green: 0.875, blue: 1.000, alpha: 1)
    )
    static let metacityNeonMagenta = Color(
        light: UIColor(red: 0.920, green: 0.118, blue: 0.549, alpha: 1),
        dark:  UIColor(red: 0.950, green: 0.149, blue: 0.588, alpha: 1)
    )
    static let metacityHUDBackground = Color(
        light: UIColor(red: 0.027, green: 0.078, blue: 0.149, alpha: 0.92),
        dark:  UIColor(red: 0.008, green: 0.027, blue: 0.071, alpha: 0.95)
    )

    // MARK: - Gradient helpers

    /// Primary → secondary blue gradient stops
    static var metacityBlueGradient: LinearGradient {
        LinearGradient(
            colors: [.metacityPrimary, .metacitySecondary],
            startPoint: .topLeading, endPoint: .bottomTrailing
        )
    }

    /// Subtle navy surface gradient (card background)
    static var metacityCardGradient: LinearGradient {
        LinearGradient(
            colors: [.metacitySurface, .metacitySurfaceElevated],
            startPoint: .top, endPoint: .bottom
        )
    }
}
