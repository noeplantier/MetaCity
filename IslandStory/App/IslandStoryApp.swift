import AVFoundation
import SwiftUI

/// MetaCity: Island Story, an app of its own: the game of `web/island/`, bundled as it is, full screen.
/// Nothing of it needs a network, and nothing is sent anywhere.
@main
struct IslandStoryApp: App {
    @Environment(\.scenePhase) private var phase

    init() {
        // The gamelan gives way to the music somebody is already playing, and keeps quiet on a silenced phone.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
    }

    var body: some Scene {
        WindowGroup {
            IslandView()
                .ignoresSafeArea()
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                .defersSystemGestures(on: .bottom)
                .preferredColorScheme(.dark)
        }
        .onChange(of: phase) { _, now in
            // One reads, listens and looks around for a long while without touching the glass.
            UIApplication.shared.isIdleTimerDisabled = now == .active
        }
    }
}
