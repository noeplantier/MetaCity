import Foundation

extension Int {
    /// Noun agreeing with this count under the French rule: 0 and 1 take the singular.
    ///
    ///     "\(n) \(n.frNoun("quartier"))"   // "0 quartier", "1 quartier", "2 quartiers"
    ///
    /// Pass `plural:` for irregular plurals ("cheval" → "chevaux"). Call sites used to hand-roll
    /// `count == 1 ? … : …` (or forget to), which kept producing "1 quartiers".
    func frNoun(_ singular: String, plural: String? = nil) -> String {
        self > 1 ? (plural ?? singular + "s") : singular
    }
}
