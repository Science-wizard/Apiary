// The radius map — thousands of agent bees foraging real flower patches.
// Each agent picks a patch by optimal-foraging logic (rich + near wins),
// flies out along a curved path, works the flowers, and returns pollen-coded.

import { bloomAt } from './data.js';

const AGENT_COUNT = 2600;      // bees on the map (spec: thousands)
const WORLD_KM = 3.4;          // half-width of the map

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class ForageMap {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Array} patches  from data.js
   * @param {object} opts { getWeek(), getActivity(), getFocused(), getPops(), onHover(patch|null) }
   */
  constructor(canvas, patches, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.patches = patches;
    this.opts = opts;
    this.rng = mulberry(20261212);
    this.size = 300;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.staticLayer = document.createElement('canvas');
    this.hoverPatch = null;
    this.counts = { airborne: 0, returning: 0, foraging: 0 };
    this.bloomKey = '';

    // Apiary home slots: 12 hive positions in a tiny grid at map centre.
    this.homes = [];
    for (let i = 0; i < 12; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      this.homes.push({ x: (col - 1.5) * 0.11, y: (row - 1) * 0.10 });
    }

    // Precompute a stable irregular blob + flower field per patch.
    this.patchGeom = patches.map((p, pi) => {
      const r = mulberry(9000 + pi * 777);
      const rad = (p.angle * Math.PI) / 180;
      const cx = Math.cos(rad) * p.km, cy = Math.sin(rad) * p.km;
      const blob = [];
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr = p.size * (0.72 + r() * 0.5);
        blob.push({ dx: Math.cos(a) * rr, dy: Math.sin(a) * rr * 0.82 });
      }
      const flowers = [];
      for (let i = 0; i < 130; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * p.size * 0.92;
        flowers.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.82, s: 0.8 + r() * 1.6, tw: r() * 6.28 });
      }
      return { rad, cx, cy, blob, flowers, dist: p.km };
    });

    this.agents = [];
    for (let i = 0; i < AGENT_COUNT; i++) {
      this.agents.push(this.newAgent(true));
    }

    canvas.addEventListener('pointermove', (e) => this.onPointer(e));
    canvas.addEventListener('pointerleave', () => this.setHover(null));
    this.resize();
  }

  // -- coordinate helpers ----------------------------------------------------
  toPx(xKm, yKm) {
    const half = this.size / 2;
    const s = half / WORLD_KM;
    return { x: half + xKm * s, y: half + yKm * s };
  }
  toKm(px, py) {
    const half = this.size / 2;
    const s = half / WORLD_KM;
    return { x: (px - half) / s, y: (py - half) / s };
  }

  patchWeights(week) {
    return this.patches.map((p) => {
      const b = bloomAt(p, week);
      return b * p.nectar * (1 / (0.55 + p.km * 0.5));
    });
  }
  pickWeighted(weights, rng) {
    let sum = 0;
    for (const w of weights) sum += w;
    if (sum <= 0) return Math.floor(rng() * weights.length);
    let r = rng() * sum;
    for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i; }
    return weights.length - 1;
  }

  newAgent(scatter = false) {
    const rng = this.rng;
    const week = this.opts.getWeek();
    const weights = this.patchWeights(week);
    const pops = this.opts.getPops ? this.opts.getPops() : null;
    let hive = Math.floor(rng() * 12);
    if (pops) hive = this.pickWeighted(pops, rng);
    const patch = this.pickWeighted(weights, rng);
    const g = this.patchGeom[patch];
    const f = g.flowers[Math.floor(rng() * g.flowers.length)];
    const home = this.homes[hive];
    const tx = g.cx + f.dx, ty = g.cy + f.dy;
    // Curved flight path: control point bowed sideways from the straight line.
    const mx = (home.x + tx) / 2, my = (home.y + ty) / 2;
    const dx = tx - home.x, dy = ty - home.y;
    const len = Math.hypot(dx, dy) || 0.001;
    const bow = (rng() - 0.5) * len * 0.55;
    const cxp = mx + (-dy / len) * bow, cyp = my + (dx / len) * bow;

    const dist = Math.hypot(tx - home.x, ty - home.y);
    const a = {
      hive, patch,
      hx: home.x, hy: home.y, tx, ty, cxp, cyp,
      phase: 0, t: scatter ? rng() : 0,
      outDur: 0.7 + dist * 1.35 + rng() * 1.2,
      forageDur: 0.8 + rng() * 3.2,
      phaseT: scatter ? rng() * 3 : 0,
      jitterSeed: rng() * 1000,
      speedJitter: 0.8 + rng() * 0.5,
    };
    a.retDur = a.outDur * (0.85 + rng() * 0.3);
    return a;
  }

  retarget(a) {
    const fresh = this.newAgent(false);
    Object.assign(a, fresh);
  }

  // -- static layer ----------------------------------------------------------
  resize() {
    const w = this.canvas.clientWidth || 320;
    this.size = w;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(w * this.dpr);
    this.staticLayer.width = this.canvas.width;
    this.staticLayer.height = this.canvas.height;
    this.bloomKey = '';
    this.drawStatic();
  }

  drawStatic() {
    const ctx = this.staticLayer.getContext('2d');
    const S = this.size;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);
    const week = this.opts.getWeek();

    // Soft ground vignette.
    const bg = ctx.createRadialGradient(S / 2, S / 2, S * 0.04, S / 2, S / 2, S * 0.52);
    bg.addColorStop(0, 'rgba(74,52,18,0.55)');
    bg.addColorStop(0.55, 'rgba(46,32,12,0.35)');
    bg.addColorStop(1, 'rgba(20,13,4,0.12)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    // Spokes every 30°.
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.strokeStyle = 'rgba(245,184,65,0.07)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * S * 0.03, Math.sin(a) * S * 0.03);
      ctx.lineTo(Math.cos(a) * S * 0.5, Math.sin(a) * S * 0.5);
      ctx.stroke();
    }
    ctx.restore();

    // Radius rings 1 / 2 / 3 km.
    ctx.font = '600 9px "Space Grotesk", sans-serif';
    for (const km of [1, 2, 3]) {
      const r = (S / 2 / WORLD_KM) * km;
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245,184,65,0.22)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,214,140,0.55)';
      ctx.fillText(km + ' km', S / 2 + r * 0.707 + 4, S / 2 - r * 0.707 - 3);
    }

    // Compass.
    ctx.font = '700 11px "Fraunces", serif';
    ctx.fillStyle = 'rgba(255,230,170,0.8)';
    ctx.textAlign = 'center';
    ctx.fillText('N', S / 2, 14);
    ctx.fillText('S', S / 2, S - 6);
    ctx.fillText('E', S - 10, S / 2 + 4);
    ctx.fillText('W', 10, S / 2 + 4);
    ctx.textAlign = 'left';

    // Flower patches.
    const focused = this.opts.getFocused();
    this.patches.forEach((p, i) => {
      const g = this.patchGeom[i];
      const bloom = bloomAt(p, week);
      const c = this.toPx(g.cx, g.cy);
      const scale = S / 2 / WORLD_KM;
      ctx.beginPath();
      g.blob.forEach((pt, j) => {
        const x = c.x + pt.dx * scale, y = c.y + pt.dy * scale;
        if (j === 0) ctx.moveTo(x, y);
        else {
          const prev = g.blob[j - 1];
          const px = c.x + prev.dx * scale, py = c.y + prev.dy * scale;
          ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        }
      });
      ctx.closePath();
      const dormant = bloom < 0.06;
      ctx.fillStyle = dormant
        ? 'rgba(120,110,80,0.16)'
        : hexA(p.color, 0.10 + bloom * 0.16);
      ctx.fill();
      ctx.strokeStyle = dormant
        ? 'rgba(150,140,110,0.25)'
        : hexA(p.color, 0.35 + bloom * 0.35);
      ctx.lineWidth = 1;
      ctx.stroke();

      // Flower dots.
      for (const f of g.flowers) {
        if (dormant && ((f.tw * 10) | 0) % 3) continue;
        const x = c.x + f.dx * scale, y = c.y + f.dy * scale;
        ctx.beginPath();
        ctx.arc(x, y, f.s * (0.45 + bloom * 0.35), 0, Math.PI * 2);
        ctx.fillStyle = dormant ? 'rgba(160,150,120,0.4)' : hexA(p.color, 0.32 + bloom * 0.34);
        ctx.fill();
      }
    });

    // Faint desire-lines from apiary to patches (stronger when blooming).
    this.patches.forEach((p, i) => {
      const g = this.patchGeom[i];
      const bloom = bloomAt(p, week);
      const a = this.toPx(0, 0), b = this.toPx(g.cx, g.cy);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = hexA(p.color, 0.05 + bloom * 0.14);
      ctx.lineWidth = 1 + bloom * 1.6;
      ctx.stroke();
    });

    // The apiary itself: 12 little hives at the centre.
    this.homes.forEach((h, i) => {
      const pt = this.toPx(h.x, h.y);
      const s = Math.max(4, S * 0.016);
      ctx.fillStyle = i === focused ? '#ffd76a' : 'rgba(255,226,160,0.85)';
      ctx.fillRect(pt.x - s / 2, pt.y - s / 2, s, s * 0.78);
      ctx.fillStyle = 'rgba(60,38,8,0.9)';
      ctx.fillRect(pt.x - s / 2, pt.y - s * 0.1, s, 1.2);
    });
    void focused;
  }

  onPointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    const km = this.toKm(e.clientX - rect.left, e.clientY - rect.top);
    let found = null;
    this.patches.forEach((p, i) => {
      const g = this.patchGeom[i];
      const d = Math.hypot(km.x - g.cx, km.y - g.cy);
      if (d < p.size * 1.05) found = p;
    });
    this.setHover(found);
  }
  setHover(p) {
    if (this.hoverPatch === p) return;
    this.hoverPatch = p;
    this.canvas.style.cursor = p ? 'pointer' : 'default';
    if (this.opts.onHover) this.opts.onHover(p);
  }

  // -- per-frame agents -------------------------------------------------------
  bezier(a, t) {
    const u = 1 - t;
    return {
      x: u * u * a.hx + 2 * u * t * a.cxp + t * t * a.tx,
      y: u * u * a.hy + 2 * u * t * a.cyp + t * t * a.ty,
    };
  }

  update(dt, now) {
    const activity = this.opts.getActivity();
    const focused = this.opts.getFocused();
    let airborne = 0, outbound = 0, returning = 0, foraging = 0;

    // Visible fraction: in winter almost nobody flies.
    const visible = activity < 0.12 ? 0.015 : Math.min(1, 0.25 + activity * 0.9);

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const shown = (i / this.agents.length) < visible;
      a._shown = shown;
      if (!shown) continue;
      airborne++;

      const sp = dt * a.speedJitter * (0.35 + activity * 0.85);
      if (a.phase === 0) {          // outbound
        outbound++;
        a.t += sp / a.outDur;
        if (a.t >= 1) { a.phase = 1; a.phaseT = 0; }
      } else if (a.phase === 1) {   // forage
        a.phaseT += sp;
        foraging++;
        if (a.phaseT >= a.forageDur) { a.phase = 2; a.t = 1; }
      } else {                      // return
        a.t -= sp / a.retDur;
        returning++;
        if (a.t <= 0) this.retarget(a);
      }
      a._shown = true;
      a._focused = a.hive === focused;
    }
    this.counts = { airborne, outbound, returning, foraging };
  }

  draw(now) {
    const ctx = this.ctx;
    const S = this.size;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(this.staticLayer, 0, 0, S, S);

    const focused = this.opts.getFocused();
    for (const a of this.agents) {
      if (!a._shown) continue;
      let xKm, yKm, pollen = false;
      if (a.phase === 1) {
        const wob = 0.018;
        xKm = a.tx + Math.sin(now * 0.004 + a.jitterSeed) * wob * Math.cos(a.jitterSeed);
        yKm = a.ty + Math.cos(now * 0.005 + a.jitterSeed * 1.7) * wob;
      } else {
        const p = this.bezier(a, a.phase === 2 ? a.t : a.t);
        xKm = p.x; yKm = p.y;
        pollen = a.phase === 2;
      }
      const pt = this.toPx(xKm, yKm);
      const isF = a._focused;
      if (a.phase !== 1) {
        // Short motion trail along the flight curve — streams, not sprinkles.
        const prevT = Math.max(0, Math.min(1, a.t + (a.phase === 2 ? 0.035 : -0.035)));
        const q = this.bezier(a, prevT);
        const pp = this.toPx(q.x, q.y);
        ctx.beginPath();
        ctx.moveTo(pp.x, pp.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.strokeStyle = isF ? 'rgba(255,215,106,0.55)' : 'rgba(255,236,190,0.20)';
        ctx.lineWidth = isF ? 1.4 : 1;
        ctx.stroke();
      }
      if (pollen) {
        const pcol = this.patches[a.patch].pollen;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isF ? 2.6 : 2.0, 0, Math.PI * 2);
        ctx.fillStyle = pcol;
        ctx.globalAlpha = isF ? 1 : 0.9;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pt.x - 1.3, pt.y - 1.2, 1.0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,240,200,0.95)';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isF ? 1.9 : 1.3, 0, Math.PI * 2);
        ctx.fillStyle = isF ? '#ffd76a' : 'rgba(255,236,190,0.75)';
        ctx.globalAlpha = isF ? 1 : 0.8;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    void focused;
  }

  frame(dt, now) {
    // Regenerate the static layer when the week's bloom pattern changes.
    const key = String(this.opts.getWeek());
    if (key !== this.bloomKey) { this.bloomKey = key; this.drawStatic(); }
    this.update(dt, now);
    this.draw(now);
  }
}

function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
