import SwiftUI

// MARK: - Onboarding entry point

struct OnboardingView: View {
    @Binding var isPresented: Bool
    @State private var page = 0
    private let pages = OnboardingPage.all

    var body: some View {
        ZStack {
            Color.metacityBackground.ignoresSafeArea()

            TabView(selection: $page) {
                ForEach(pages.indices, id: \.self) { idx in
                    OnboardingPageView(page: pages[idx]) {
                        if idx < pages.count - 1 {
                            withAnimation(.easeInOut(duration: 0.35)) { page = idx + 1 }
                        } else {
                            finish()
                        }
                    }
                    .tag(idx)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .animation(.easeInOut, value: page)

            // Page dots
            VStack {
                Spacer()
                HStack(spacing: 6) {
                    ForEach(pages.indices, id: \.self) { idx in
                        Capsule()
                            .fill(idx == page ? Color.metacityPrimary : Color.metacityTextTertiary.opacity(0.4))
                            .frame(width: idx == page ? 20 : 6, height: 6)
                            .animation(.spring(response: 0.3), value: page)
                    }
                }
                .padding(.bottom, 36)
            }

            // Skip
            VStack {
                HStack {
                    Spacer()
                    Button("Passer") { finish() }
                        .font(.system(size: 13, weight: .medium))
                        .foregroundStyle(Color.metacityTextTertiary)
                        .padding(.top, 60)
                        .padding(.trailing, 24)
                }
                Spacer()
            }
        }
    }

    private func finish() {
        UserDefaults.standard.set(true, forKey: "metacityOnboardingDone")
        withAnimation(.easeInOut(duration: 0.4)) { isPresented = false }
    }
}

// MARK: - Page model

struct OnboardingPage {
    let icon: String
    let iconColor: Color
    let title: String
    let subtitle: String
    let ctaLabel: String

    static let all: [OnboardingPage] = [
        .init(
            icon: "globe.europe.africa.fill",
            iconColor: .metacityPrimary,
            title: "Explorez le monde en 3D",
            subtitle: "Survolez Paris, Tokyo, New York et 20 autres villes avec une vue imersive ultra-réaliste. Chaque quartier est reconstruit bâtiment par bâtiment.",
            ctaLabel: "Continuer"
        ),
        .init(
            icon: "mappin.and.ellipse",
            iconColor: Color(red: 0.3, green: 0.85, blue: 0.65),
            title: "Découvrez les meilleurs spots",
            subtitle: "Restaurants, musées, lieux cachés — 500+ adresses curatées par ville, avec filtres par budget et durée. Bookmarkez vos favoris.",
            ctaLabel: "Continuer"
        ),
        .init(
            icon: "map.fill",
            iconColor: Color(red: 1.0, green: 0.75, blue: 0.2),
            title: "Planifiez votre prochain voyage",
            subtitle: "Créez un itinéraire jour par jour, ajoutez des activités et des lieux depuis l'app. Tout se synchronise automatiquement.",
            ctaLabel: "C'est parti"
        )
    ]
}

// MARK: - Single page

private struct OnboardingPageView: View {
    let page: OnboardingPage
    let onContinue: () -> Void

    @State private var appeared = false

    var body: some View {
        VStack(spacing: 0) {
            Spacer()

            // Icon
            ZStack {
                Circle()
                    .fill(page.iconColor.opacity(0.12))
                    .frame(width: 120, height: 120)
                Circle()
                    .fill(page.iconColor.opacity(0.07))
                    .frame(width: 160, height: 160)
                Image(systemName: page.icon)
                    .font(.system(size: 56, weight: .semibold))
                    .foregroundStyle(page.iconColor)
                    .symbolRenderingMode(.hierarchical)
            }
            .scaleEffect(appeared ? 1 : 0.6)
            .opacity(appeared ? 1 : 0)

            Spacer().frame(height: 48)

            // Text
            VStack(spacing: 16) {
                Text(page.title)
                    .font(.system(size: 28, weight: .bold, design: .default))
                    .foregroundStyle(Color.metacityTextPrimary)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)

                Text(page.subtitle)
                    .font(.system(size: 15, weight: .regular))
                    .foregroundStyle(Color.metacityTextSecondary)
                    .multilineTextAlignment(.center)
                    .lineSpacing(4)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.horizontal, 32)
            .offset(y: appeared ? 0 : 24)
            .opacity(appeared ? 1 : 0)

            Spacer()

            // CTA
            Button(action: onContinue) {
                Text(page.ctaLabel)
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(maxWidth: .infinity, minHeight: 54)
                    .background(page.iconColor, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            }
            .buttonStyle(.plain)
            .padding(.horizontal, 32)
            .padding(.bottom, 80)
            .opacity(appeared ? 1 : 0)
        }
        .onAppear {
            withAnimation(.spring(response: 0.55, dampingFraction: 0.75).delay(0.1)) {
                appeared = true
            }
        }
        .onDisappear { appeared = false }
    }
}
