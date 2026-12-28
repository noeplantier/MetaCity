// Island Story: what one runs into, drawn over the picture. Only with ?debug in the address: nothing here is loaded otherwise.
// Houses red, things amber, vehicles blue, people and animals white, one's own footprint green; a dot where wheels may not go
// though nothing stands there (drive.js: bars): water blue, a temple's court pink, a cliff or the edge of the ground black.
import { footing } from './drive.js';

const HUE = { house: '#ff3b30', thing: '#ffb000', traffic: '#2f9bff', vehicle: '#2f9bff', body: '#ffffff', own: '#2ee66b', water: '#2f7bff', temple: '#ff5ec4', cliff: '#000000', edge: '#000000' };

export class Overlay {
  constructor(story) { this.story = story; this.last = null; }

  paint(ctx, view) {
    const st = this.story, { drive, bodies, w } = st, m = drive.riding?.m, x = m ? m.x : st.s.x, z = m ? m.z : st.s.z;
    const line = (points, colour, up = 0.5, wide = 2) => {
      ctx.strokeStyle = colour; ctx.lineWidth = wide; ctx.beginPath(); let on = false;
      for (const [a, b] of points) { const p = st.project(view, a, w.ground(a, b) + up, b); if (p.q < 0.4) { on = false; continue; } if (on) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); on = true; }
      ctx.stroke();
    };
    const round = (cx, cz, r) => Array.from({ length: 13 }, (_, k) => [cx + Math.cos(k * Math.PI / 6) * r, cz + Math.sin(k * Math.PI / 6) * r]);
    for (const [what, points] of drive.wheels.outlines(x, z)) line(points, HUE[what] || HUE.thing);
    for (const b of bodies.list) line(round(b.x, b.z, b.r), b.o?.down ? HUE.house : HUE.body, 0.05, 1.5);
    for (let i = -14; i <= 14; i += 2) for (let j = -14; j <= 14; j += 2) { const why = drive.bars(x + i, z + j); if (!why) continue; const p = st.project(view, x + i, w.ground(x + i, z + j) + 0.1, z + j); if (p.q > 0.4) { ctx.fillStyle = HUE[why]; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); } }
    if (m) {
      const [l, half] = footing(m), s = Math.sin(m.h), c = -Math.cos(m.h); line([[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]].map(([a, b]) => [m.x + s * l * a - c * half * b, m.z + c * l * a + s * half * b]), HUE.own, 0.3, 3);
      if (m.knock > 0.6 || drive.barred) this.last = { at: st.now, text: drive.barred && Math.abs(m.v) < 1 ? 'barred: ' + drive.barred : 'knock' }; if (this.last && st.now - this.last.at < 1500) { ctx.fillStyle = '#fff'; ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(this.last.text, view.w / 2, view.h * 0.42); }
    }
  }
}
