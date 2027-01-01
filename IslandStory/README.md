# MetaCity: Island Story, the app

The game of `web/island/` as an iPhone and iPad app of its own. It carries the game's files and nothing else: no account, no package, and
nothing it needs from a network.

    cd IslandStory
    xcodegen                    # writes IslandStory.xcodeproj from project.yml
    open IslandStory.xcodeproj

- `App/IslandView.swift`: the page, full screen, and what it may ask of the phone (`web/island/js/shell.js`): a tap in the palm, the share sheet.
- `App/IslandFiles.swift`: answers the page's requests from the bundle.
- `App/Assets.xcassets/AppIcon.appiconset/icon-1024.png` is drawn by `node tools/island_art.mjs web/island icons`, from the mark of the game.
- `ISLAND_QUERY` in the environment is put after the page's address, for tests (`town=Sanur&skip=1`).
