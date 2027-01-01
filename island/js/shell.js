// Island Story: the app around the page, when there is one (IslandStory/App/IslandView.swift). It does two things a page cannot do on
// a telephone: a tap in the palm, and the sheet that keeps or sends a picture. In a browser there is no app, and everything asks the
// browser as before.

const ear = () => globalThis.webkit?.messageHandlers?.app;

/// Whether the game runs in its own app.
export const inApp = () => !!ear();
/// What the palm feels, by its name in haptics.js, and how hard (0 to 1). False when there is no app to feel it with.
export function feels(feel, hard = 1) { const to = ear(); if (!to) return false; to.postMessage({ feel, hard }); return true; }
/// Hands a picture, as a data address, to the sheet of the telephone. False when there is none.
export function hands(picture) { const to = ear(); if (!to || !/^data:image\//.test(picture)) return false; to.postMessage({ picture }); return true; }
