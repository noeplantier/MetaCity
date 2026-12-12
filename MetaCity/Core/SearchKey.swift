import Foundation

extension String {

    /// A name, or what someone typed in a search box, reduced to what matters for matching, so the
    /// two can be compared with `contains`:
    ///
    ///     "Musée d'Orsay".searchKey      // "musee dorsay"
    ///     "Sacré-Cœur".searchKey         // "sacre coeur"
    ///     "Malasaña".searchKey           // "malasana"
    ///
    ///     name.searchKey.contains(query.searchKey)
    ///
    /// Ignored: case; accents; the œ/æ ligatures (they have no Unicode decomposition, so accent
    /// folding alone leaves "Cœur" unfindable as "coeur"); full-width forms (Japanese keyboards);
    /// apostrophes (they vanish: "dorsay" finds "d'Orsay"); hyphens and dashes (they read as a
    /// space: "saint germain" finds "Saint-Germain"); repeated and surrounding spaces.
    ///
    /// Search used to be `name.lowercased().contains(query.lowercased())`, so with 17% of the
    /// bundled activity names, 13% of place names, 8% of POI names and 626 building names carrying
    /// an accent, "musee", "cafe" or "eglise" found nothing. (Japanese is untouched: foldings that
    /// strip combining marks leave kana voiced marks alone, so "ビル" never matches "ヒル".)
    ///
    /// Apostrophes vanish rather than become a space, so "musee d'orsay" and "musee dorsay" find
    /// "Musée d'Orsay" but "musee d orsay" does not.
    var searchKey: String {
        let folded = folding(options: [.caseInsensitive, .diacriticInsensitive, .widthInsensitive],
                             locale: nil)
        var out = String.UnicodeScalarView()
        var lastWasSpace = true                       // also swallows leading spaces
        for scalar in folded.unicodeScalars {
            switch scalar {
            case "'", "\u{2019}", "\u{2018}", "`", "\u{02BC}":
                continue
            case "\u{0153}":                          // œ
                out.append(contentsOf: "oe".unicodeScalars)
                lastWasSpace = false
            case "\u{00E6}":                          // æ
                out.append(contentsOf: "ae".unicodeScalars)
                lastWasSpace = false
            case "-", "_", "\u{2010}", "\u{2011}", "\u{2013}", "\u{2014}", " ", "\t", "\n":
                if !lastWasSpace {
                    out.append(" ")
                    lastWasSpace = true
                }
            default:
                out.append(scalar)
                lastWasSpace = false
            }
        }
        if out.last == " " { out.removeLast() }       // trailing space
        return String(out)
    }
}
