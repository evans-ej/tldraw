import SwiftUI

@main
struct WhiteboardApp: App {
    var body: some Scene {
        // Each window carries its own board id. SwiftUI calls `defaultValue` for every
        // new window (File > New Window, the tab bar's +, or reopening after all windows
        // were closed), so those start blank. Windows restored at launch keep their id
        // and reopen the board they had.
        WindowGroup(for: String.self) { $boardID in
            WhiteboardView(boardID: boardID)
                .ignoresSafeArea()
        } defaultValue: {
            BoardID.makeNew()
        }
        #if os(macOS)
        .windowToolbarStyle(.unifiedCompact)
        #endif
    }
}

enum BoardID {
    /// The web canvas maps this id to the storage key boards used before each window had
    /// its own id, so the board people already made isn't lost when they update.
    static let legacy = "legacy"
    private static let legacyClaimedKey = "legacyBoardClaimed"

    static func makeNew() -> String {
        let defaults = UserDefaults.standard
        if !defaults.bool(forKey: legacyClaimedKey) {
            defaults.set(true, forKey: legacyClaimedKey)
            return legacy
        }
        return UUID().uuidString
    }
}
