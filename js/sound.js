// The drone's motors, synthesised: two detuned buzzes and the hiss of the rotors, following the
// effort asked of them. Silent until the visitor turns it on.

export class Motors {
  constructor() { this.context = null; }

  get on() { return this.context?.state === 'running'; }

  /// Must be called from a tap or a key press: browsers only open sound then.
  start() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      const context = this.context = new Context();
      this.master = context.createGain();
      this.master.gain.value = 0;
      this.master.connect(context.destination);
      const soften = context.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = 900;
      soften.connect(this.master);
      this.buzz = [1, 1.013].map(detune => {
        const oscillator = context.createOscillator();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = 90 * detune;
        oscillator.connect(soften);
        oscillator.start();
        return { oscillator, detune };
      });
      const noise = context.createBuffer(1, context.sampleRate, context.sampleRate), data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const air = context.createBufferSource();
      air.buffer = noise;
      air.loop = true;
      this.band = context.createBiquadFilter();
      this.band.type = 'bandpass';
      this.band.frequency.value = 500;
      const hiss = context.createGain();
      hiss.gain.value = 0.9;
      air.connect(this.band).connect(hiss).connect(this.master);
      air.start();
    }
    this.context.resume();
  }

  stop() {
    this.context?.suspend();
  }

  /// `effort` from 0 (hovering) to 1 (flat out).
  set(effort) {
    if (!this.on) return;
    const at = this.context.currentTime, pitch = 88 + effort * 100;
    for (const { oscillator, detune } of this.buzz) oscillator.frequency.setTargetAtTime(pitch * detune, at, 0.15);
    this.band.frequency.setTargetAtTime(450 + effort * 900, at, 0.2);
    this.master.gain.setTargetAtTime(0.035 + effort * 0.03, at, 0.2);
  }
}
