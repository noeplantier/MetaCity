// Photo and trailer studio: a free camera, soft focus, framing, PNG export, and a short Canggu trailer.
import { inApp, hands } from './shell.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const FRAMES = [['none', 'None'], ['thin', 'Frame'], ['bars', '2.39']];
const MIME_ORDER = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
const COVER_MS = 1400;
const MAX_DIST = 40;
const MIN_H = 0.35;
const MAX_H = 30;
const WALK_SPEED = 3;
const RUN_SPEED = 9;
const WATERMARK = 'MetaCity : Island Story';
const BAR_RATIO = 2.39;

export const SHOTS = [
  {
    name: 'beach', town: 'Canggu', mood: 'golden', secs: 6, stand: [-985, 770],
    path: [[-950, 812, 3], [-985, 772, 2.2], [-1020, 735, 2.6]],
    look: [[-1000, 745, 1.4], [-1030, 715, 1.4], [-1070, 680, 1.5]],
  },
  {
    name: 'rice fields', town: 'Canggu', mood: 'golden', secs: 6, stand: [-380, -110],
    path: [[-374, -104, 3.4], [-382, -112, 2.6], [-390, -119, 3.8]],
    look: [[-388, -118, 0.8], [-400, -130, 0.8], [-414, -144, 1]],
  },
  {
    name: 'street by night', town: 'Canggu', mood: 'evening', secs: 6, stand: [-871, 324],
    path: [[-868, 319, 2.5], [-874, 329, 2], [-880, 339, 2.4]],
    look: [[-876, 332, 1.4], [-883, 343, 1.5], [-889, 354, 1.7]],
  },
];

/// Smooth Catmull-Rom interpolation through [x, z, h] points, eased at both ends.
export const along = (points, t) => {
  if (!Array.isArray(points) || !points.length) return [0, 0, 0];
  const last = points[points.length - 1];
  const first = points[0];
  const clean = p => [Number(p?.[0]) || 0, Number(p?.[1]) || 0, Number(p?.[2]) || 0];
  if (points.length === 1) return clean(first);
  const u = Number.isFinite(t) ? clamp(t, 0, 1) : 0;
  if (u <= 0) return clean(first);
  if (u >= 1) return clean(last);
  const e = u * u * (3 - 2 * u);
  const n = points.length - 1;
  const s = e * n;
  const i = Math.min(n - 1, Math.floor(s));
  const f = s - i;
  const f2 = f * f;
  const f3 = f2 * f;
  const p0 = clean(points[Math.max(0, i - 1)]);
  const p1 = clean(points[i]);
  const p2 = clean(points[Math.min(n, i + 1)]);
  const p3 = clean(points[Math.min(n, i + 2)]);
  return [0, 1, 2].map(k => {
    const v = 0.5 * (
      2 * p1[k]
      + (-p0[k] + p2[k]) * f
      + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f2
      + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f3
    );
    return Number.isFinite(v) ? v : p1[k];
  });
};

const drawWatermark = (ctx, w, h, frame = 'none') => {
  const size = Math.max(12, Math.round(w / 42));
  ctx.save();
  ctx.font = `700 ${size}px -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, size * 0.16);
  ctx.strokeStyle = 'rgba(0, 14, 24, 0.55)';
  ctx.shadowColor = 'rgba(0, 14, 24, 0.72)';
  ctx.shadowBlur = Math.max(4, Math.round(size * 0.35));
  // inside the frame, or above the lower bar
  const inset = frame === 'thin' ? Math.round(Math.min(w, h) * 0.035) + size * 0.7 : 0, bar = frame === 'bars' ? Math.max(0, (h - w / BAR_RATIO) / 2) : 0;
  const x = inset ? w - inset : w * 0.975;
  const y = inset ? h - inset : h * 0.965 - bar;
  ctx.strokeText(WATERMARK, x, y);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText(WATERMARK, x, y);
  ctx.restore();
};

const supportsCanvasFilter = ctx => {
  try {
    if (!('filter' in ctx)) return false;
    ctx.filter = 'blur(1px)';
    const ok = ctx.filter === 'blur(1px)';
    ctx.filter = 'none';
    return ok;
  } catch {
    return false;
  }
};

const applySoftFocus = (ctx, from, w, h) => {
  const blur = document.createElement('canvas');
  blur.width = w;
  blur.height = h;
  const b = blur.getContext('2d');
  if (!b) return;
  const px = Math.max(2, Math.round(Math.min(w, h) * 0.0075));
  if (supportsCanvasFilter(b)) {
    b.filter = `blur(${px}px)`;
    b.drawImage(from, 0, 0, w, h);
    b.filter = 'none';
  } else {
    const sw = Math.max(1, Math.round(w / 8));
    const sh = Math.max(1, Math.round(h / 8));
    const small = document.createElement('canvas');
    small.width = sw;
    small.height = sh;
    const s = small.getContext('2d');
    if (!s) return;
    s.imageSmoothingEnabled = true;
    s.drawImage(from, 0, 0, sw, sh);
    b.imageSmoothingEnabled = true;
    b.drawImage(small, 0, 0, w, h);
  }
  b.globalCompositeOperation = 'destination-in';
  const grad = b.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
  grad.addColorStop(0.275, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(0.725, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 1)');
  b.fillStyle = grad;
  b.fillRect(0, 0, w, h);
  ctx.drawImage(blur, 0, 0);
};

const applyFrame = (ctx, w, h, mode) => {
  if (mode === 'thin') {
    const inset = Math.round(Math.min(w, h) * 0.035);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.0025);
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    ctx.restore();
  } else if (mode === 'bars') {
    const visibleH = w / BAR_RATIO;
    const barH = Math.max(0, (h - visibleH) / 2);
    if (barH > 0) {
      ctx.save();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
      ctx.restore();
    }
  }
};

export class Studio {
  constructor(story) {
    this.story = story;
    this.on = false;
    this.rolling = false;
    this.eye = [0, 2, 0];
    this.yaw = 0;
    this.pitch = 0;
    this.fov = 50;
    this.blur = false;
    this.frame = 'none';
    this.wantShot = false;
    this.wasMood = null;
    this.shotPose = null;
    this.root = null;
    this.ui = null;
    this.recAbort = false;
    this.recPaused = false;
    this.recCover = false;
    this.recCanvas = null;
    this.recCtx = null;
    this.recorder = null;
    this.stream = null;
    this.sleepCancel = null;
    this.onResize = null;
    this.onVisibility = null;
    this.savedTrailer = null;
  }

  ground(x, z) {
    const g = this.story.w?.ground?.(x, z);
    return Number.isFinite(g) ? g : 0;
  }

  canRecord() {
    if (inApp() || !globalThis.MediaRecorder) return false;
    const canvas = this.story.w?.canvas;
    if (canvas) return typeof canvas.captureStream === 'function';
    return typeof globalThis.HTMLCanvasElement !== 'undefined'
      && typeof globalThis.HTMLCanvasElement.prototype?.captureStream === 'function';
  }

  open() {
    const s = this.story;
    if (this.on || s.talking || s.drive?.riding || s.caught) return false;
    this.wasMood = s.mood;
    const pose = s.pose || { eye: [s.s.x, this.ground(s.s.x, s.s.z) + 1.6, s.s.z], target: [s.s.x, this.ground(s.s.x, s.s.z) + 1.4, s.s.z - 5] };
    const ex = Number.isFinite(pose.eye?.[0]) ? pose.eye[0] : s.s.x;
    const ez = Number.isFinite(pose.eye?.[2]) ? pose.eye[2] : s.s.z;
    const g = this.ground(ex, ez);
    const ey = Number.isFinite(pose.eye?.[1]) ? clamp(pose.eye[1], g + MIN_H, g + MAX_H) : g + 1.6;
    this.eye = [ex, ey, ez];
    const tx = Number.isFinite(pose.target?.[0]) ? pose.target[0] : ex;
    const ty = Number.isFinite(pose.target?.[1]) ? pose.target[1] : ey;
    const tz = Number.isFinite(pose.target?.[2]) ? pose.target[2] : ez - 1;
    const vx = tx - ex, vy = ty - ey, vz = tz - ez;
    this.yaw = Math.atan2(vx, -vz);
    this.pitch = clamp(Math.atan2(vy, Math.hypot(vx, vz)), -1.3, 1.3);
    this.fov = s.w?.wide?.() ? 60 : 50;
    this.wantShot = false;
    this.on = true;

    this.build();
    this.rebuildMoods();
    this.syncControls();
    this.syncOverlays();
    if (this.root) this.root.hidden = false;
    document.getElementById('story')?.classList.add('studio');

    this.onResize = () => this.syncBarSize();
    window.addEventListener('resize', this.onResize);
    this.syncBarSize();

    s.immerse(true);
    s.w?.redraw?.();
    return true;
  }

  close() {
    if (!this.on && !this.rolling) return;
    this.on = false;
    if (this.rolling) {
      const saved = this.savedTrailer;
      this.stopTrailer();
      if (saved) {
        this.story.s.x = saved.x;
        this.story.s.z = saved.z;
      }
    }
    if (this.root) this.root.hidden = true;
    this.root?.classList.remove('rolling');
    document.getElementById('story')?.classList.remove('studio');
    if (this.onResize) {
      window.removeEventListener('resize', this.onResize);
      this.onResize = null;
    }
    this.wantShot = false;
    this.shotPose = null;
    this.story.mood = this.wasMood;
    this.story.paintSky();
    this.story.immerse(false);
  }

  pose() {
    if (this.rolling && this.shotPose) return this.shotPose;
    const [ex, ey, ez] = this.eye;
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    return {
      eye: [ex, ey, ez],
      target: [ex + Math.sin(this.yaw) * cp * 10, ey + sp * 10, ez - Math.cos(this.yaw) * cp * 10],
      near: 0.2,
      fov: this.fov * DEG,
    };
  }

  step(dt) {
    if (!this.on) return false;
    if (this.rolling || !Number.isFinite(dt) || dt < 0) return true;
    const go = this.story.intent();
    if (go && go.mag > 0.01) {
      const speed = (go.run ? RUN_SPEED : WALK_SPEED) * clamp(go.mag, 0, 1);
      let nx = this.eye[0] + go.dx * speed * dt;
      let nz = this.eye[2] + go.dz * speed * dt;
      const ox = this.story.s.x, oz = this.story.s.z;
      const dist = Math.hypot(nx - ox, nz - oz);
      if (dist > MAX_DIST) {
        nx = ox + (nx - ox) / dist * MAX_DIST;
        nz = oz + (nz - oz) / dist * MAX_DIST;
      }
      const g = this.ground(nx, nz);
      const ny = clamp(this.eye[1], g + MIN_H, g + MAX_H);
      this.eye = [nx, ny, nz];
      this.syncHeight();
    }
    return this.on;
  }

  drag(dx, dy) {
    if (!this.on || this.rolling) return;
    this.yaw += dx;
    this.pitch = clamp(this.pitch + dy, -1.3, 1.3);
  }

  zoom(factor) {
    if (!this.on || this.rolling || !Number.isFinite(factor) || factor <= 0) return;
    this.fov = clamp(this.fov * factor, 20, 90);
    this.syncLens();
  }

  shoot() {
    if (!this.on || this.rolling) return;
    this.wantShot = true;
    this.story.flashUntil = (this.story.now || performance.now()) + 420;
    this.story.w?.redraw?.();
  }

  drawn(canvas) {
    if (!canvas) return;
    if (this.wantShot) {
      this.wantShot = false;
      this.exportPhoto(canvas);
    }
    if (this.rolling && this.recCtx && this.recCanvas && !this.recPaused && !this.recCover) {
      const rw = this.recCanvas.width, rh = this.recCanvas.height;
      this.recCtx.drawImage(canvas, 0, 0, rw, rh);
      drawWatermark(this.recCtx, rw, rh);
    }
  }

  exportPhoto(from) {
    const c = document.createElement('canvas');
    c.width = from.width;
    c.height = from.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(from, 0, 0);
    if (this.blur) applySoftFocus(ctx, from, c.width, c.height);
    applyFrame(ctx, c.width, c.height, this.frame);
    drawWatermark(ctx, c.width, c.height, this.frame);

    const townId = String(this.story.town?.id || 'bali').toLowerCase();
    const filename = `island-story-${townId}.png`;

    if (inApp()) {
      this.story.photo = { width: c.width, height: c.height };
      if (hands(c.toDataURL('image/jpeg', 0.92))) {
        globalThis.dispatchEvent?.(new CustomEvent('island:photo'));
        this.story.toast('Photo saved', 2200);
      }
      return;
    }

    c.toBlob(async blob => {
      if (!blob) return;
      this.story.photo = { size: blob.size, width: c.width, height: c.height };
      const file = new File([blob], filename, { type: 'image/png' });
      const coarse = globalThis.matchMedia?.('(pointer: coarse)')?.matches;
      if (coarse && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          globalThis.dispatchEvent?.(new CustomEvent('island:photo'));
          this.story.toast('Photo saved', 2200);
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      globalThis.dispatchEvent?.(new CustomEvent('island:photo'));
      this.story.toast('Photo saved', 2200);
    }, 'image/png');
  }

  // ------------------------------------------------------------------------------ trailer

  wait(ms) {
    return new Promise(resolve => {
      if (this.recAbort) { resolve(); return; }
      const done = () => { clearTimeout(timer); this.sleepCancel = null; resolve(); };
      const timer = setTimeout(done, ms);
      this.sleepCancel = done;
    });
  }

  nextFrame() {
    return new Promise(resolve => {
      if (this.recAbort) { resolve(); return; }
      requestAnimationFrame(() => resolve());
    });
  }

  stopTrailer() {
    this.recAbort = true;
    this.sleepCancel?.();
    try {
      if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    } catch { /* recorder may already be stopped */ }
  }

  restoreAfterTrailer() {
    const saved = this.savedTrailer;
    if (!saved) return;
    this.savedTrailer = null;
    const s = this.story;
    s.s.x = saved.x;
    s.s.z = saved.z;
    this.eye = saved.eye;
    this.yaw = saved.yaw;
    this.pitch = saved.pitch;
    this.fov = saved.fov;
    this.shotPose = null;
    if (this.on) {
      s.mood = saved.mood;
      s.paintSky();
      this.rebuildMoods();
      this.syncControls();
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try { track.stop(); } catch { /* ignore */ }
      }
      this.stream = null;
    }
    this.recCanvas = null;
    this.recCtx = null;
    this.recorder = null;
    this.recPaused = false;
    this.recCover = false;
    this.rolling = false;
    if (this.ui) {
      this.ui.cover.hidden = true;
      this.ui.rec.hidden = true;
      this.ui.panel.hidden = !this.on;
    }
    this.root?.classList.remove('rolling');
    this.syncOverlays();
    s.w?.redraw?.();
  }

  async startTrailer() {
    if (this.rolling || !this.canRecord()) return;
    const s = this.story;
    if (s.town?.id !== 'Canggu') {
      s.toast('The trailer is filmed in Canggu', 2800);
      return;
    }
    const from = s.w?.canvas;
    if (!from || !from.width || !from.height) return;

    const totalSecs = SHOTS.reduce((sum, sh) => sum + sh.secs, 0);
    const rw = Math.max(2, Math.min(1280, from.width) & ~1);
    const rh = Math.max(2, Math.round(rw * from.height / from.width) & ~1);
    const recCanvas = document.createElement('canvas');
    recCanvas.width = rw;
    recCanvas.height = rh;
    const recCtx = recCanvas.getContext('2d');
    if (!recCtx) return;

    const mimeType = MIME_ORDER.find(t => {
      try { return MediaRecorder.isTypeSupported(t); } catch { return false; }
    }) || '';

    this.savedTrailer = {
      x: s.s.x,
      z: s.s.z,
      mood: s.mood,
      eye: [...this.eye],
      yaw: this.yaw,
      pitch: this.pitch,
      fov: this.fov,
    };
    this.recAbort = false;
    this.recPaused = false;
    this.recCover = true;
    this.rolling = true;
    this.recCanvas = recCanvas;
    this.recCtx = recCtx;

    this.ui.panel.hidden = true;
    this.ui.blur.hidden = true;
    this.ui.frame.dataset.frame = 'none';
    this.ui.rec.hidden = false;
    this.ui.recText.textContent = `Recording 0 / ${totalSecs} s`;
    this.root.classList.add('rolling');

    this.onVisibility = () => { if (document.hidden) this.stopTrailer(); };
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', this.onVisibility);

    const chunks = [];
    let stopPromise = null;
    try {
      const stream = recCanvas.captureStream(30);
      this.stream = stream;
      const options = mimeType
        ? { mimeType, videoBitsPerSecond: 8_000_000 }
        : { videoBitsPerSecond: 8_000_000 };
      const recorder = new MediaRecorder(stream, options);
      this.recorder = recorder;
      recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      stopPromise = new Promise(resolve => {
        recorder.onstop = () => resolve();
        recorder.onerror = () => { this.recAbort = true; resolve(); };
      });

      let recordedBefore = 0;
      const setShotPose = (shot, u) => {
        const p = along(shot.path, u);
        const l = along(shot.look, u);
        this.shotPose = {
          eye: [p[0], this.ground(p[0], p[1]) + p[2], p[1]],
          target: [l[0], this.ground(l[0], l[1]) + l[2], l[1]],
          near: 0.2,
          fov: 50 * DEG,
        };
      };

      for (let i = 0; i < SHOTS.length && !this.recAbort; i++) {
        const shot = SHOTS[i];
        this.recCover = true;
        this.recPaused = true;
        this.ui.cover.hidden = false;
        if (recorder.state === 'recording') {
          try { recorder.pause(); } catch { /* ignore */ }
        }
        s.s.x = shot.stand[0];
        s.s.z = shot.stand[1];
        s.mood = shot.mood;
        s.paintSky();
        setShotPose(shot, 0);
        s.w?.redraw?.();
        await this.wait(COVER_MS);
        if (this.recAbort) break;

        this.ui.cover.hidden = true;
        this.recCover = false;
        this.recPaused = false;
        if (recorder.state === 'inactive') recorder.start(250);
        else if (recorder.state === 'paused') {
          try { recorder.resume(); } catch { /* ignore */ }
        }

        const start = performance.now();
        const durMs = shot.secs * 1000;
        while (!this.recAbort) {
          const elapsed = performance.now() - start;
          const u = clamp(elapsed / durMs, 0, 1);
          setShotPose(shot, u);
          s.w?.redraw?.();
          const secNow = Math.min(totalSecs, Math.ceil(recordedBefore + elapsed / 1000));
          this.ui.recText.textContent = `Recording ${secNow} / ${totalSecs} s`;
          if (elapsed >= durMs) break;
          await this.nextFrame();
        }
        recordedBefore += shot.secs;
      }

      this.recPaused = true;
      this.recCover = false;
      this.ui.cover.hidden = true;
      if (recorder.state !== 'inactive') {
        recorder.stop();
        await Promise.race([stopPromise, new Promise(r => setTimeout(r, 2000))]);
      }

      if (!this.recAbort && chunks.length) {
        const type = mimeType || recorder.mimeType || 'video/webm';
        const ext = /mp4/i.test(type) ? 'mp4' : 'webm';
        const blob = new Blob(chunks, { type });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `island-story-trailer.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        globalThis.dispatchEvent?.(new CustomEvent('island:trailer'));
        s.toast('Trailer saved', 2600);
      }
    } catch (err) {
      console.warn('trailer', err);
      s.toast('Could not record trailer', 2600);
    } finally {
      if (this.onVisibility) {
        document.removeEventListener('visibilitychange', this.onVisibility);
        window.removeEventListener('pagehide', this.onVisibility);
        this.onVisibility = null;
      }
      this.restoreAfterTrailer();
    }
  }

  // ------------------------------------------------------------------------------ UI

  build() {
    if (this.root) return;
    const host = document.getElementById('story');
    if (!host) return;
    const root = document.createElement('div');
    root.id = 'story-studio';
    root.hidden = true;

    const el = (tag, cls, attrs = {}) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      return node;
    };

    const blur = el('div', '', { id: 'story-studio-blur', 'aria-hidden': 'true' });
    blur.hidden = true;

    const frame = el('div', '', { id: 'story-studio-frame', 'aria-hidden': 'true', 'data-frame': this.frame });
    const cover = el('div', '', { id: 'story-studio-cover', 'aria-hidden': 'true' });
    cover.hidden = true;

    const rec = el('div', '', { id: 'story-studio-rec', role: 'status', 'aria-live': 'polite' });
    rec.hidden = true;
    const recDot = el('i', 'studio-rec-dot', { 'aria-hidden': 'true' });
    const recText = el('span', 'studio-rec-text');
    const stopBtn = el('button', 'studio-rec-stop', { type: 'button', 'aria-label': 'Stop recording' });
    stopBtn.textContent = 'Stop';
    stopBtn.onclick = () => this.stopTrailer();
    rec.append(recDot, recText, stopBtn);

    const panel = el('section', '', { id: 'story-studio-panel', role: 'region', 'aria-label': 'Photo studio' });

    const head = el('header', 'studio-head');
    const title = el('h2');
    title.textContent = 'Studio';
    const closeBtn = el('button', 'studio-close', { type: 'button', 'aria-label': 'Close studio' });
    closeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    closeBtn.onclick = () => this.close();
    head.append(title, closeBtn);

    const sliders = el('div', 'studio-sliders');
    const makeSlider = (id, label, min, max, step, onInput) => {
      const wrap = el('label', 'studio-field', { for: id });
      const top = el('span', 'studio-label');
      const name = el('b');
      name.textContent = label;
      const out = el('output', '', { for: id });
      top.append(name, out);
      const input = el('input', '', { id, type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label });
      input.oninput = () => onInput(Number(input.value));
      wrap.append(top, input);
      return { wrap, input, out };
    };

    const height = makeSlider('studio-height', 'Height', 0.4, MAX_H, 0.1, val => {
      const g = this.ground(this.eye[0], this.eye[2]);
      this.eye[1] = clamp(g + val, g + MIN_H, g + MAX_H);
      this.syncHeight();
      this.story.w?.redraw?.();
    });
    const lens = makeSlider('studio-lens', 'Lens', 20, 90, 1, val => {
      this.fov = clamp(val, 20, 90);
      this.syncLens();
      this.story.w?.redraw?.();
    });
    sliders.append(height.wrap, lens.wrap);

    const moodGroup = el('div', 'studio-group');
    const moodTitle = el('span', 'studio-group-label');
    moodTitle.textContent = 'Hour';
    const moodRow = el('div', 'studio-seg', { role: 'group', 'aria-label': 'Hour' });
    moodGroup.append(moodTitle, moodRow);

    const lookRow = el('div', 'studio-look');
    const blurBtn = el('button', 'studio-toggle', { type: 'button', 'aria-label': 'Soft focus blur', 'aria-pressed': 'false' });
    blurBtn.textContent = 'Blur';
    blurBtn.onclick = () => {
      this.blur = !this.blur;
      this.syncControls();
      this.syncOverlays();
    };

    const frameSeg = el('div', 'studio-seg studio-frames', { role: 'group', 'aria-label': 'Frame' });
    const frameBtns = FRAMES.map(([key, label]) => {
      const btn = el('button', '', { type: 'button', 'data-frame': key, 'aria-label': `Frame: ${label}`, 'aria-pressed': 'false' });
      btn.textContent = label;
      btn.onclick = () => {
        this.frame = key;
        this.syncControls();
        this.syncOverlays();
      };
      frameSeg.append(btn);
      return btn;
    });
    lookRow.append(blurBtn, frameSeg);

    const actions = el('div', 'studio-actions');
    const photoBtn = el('button', 'studio-photo', { type: 'button', 'aria-label': 'Take photo' });
    photoBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/></svg><span>Photo</span>';
    photoBtn.onclick = () => this.shoot();
    actions.append(photoBtn);

    let trailerBtn = null;
    if (this.canRecord()) {
      trailerBtn = el('button', 'studio-trailer', { type: 'button', 'aria-label': 'Record trailer' });
      trailerBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/></svg><span>Trailer</span>';
      trailerBtn.onclick = () => this.startTrailer();
      actions.append(trailerBtn);
    }

    panel.append(head, sliders, moodGroup, lookRow, actions);
    root.append(blur, frame, cover, rec, panel);
    host.append(root);

    this.root = root;
    this.ui = {
      blur, frame, cover, rec, recText, panel,
      height, lens, moodRow, blurBtn, frameBtns, photoBtn, trailerBtn,
    };
  }

  rebuildMoods() {
    if (!this.ui) return;
    const { moodRow } = this.ui;
    moodRow.innerHTML = '';
    const moods = this.story.moods || { day: 'day', golden: 'golden hour', evening: 'evening' };
    const current = this.story.mood || this.story.sky || 'day';
    this.ui.moodBtns = Object.entries(moods).map(([key, name]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.mood = key;
      btn.textContent = name;
      btn.setAttribute('aria-label', `Hour: ${name}`);
      btn.setAttribute('aria-pressed', String(key === current));
      btn.onclick = () => {
        this.story.mood = key;
        this.story.paintSky();
        this.syncMoods();
        this.story.w?.redraw?.();
      };
      moodRow.append(btn);
      return btn;
    });
  }

  syncMoods() {
    if (!this.ui?.moodBtns) return;
    const current = this.story.mood || this.story.sky || 'day';
    for (const btn of this.ui.moodBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mood === current));
    }
  }

  syncHeight() {
    if (!this.ui) return;
    const h = clamp(this.eye[1] - this.ground(this.eye[0], this.eye[2]), 0.4, MAX_H);
    this.ui.height.input.value = h.toFixed(1);
    this.ui.height.out.textContent = `${h.toFixed(1)} m`;
  }

  syncLens() {
    if (!this.ui) return;
    const f = Math.round(clamp(this.fov, 20, 90));
    this.ui.lens.input.value = String(f);
    this.ui.lens.out.textContent = `${f}°`;
  }

  syncControls() {
    if (!this.ui) return;
    this.syncHeight();
    this.syncLens();
    this.syncMoods();
    this.ui.blurBtn.setAttribute('aria-pressed', String(this.blur));
    for (const btn of this.ui.frameBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.frame === this.frame));
    }
  }

  syncBarSize() {
    if (!this.ui) return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const bar = Math.max(0, (h - w / BAR_RATIO) / 2);
    this.ui.frame.style.setProperty('--bar-h', `${bar}px`);
  }

  syncOverlays() {
    if (!this.ui) return;
    this.ui.blur.hidden = !this.blur || this.rolling;
    this.ui.frame.dataset.frame = this.rolling ? 'none' : this.frame;
    this.syncBarSize();
  }
}
