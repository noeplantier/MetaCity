// Island Story: speaking to people out loud. The browser's own speech recognition turns one sentence into text, which
// then goes the way typed text goes. The microphone opens only when its button is pressed, after the visitor has been
// told where the sound goes, for one sentence, and closes by itself. Nothing is recorded or kept here. Where there is no
// recognition, or it fails, one writes instead.

export const VOICE_KEY = 'mc-story-voice';
const LONGEST = 12000;                                      // ms the microphone stays open at most
export const TROUBLE = {
  'not-allowed': 'Le micro est bloqué pour ce site. Tu peux l’autoriser dans les réglages du navigateur, ou écrire.',
  'service-not-allowed': 'Le navigateur refuse la reconnaissance vocale ici. Écris plutôt.',
  'audio-capture': 'Aucun micro trouvé. Écris plutôt.',
  'no-speech': 'Je n’ai rien entendu. Réessaie, ou écris.',
  network: 'La reconnaissance vocale a besoin du réseau et ne répond pas. Écris plutôt.',
  'language-not-supported': 'Le français n’est pas disponible pour la voix ici. Écris plutôt.',
};
/// What the visitor agrees to, for each way the sound may go.
export const TERMS = {
  local: { text: 'Le micro s’ouvre pour une phrase, puis se ferme. Ta voix est transcrite sur cet appareil : rien n’est enregistré, rien n’est envoyé.', yes: 'Utiliser le micro' },
  service: { text: 'Le micro s’ouvre pour une phrase, puis se ferme. MetaCity n’enregistre rien, mais ton navigateur peut envoyer le son au service de son éditeur pour le transcrire.', yes: 'D’accord, utiliser le micro' },
  pack: { text: 'Ton navigateur sait transcrire le français sans rien envoyer, une fois la langue présente sur l’appareil. S’il lui manque, il la télécharge.', yes: 'Préparer le français ici' },
};

export class Voice {
  /// `scope`: where the browser keeps its recognition; `store`: get and set, for the visitor's answer; `inApp`: inside the
  /// iPhone app, whose web view has none that works.
  constructor({ scope = globalThis, store = null, inApp = false, lang = 'fr-FR' } = {}) {
    this.Api = inApp || scope.isSecureContext === false ? null : scope.SpeechRecognition || scope.webkitSpeechRecognition || null;
    this.store = store; this.lang = lang; this.now = null;
  }

  get possible() { return !!this.Api; }
  get listening() { return !!this.now; }

  /// Where the sound would go: 'local' stays on the device, 'pack' could once the language is there, 'service' the browser's own.
  async way() {
    if (!this.Api) return null;
    if (typeof this.Api.available !== 'function') return 'service';
    try {
      const has = await this.Api.available({ langs: [this.lang], processLocally: true });
      return has === 'available' ? 'local' : has === 'downloadable' || has === 'downloading' ? 'pack' : 'service';
    } catch { return 'service'; }
  }

  agreed(way) { const said = this.store?.get(VOICE_KEY) || ''; return said === way || (said === 'service' && way !== 'pack'); }
  agree(way) { this.store?.set(VOICE_KEY, way); }
  withdraw() { this.stop(); this.store?.set(VOICE_KEY, ''); }

  /// Asks the browser to have the language on the device; true when it is. Only from a press of a button.
  async prepare() { try { return (await this.Api.install({ langs: [this.lang], processLocally: true })) === true; } catch { return false; } }

  /// Listens for one sentence. `on`: { part(text), done(text), fail(words), end() }.
  listen(way, on) {
    if (!this.Api || this.now) return false;
    const ear = new this.Api(), one = this.now = { ear, text: '', over: false, failed: false };
    Object.assign(ear, { lang: this.lang, continuous: false, interimResults: true, maxAlternatives: 1 });
    if (way === 'local' && 'processLocally' in ear) ear.processLocally = true;
    const close = () => { if (one.over) return; one.over = true; clearTimeout(one.timer); if (this.now === one) this.now = null; if (one.quiet) { on.end?.(); return; } if (one.text) on.done?.(one.text); else if (!one.failed) on.fail?.(TROUBLE['no-speech']); on.end?.(); };
    ear.onresult = event => { one.text = Array.from(event.results, r => r[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); on.part?.(one.text); if (event.results[event.results.length - 1].isFinal) ear.stop(); };
    ear.onerror = event => { if (event.error === 'aborted') return; one.failed = true; one.text = ''; on.fail?.(TROUBLE[event.error] || 'La voix ne passe pas. Écris plutôt.'); };
    ear.onend = close;
    one.timer = setTimeout(() => ear.stop(), LONGEST);
    try { ear.start(); } catch { one.failed = true; on.fail?.(TROUBLE['service-not-allowed']); close(); return false; }
    return true;
  }

  /// Closes the microphone at once; what was half said is dropped.
  stop() { const one = this.now; if (!one) return; one.quiet = true; try { one.ear.abort(); } catch { /* already closed */ } one.ear.onend?.(); }
}
