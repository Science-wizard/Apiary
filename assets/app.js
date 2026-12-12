// Apiary — main simulation, cross-section hive renderer, and UI.
// A full season is 40 weeks ≈ 20 minutes at 1× (one week ≈ 20 s + decision).

import { INITIAL_HIVES, PATCHES, PHASES, TERMS, WEATHERS, TOTAL_WEEKS, phaseForWeek, bloomAt } from './data.js';
import { ForageMap } from './bees.js';
import { HiveHum } from './audio.js';

const WEEK_SECONDS = 20;
const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fmt = (n) => Math.round(n).toLocaleString('en-GB');
const kg = (n) => n.toFixed(1) + ' kg';

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── State ──────────────────────────────────────────────────────────
const S = {
  hives: JSON.parse(JSON.stringify(INITIAL_HIVES)),
  selected: 0,
  week: 1,
  weekProgress: 0,
  speed: 1,
  playing: false,
  decisionOpen: false,
  ended: false,
  weather: WEATHERS[1],
  learned: new Map(),          // termIndex -> true
  hoverPatch: null,
  heroKey: '',
  guideResume: false,
};
S.hives.forEach((h) => { h._collapsed = false; h._warn = {}; });

// Deep links: ?week=35&hive=3 jumps straight into the winter cluster.
{
  const qs = new URLSearchParams(location.search);
  const w = parseInt(qs.get('week'), 10);
  const hv = parseInt(qs.get('hive'), 10);
  if (w >= 1 && w <= TOTAL_WEEKS) S.week = w;
  if (hv >= 0 && hv <= 11) S.selected = hv;
}

const hum = new HiveHum();

// ── Derived colony maths ───────────────────────────────────────────
function hiveHealth(h) {
  const phase = phaseForWeek(S.week).name;
  let health = 100;
  health -= h.varroa * 7;                                   // mites + viruses
  const need = phase === 'Winter' ? 12 : phase === 'Autumn' ? 9 : phase === 'Spring' ? 5 : 7;
  if (h.storesKg < need) health -= (need - h.storesKg) * 2.4;
  health -= h.stress * 0.32;
  health -= Math.max(0, h.swarmRisk - 55) * 0.35;
  if (h.queenAge > 2.4) health -= (h.queenAge - 2.4) * 9;
  if (h.pop < 18000) health -= (18000 - h.pop) / 900;
  if (h._collapsed) health = Math.min(health, 14);
  return Math.round(clamp(health, 2, 100));
}
function healthClass(v) { return v >= 70 ? 'good' : v >= 45 ? 'mid' : 'bad'; }

function seasonalActivity() {
  const wk = S.week;
  let base;
  if (wk <= 10) base = 0.55 + (wk / 10) * 0.45;
  else if (wk <= 22) base = 1.0;
  else if (wk <= 32) base = wk <= 27 ? 0.65 : 0.42;
  else base = wk <= 38 ? 0.05 : 0.28;                      // cluster stillness → first flights
  let a = base * S.weather.forage;
  if (wk >= 33 && wk <= 38 && S.weather.temp >= 4) a = Math.max(a, 0.3); // cleansing flight day
  return clamp(a, 0.02, 1.2);
}
function bloomAvg() {
  return PATCHES.reduce((s, p) => s + bloomAt(p, S.week), 0) / PATCHES.length;
}
function ambientTemp(now) {
  const ph = phaseForWeek(S.week);
  const within = (S.week - ph.weeks[0]) / (ph.weeks[1] - ph.weeks[0]);
  const base = ph.temp[0] + (ph.temp[1] - ph.temp[0]) * within;
  return Math.round(base + S.weather.temp + Math.sin(now / 9000) * 1.3);
}

// ── Event log ──────────────────────────────────────────────────────
function addLog(html, cls = '') {
  const log = $('eventLog');
  const li = document.createElement('li');
  if (cls) li.className = cls;
  li.innerHTML = `<span class="when">W${S.week}</span>${html}`;   // own strings only
  log.prepend(li);
  while (log.children.length > 70) log.lastChild.remove();
}

// ── Hero cross-section SVG ─────────────────────────────────────────
const BOX = { x: 252, w: 416, broodY: 362, broodH: 186, superH: 88 };

function frameSVG(x, y, w, h, kind, hive, layer) {
  const rnd = mulberry(hive.id * 1000 + layer * 131 + (kind === 'brood' ? 7 : 29));
  let honeyFrac, pollenOp, broodOp;
  if (kind === 'brood') {
    honeyFrac = 0.16 + rnd() * 0.22;
    pollenOp = 0.9;
    broodOp = clamp(hive.brood / 9, 0, 1);
  } else {
    const fill = clamp(hive.honeyKg / 20 - layer * 0.16, 0.05, 1);
    honeyFrac = fill * (0.55 + rnd() * 0.45);
    pollenOp = 0.25;
    broodOp = 0;
  }
  const honeyH = h * honeyFrac;
  let pollen = '';
  if (kind === 'brood') {
    const cols = ['#ff9f1c', '#ffd23f', '#ef8354', '#fff3b0', '#a7c957'];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? -1 : 1;
      const a = -0.9 + rnd() * 1.8;
      const px = x + w / 2 + side * Math.cos(a) * w * 0.40;
      const py = y + h * 0.52 + Math.sin(a) * h * 0.34;
      pollen += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(2.2 + rnd() * 1.8).toFixed(1)}" fill="${cols[Math.floor(rnd() * cols.length)]}" opacity="${(0.55 + rnd() * 0.45).toFixed(2)}"/>`;
    }
  }
  const broodCx = x + w / 2, broodCy = y + h * 0.58;
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#waxGrad)"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#hexPat)" opacity="${kind === 'brood' ? 0.32 : 0.5}"/>
    <rect class="honey-band" x="${x}" y="${y}" width="${w}" height="${honeyH.toFixed(1)}" fill="url(#honeyGrad)" opacity="0.92"/>
    <polygon points="${x},${y + honeyH} ${x + w},${y + honeyH - 4} ${x + w},${y} ${x},${y}" fill="#ffffff" opacity="0.10" class="honey-shine"/>
    ${pollen}
    ${broodOp > 0.03 ? `<ellipse cx="${broodCx}" cy="${broodCy}" rx="${w * 0.37}" ry="${h * 0.30}" fill="url(#broodPat)" opacity="${broodOp.toFixed(2)}"/>
    <ellipse cx="${broodCx}" cy="${broodCy}" rx="${w * 0.37}" ry="${h * 0.30}" fill="none" stroke="#e8c07a" stroke-opacity="${(broodOp * 0.5).toFixed(2)}" stroke-width="1.4"/>` : ''}
    <rect x="${x}" y="${y}" width="${w}" height="9" fill="url(#woodGrad)"/>
    <rect x="${x}" y="${y + h - 6}" width="${w}" height="6" fill="#5a3a12"/>
    <rect x="${x}" y="${y}" width="5" height="${h}" fill="#7a4c1a" opacity="0.8"/>
    <rect x="${x + w - 5}" y="${y}" width="5" height="${h}" fill="#7a4c1a" opacity="0.8"/>
  </g>`;
}

function boxSVG(y, h, kind, layer, hive) {
  const { x, w } = BOX;
  const fx = x + 18, fw = (w - 36 - 7 * 6) / 8, gap = 6;
  let frames = '';
  for (let i = 0; i < 8; i++) {
    frames += frameSVG(fx + i * (fw + gap), y + 24, fw, h - 40, kind, hive, layer);
  }
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#2a1a07"/>
    ${frames}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="url(#woodGrad)" stroke-width="9"/>
    <rect x="${x + w / 2 - 52}" y="${y + 7}" width="104" height="10" rx="5" fill="#180d02" stroke="#8a5a22" stroke-width="1.4"/>
  </g>`;
}

function queenSVG() {
  return `<g id="queenBee">
    <defs><clipPath id="abdClip"><ellipse cx="-24" cy="2" rx="31" ry="13.5" transform="rotate(-8 -24 2)"/></clipPath></defs>
    <ellipse class="queen-wing" cx="-4" cy="-15" rx="27" ry="8.5" fill="#fff8e6" opacity="0.55" transform="rotate(-18 -4 -15)"/>
    <ellipse class="queen-wing" style="animation-delay:.07s" cx="6" cy="-17" rx="20" ry="6.5" fill="#fff8e6" opacity="0.4" transform="rotate(-8 6 -17)"/>
    <ellipse cx="-24" cy="2" rx="31" ry="13.5" fill="url(#abdGrad)" transform="rotate(-8 -24 2)"/>
    <g clip-path="url(#abdClip)" stroke="#4a2405" stroke-width="5" opacity="0.78">
      <path d="M-36 -12 V16"/><path d="M-25 -13 V17"/><path d="M-14 -12 V16"/><path d="M-4 -10 V14"/>
    </g>
    <polygon points="-56,2 -47,-2 -47,7" fill="#4a2405"/>
    <circle cx="10" cy="0" r="12.5" fill="#9a6a2a"/>
    <circle cx="6" cy="-4" r="2" fill="#d9a85e"/><circle cx="13" cy="-6" r="1.6" fill="#d9a85e"/><circle cx="15" cy="3" r="1.8" fill="#d9a85e"/><circle cx="7" cy="5" r="1.5" fill="#d9a85e"/>
    <circle cx="25" cy="1" r="8.5" fill="#33200b"/>
    <circle cx="28" cy="-2" r="2.2" fill="#ffe9b8" opacity="0.85"/>
    <path d="M30 -5 Q38 -12 43 -11 M31 -3 Q40 -6 45 -3" stroke="#33200b" stroke-width="1.8" fill="none"/>
    <path d="M4 10 L-2 20 M11 11 L10 22 M17 9 L21 19" stroke="#33200b" stroke-width="2.2" stroke-linecap="round"/>
  </g>`;
}

function workerSVG(i) {
  return `<g class="worker-bee">
    <ellipse class="queen-wing" cx="-1" cy="-6" rx="8" ry="3" fill="#fff8e6" opacity="0.5" transform="rotate(-16 -1 -6)"/>
    <ellipse cx="0" cy="0" rx="10.5" ry="5.6" fill="#c98a2d"/>
    <path d="M-3 -5 V5 M2 -5.4 V5.4" stroke="#4a2405" stroke-width="2.6"/>
    <circle cx="10.5" cy="0" r="4" fill="#33200b"/>
  </g>`;
}

const workerState = [];
const entranceState = [];
let cachedWorkers = [], cachedEntrance = [], queenEl = null, heroBounds = null, clusterCenter = null;

function initCritters(hive) {
  workerState.length = 0;
  const rnd = mulberry(hive.id * 31337 + 5);
  const top = BOX.broodY - hive.supers * BOX.superH;
  heroBounds = { x0: BOX.x + 26, x1: BOX.x + BOX.w - 26, y0: top + 30, y1: BOX.broodY + BOX.broodH - 22 };
  clusterCenter = { x: BOX.x + BOX.w / 2, y: BOX.broodY + BOX.broodH * 0.52 };
  for (let i = 0; i < 28; i++) {
    workerState.push({
      x: heroBounds.x0 + rnd() * (heroBounds.x1 - heroBounds.x0),
      y: heroBounds.y0 + rnd() * (heroBounds.y1 - heroBounds.y0),
      tx: 0, ty: 0, sp: 16 + rnd() * 26, seed: rnd() * 100,
    });
    const w = workerState[i];
    w.tx = w.x; w.ty = w.y;
  }
  entranceState.length = 0;
  for (let i = 0; i < 16; i++) {
    entranceState.push({ t: rnd(), dir: i % 2 ? 1 : -1, sp: 0.14 + rnd() * 0.16, pollen: PATCHES[Math.floor(rnd() * PATCHES.length)].pollen });
  }
}

function renderHero() {
  const h = S.hives[S.selected];
  const phase = phaseForWeek(S.week).name;
  const topSuperY = BOX.broodY - h.supers * BOX.superH;
  const rnd = mulberry(h.id * 777 + 11);

  // Cluster of winter bees (dotted ball over the brood nest).
  let clusterDots = '';
  for (let i = 0; i < 120; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
    const cx = BOX.x + BOX.w / 2 + Math.cos(a) * d * 152;
    const cy = BOX.broodY + BOX.broodH * 0.52 + Math.sin(a) * d * 66;
    clusterDots += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${5 + rnd() * 3.5}" ry="${3.4 + rnd() * 2}" fill="${rnd() > 0.5 ? '#7a4c1a' : '#5a380f'}" stroke="#2e1c07" stroke-width="0.7" transform="rotate(${(rnd() * 180) | 0} ${cx.toFixed(1)} ${cy.toFixed(1)})"/>`;
  }

  // Varroa mites on the brood when the count is worth showing.
  let mites = '';
  const miteCount = h.varroa >= 2 ? Math.round(clamp(h.varroa * 2.2, 2, 18)) : 0;
  for (let i = 0; i < miteCount; i++) {
    const mx = BOX.x + 40 + rnd() * (BOX.w - 80);
    const my = BOX.broodY + 50 + rnd() * (BOX.broodH - 95);
    mites += `<g class="mite" style="animation-delay:${(rnd() * 1.2).toFixed(2)}s" transform="translate(${mx.toFixed(1)} ${my.toFixed(1)})">
      <ellipse rx="6.5" ry="5" fill="#a63d1e"/><ellipse cx="-1" cy="-1" rx="2.4" ry="1.8" fill="#c8552e"/>
      <path d="M-5 2 L-9 6 M0 5 L0 9 M5 2 L9 6" stroke="#5e1f0c" stroke-width="1.3"/></g>`;
  }

  let boxes = '';
  for (let layer = h.supers - 1; layer >= 0; layer--) {
    boxes += boxSVG(BOX.broodY - (layer + 1) * BOX.superH, BOX.superH, 'super', layer, h);
  }
  boxes += boxSVG(BOX.broodY, BOX.broodH, 'brood', 0, h);

  const label = (x, y, anchor, main, sub, tx, ty) =>
    `<line x1="${tx}" y1="${ty}" x2="${x}" y2="${y}" stroke="rgba(245,184,65,0.45)" stroke-width="1" stroke-dasharray="3 3"/>
     <circle cx="${x}" cy="${y}" r="3" fill="#f5b841"/>
     <text class="svg-label" x="${tx}" y="${ty - 3}" text-anchor="${anchor}">${main}</text>
     <text class="svg-label-sub" x="${tx}" y="${ty + 13}" text-anchor="${anchor}">${sub}</text>`;

  const svg = `<svg viewBox="0 ${Math.max(topSuperY - 120, -40)} 920 ${640 - Math.max(topSuperY - 120, -40)}" role="img" aria-label="Cross-section of hive ${h.name}">
  <defs>
    <linearGradient id="woodGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9742f"/><stop offset="1" stop-color="#6e4514"/></linearGradient>
    <linearGradient id="waxGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3a10"/><stop offset="1" stop-color="#3a2408"/></linearGradient>
    <linearGradient id="honeyGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd76a"/><stop offset="1" stop-color="#e88b1a"/></linearGradient>
    <linearGradient id="abdGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0a63e"/><stop offset="1" stop-color="#a86e1c"/></linearGradient>
    <linearGradient id="metalGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a8a70"/><stop offset="1" stop-color="#5e5040"/></linearGradient>
    <radialGradient id="clusterGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffca6a" stop-opacity="0.5"/><stop offset="1" stop-color="#ffca6a" stop-opacity="0"/></radialGradient>
    <pattern id="hexPat" width="11" height="12.7" patternUnits="userSpaceOnUse">
      <path d="M5.5 1 L10 3.6 V8.8 L5.5 11.4 L1 8.8 V3.6 Z" fill="none" stroke="#8a5a1d" stroke-width="0.7" opacity="0.55"/>
    </pattern>
    <pattern id="broodPat" width="10" height="10" patternUnits="userSpaceOnUse">
      <rect width="10" height="10" fill="#8a5a22"/>
      <circle cx="5" cy="5" r="3.6" fill="#d9a85e"/><circle cx="5" cy="5" r="1.5" fill="#b3803a"/>
    </pattern>
  </defs>

  <circle cx="170" cy="120" r="46" fill="#f5b841" opacity="0.05"/>
  <circle cx="780" cy="200" r="70" fill="#f5b841" opacity="0.04"/>
  <circle cx="720" cy="90" r="26" fill="#ffd76a" opacity="0.06"/>

  <!-- ground & meadow -->
  <ellipse cx="460" cy="608" rx="400" ry="18" fill="#000" opacity="0.35"/>
  <rect x="0" y="588" width="920" height="52" fill="#241805"/>
  <path d="M0 592 Q220 578 460 590 T920 586 V640 H0 Z" fill="#2e2008"/>
  <g stroke="#5a7a2e" stroke-width="2.4" fill="none" stroke-linecap="round">
    <path d="M60 600 q4 -22 -6 -34 M74 602 q-2 -18 8 -28 M120 604 q6 -16 0 -26 M820 602 q-4 -20 6 -30 M846 604 q2 -16 -6 -24 M790 604 q6 -14 2 -24"/>
  </g>
  <g>
    <path d="M92 598 V540" stroke="#5a7a2e" stroke-width="3"/>
    <ellipse cx="92" cy="528" rx="9" ry="20" fill="#a06cd5"/><ellipse cx="84" cy="542" rx="6" ry="13" fill="#8a56c4"/><ellipse cx="100" cy="542" rx="6" ry="13" fill="#8a56c4"/>
    <circle cx="70" cy="580" r="8" fill="#ef7aa0"/><path d="M70 588 V602" stroke="#5a7a2e" stroke-width="2.4"/>
    <path d="M800 600 V512" stroke="#5a7a2e" stroke-width="3.4"/>
    <g fill="#ffd23f">${Array.from({length:12}, (_,i)=>{ const a=i/12*Math.PI*2; return `<ellipse cx="${(800+Math.cos(a)*22).toFixed(1)}" cy="${(498+Math.sin(a)*22).toFixed(1)}" rx="8" ry="4.4" transform="rotate(${a*180/Math.PI} ${800+Math.cos(a)*22} ${498+Math.sin(a)*22})"/>`;}).join('')}</g>
    <circle cx="800" cy="498" r="13" fill="#6e4514"/>
  </g>

  <!-- stand -->
  <polygon points="${BOX.x + 18},552 ${BOX.x + 52},552 ${BOX.x + 44},606 ${BOX.x + 14},606" fill="#4a3010"/>
  <polygon points="${BOX.x + BOX.w - 52},552 ${BOX.x + BOX.w - 18},552 ${BOX.x + BOX.w - 14},606 ${BOX.x + BOX.w - 44},606" fill="#4a3010"/>
  <rect x="${BOX.x - 22}" y="542" width="${BOX.w + 44}" height="13" rx="3" fill="url(#woodGrad)"/>

  ${boxes}

  <!-- telescoping cover -->
  <rect x="${BOX.x - 15}" y="${topSuperY - 32}" width="${BOX.w + 30}" height="34" rx="7" fill="url(#metalGrad)" stroke="#3d3428" stroke-width="1.5"/>
  <rect x="${BOX.x - 15}" y="${topSuperY - 32}" width="${BOX.w + 30}" height="9" rx="4" fill="#b3a284" opacity="0.7"/>

  <!-- entrance slot + landing board -->
  <rect x="${BOX.x + BOX.w / 2 - 90}" y="534" width="180" height="11" rx="3" fill="#0d0702"/>
  <rect x="${BOX.x - 30}" y="555" width="${BOX.w + 60}" height="10" rx="3" fill="#6e4514" opacity="0.9"/>

  ${phase === 'Winter' ? `<g class="cluster-glow"><ellipse cx="${BOX.x + BOX.w / 2}" cy="${BOX.broodY + BOX.broodH * 0.52}" rx="185" ry="92" fill="url(#clusterGlow)"/>${clusterDots}</g>` : ''}
  ${mites}
  <g id="workerLayer">${workerState.map((_, i) => workerSVG(i)).join('')}</g>
  ${queenSVG()}
  <g id="entranceLayer">${entranceState.map(() => `<g class="ent-bee"><circle r="4.2" fill="#e8a83a"/><circle r="1.8" cx="1" cy="-1" fill="#33200b"/><circle class="ent-pollen" cx="6" cy="3.4" r="3.4" fill="#ff9f1c"/></g>`).join('')}</g>

  ${label(BOX.x + 60, topSuperY + 44, 'end', 'Honey super', 'ripening under the lid', 228, topSuperY + 40)}
  ${label(BOX.x + 110, BOX.broodY + 120, 'end', phase === 'Winter' ? 'Winter cluster' : 'Brood nest', phase === 'Winter' ? 'a living ball of warmth' : 'capped at 35°C', 228, BOX.broodY + 118)}
  ${label(BOX.x + 60, BOX.broodY + 168, 'end', 'Stores', 'the winter pantry', 228, BOX.broodY + 170)}
  ${label(BOX.x + BOX.w - 90, BOX.broodY + 74, 'start', 'The queen', '2,000 eggs a day', BOX.x + BOX.w + 24, BOX.broodY + 70)}
  ${label(BOX.x + BOX.w - 60, BOX.broodY + 6, 'start', 'Entrance', 'foragers, laden', BOX.x + BOX.w + 24, BOX.broodY + 178)}
  ${label(BOX.x + 40, topSuperY - 16, 'end', 'Telescoping cover', 'rain runs off, heat stays', 228, topSuperY - 18)}
</svg>`;

  $('heroStage').innerHTML = svg;
  queenEl = $('queenBee');
  cachedWorkers = [...document.querySelectorAll('.worker-bee')];
  cachedEntrance = [...document.querySelectorAll('.ent-bee')];
  // Colour each entrance bee's pollen load from its assigned flower.
  cachedEntrance.forEach((el, i) => {
    const p = el.querySelector('.ent-pollen');
    if (p) p.setAttribute('fill', entranceState[i].pollen);
  });
}

function heroKeyFor(h) {
  const phase = phaseForWeek(S.week).name;
  const band = h.varroa >= 5 ? 2 : h.varroa >= 2 ? 1 : 0;
  return `${S.selected}|${h.supers}|${phase}|${band}|${Math.round(h.brood)}|${Math.round(h.honeyKg / 3)}`;
}

// ── Roster / mini hives ────────────────────────────────────────────
function miniHiveSVG(h) {
  const honeyH = clamp(h.honeyKg / 22, 0.06, 1) * 8;
  let supers = '';
  for (let i = 0; i < h.supers; i++) {
    const y = 24 - i * 9;
    supers += `<rect x="10" y="${y}" width="32" height="8" rx="1.5" fill="#96682a" stroke="#3a2408" stroke-width="0.8"/>`;
  }
  return `<svg class="hive-thumb" viewBox="0 0 52 48" aria-hidden="true">
    ${supers}
    <rect x="8" y="25" width="36" height="15" rx="2" fill="#7a4c1a" stroke="#3a2408" stroke-width="1"/>
    <path d="M16 26 V39 M24 26 V39 M32 26 V39" stroke="#3a2408" stroke-width="1.2"/>
    <ellipse cx="26" cy="32" rx="9" ry="4.5" fill="#d9a85e" opacity="${clamp(h.brood / 9 + 0.15, 0, 1).toFixed(2)}"/>
    <rect x="10" y="17" width="32" height="${honeyH.toFixed(1)}" fill="#f5b841" opacity="0.85"/>
    <circle cx="26" cy="41.5" r="2" fill="${h.accent}"/>
    <path d="M12 44 H40 M14 44 L16 47 M38 44 L36 47" stroke="#5a3a12" stroke-width="1.6"/>
  </svg>`;
}

function renderRoster() {
  const list = $('hiveList');
  const st = list.scrollTop;
  list.innerHTML = S.hives.map((h, i) => {
    const health = hiveHealth(h);
    const hc = healthClass(health);
    return `<button class="hive-row ${i === S.selected ? 'selected' : ''}" data-hive="${i}" title="Step inside ${h.name}">
      ${miniHiveSVG(h)}
      <span class="hive-row-main">
        <span class="hive-row-name"><span style="width:9px;height:9px;border-radius:3px;background:${h.accent};display:inline-block"></span>${h.name}<span class="tag-no">No.${i + 1}</span></span>
        <span class="mini-bars">
          <span class="mini-bar">⌂<span class="track"><span class="fill pop" style="width:${clamp(h.pop / 650, 0, 100).toFixed(0)}%"></span></span>${(h.pop / 1000).toFixed(0)}k</span>
          <span class="mini-bar">🍯<span class="track"><span class="fill honey" style="width:${clamp(h.honeyKg / 25 * 100, 0, 100).toFixed(0)}%"></span></span>${h.honeyKg.toFixed(0)}kg</span>
          <span class="mini-bar">●<span class="track"><span class="fill varroa ${h.varroa > 5 ? 'bad' : ''}" style="width:${clamp(h.varroa / 8 * 100, 0, 100).toFixed(0)}%"></span></span>${h.varroa.toFixed(1)}%</span>
        </span>
      </span>
      <span class="hive-row-health ${hc}">${health}<small>health</small></span>
    </button>`;
  }).join('');
  list.scrollTop = st;
  const avg = Math.round(S.hives.reduce((s, h) => s + hiveHealth(h), 0) / 12);
  $('apiaryHealthNote').textContent = `apiary health ${avg}`;
}

// ── Header / stats / panels ────────────────────────────────────────
function buildSeasonTrack() {
  $('seasonTrack').innerHTML = Array.from({ length: TOTAL_WEEKS }, () => '<i></i>').join('');
  $('seasonPhases').innerHTML = PHASES.map((p, i) =>
    `<div class="phase-row" data-phase="${i}">
       <span class="p-name">${p.name}</span>
       <span><span class="p-note">${p.note}</span><span class="p-bar" style="display:block;margin-top:4px"><div style="width:0%;background:${['#9fd356', '#ffd76a', '#e88b1a', '#7fb2d9'][i]}"></div></span></span>
       <span class="head-note">W${p.weeks[0]}–${p.weeks[1]}</span>
     </div>`).join('');
}

function renderHeader(now) {
  const ph = phaseForWeek(S.week);
  $('weekLabel').innerHTML = `Week ${S.week} <span class="week-of">/ ${TOTAL_WEEKS}</span>`;
  $('phasePill').textContent = ph.name;
  $('tempRead').textContent = ambientTemp(now) + '°C · ' + ph.note.split('·')[0].trim();
  $('weekProgressFill').style.width = (S.weekProgress * 100).toFixed(1) + '%';
  const cells = $('seasonTrack').children;
  for (let i = 0; i < cells.length; i++) {
    cells[i].className = i + 1 < S.week ? 'done' : i + 1 === S.week ? 'now' : '';
  }
  document.querySelectorAll('.phase-row').forEach((row, i) => {
    const p = PHASES[i];
    const cur = S.week >= p.weeks[0] && S.week <= p.weeks[1];
    row.classList.toggle('current', cur);
    let frac = 0;
    if (S.week > p.weeks[1]) frac = 1;
    else if (cur) frac = (S.week - p.weeks[0] + S.weekProgress) / (p.weeks[1] - p.weeks[0] + 1);
    row.querySelector('.p-bar div').style.width = (clamp(frac, 0, 1) * 100).toFixed(0) + '%';
  });
  $('weatherChip').textContent = `${S.weather.icon} ${S.weather.name} · forage ${Math.round(S.weather.forage * 100)}%`;
}

function renderHeroHead() {
  const h = S.hives[S.selected];
  const health = hiveHealth(h);
  $('heroEyebrow').textContent = `Hive No. ${h.id + 1} of 12 · ${h.temperament} temper`;
  $('heroName').textContent = h.name;
  let q;
  if (h._collapsed) q = 'Queenless & dwindling — needs a queen and bees, fast';
  else if (h.queenAge < 0.6) q = `Queenright · young queen, age ${h.queenAge.toFixed(1)} yr · laying ${h.laying > 1.05 ? 'hard' : 'steadily'}`;
  else if (h.laying > 1.05) q = `Queenright · age ${h.queenAge.toFixed(1)} yr · laying hard`;
  else if (h.laying > 0.8) q = `Queenright · age ${h.queenAge.toFixed(1)} yr · laying steadily`;
  else q = `Queenright but fading · age ${h.queenAge.toFixed(1)} yr · watch her pattern`;
  $('heroQueen').textContent = q;

  const C = 2 * Math.PI * 34;
  const arc = $('dialArc');
  arc.style.strokeDasharray = C.toFixed(1);
  arc.style.strokeDashoffset = (C * (1 - health / 100)).toFixed(1);
  $('healthNum').textContent = health;
  $('healthDial').className = 'health-dial ' + healthClass(health);
  humHzUpdate();
}

function renderStats() {
  const h = S.hives[S.selected];
  const phase = phaseForWeek(S.week).name;
  const storesDanger = phase === 'Winter' && h.storesKg < 12;
  const storesWarn = phase === 'Autumn' && h.storesKg < 10;
  const shoe = (label, val, unit, frac, cls = '', barColor) => `
    <div class="stat ${cls}">
      <div class="s-label">${label}</div>
      <div class="s-val">${val}<small> ${unit}</small></div>
      <div class="s-bar"><div style="width:${clamp(frac * 100, 0, 100).toFixed(0)}%;background:${barColor}"></div></div>
    </div>`;
  $('statStrip').innerHTML =
    shoe('Bees', fmt(h.pop), '', h.pop / 70000, '', '#ffe1a0') +
    shoe('Honey in supers', h.honeyKg.toFixed(1), 'kg', h.honeyKg / 25, '', 'linear-gradient(90deg,#e88b1a,#ffd76a)') +
    shoe('Stores', h.storesKg.toFixed(1), 'kg', h.storesKg / 24, storesDanger ? 'danger' : storesWarn ? 'warn' : '', '#9fd356') +
    shoe('Brood', h.brood.toFixed(1), '/ 10 frames', h.brood / 10, '', '#d9a85e') +
    shoe('Varroa', h.varroa.toFixed(1), '% mites', h.varroa / 10, h.varroa > 6 ? 'danger' : h.varroa > 3 ? 'warn' : '', h.varroa > 6 ? '#ff6b57' : '#b5651d');

  const acted = h._acted || {};
  $('actSuper').disabled = h.supers >= 4;
  $('actSuper').textContent = h.supers >= 4 ? '✓ 4 supers — plenty' : `＋ Add a super (${h.supers} on)`;
  const treated = acted.treat === S.week;
  $('actTreat').disabled = h.varroa < 0.4 || treated;
  $('actTreat').textContent = h.varroa < 0.4 ? '✚ Mites negligible' : treated ? '✚ Treated this week' : `✚ Treat varroa (${h.varroa.toFixed(1)}%)`;
  const harvestedWk = acted.harvest === S.week;
  $('actHarvest').disabled = h.honeyKg < 1 || harvestedWk;
  $('actHarvest').innerHTML = harvestedWk ? '🍯 Harvested this week' : `🍯 Harvest honey <span style="opacity:.65">(${kg(h.honeyKg)})</span>`;
  const fedWk = acted.feed === S.week;
  $('actFeed').disabled = fedWk;
  $('actFeed').textContent = fedWk ? '◍ Fed this week' : '◍ Feed fondant';
}

function renderLegend() {
  const sorted = [...PATCHES].sort((a, b) => bloomAt(b, S.week) - bloomAt(a, S.week));
  $('mapLegend').innerHTML = sorted.map((p) => {
    const b = bloomAt(p, S.week);
    const hot = S.hoverPatch && S.hoverPatch.id === p.id;
    return `<div class="legend-item ${hot ? 'hot' : ''}">
      <span class="swatch" style="background:${p.color}"></span>
      <span class="l-name">${p.name}</span>
      <span class="l-bar"><div style="width:${(b * 100).toFixed(0)}%;background:${p.color}"></div></span>
      <span class="l-bloom">${p.km.toFixed(1)}km · ${Math.round(b * 100)}%</span>
    </div>`;
  }).join('');
  $('mapCount').textContent = `≈ ${fmt(map.counts.airborne * 18)} airborne est.`;
  $('cntOut').textContent = fmt(map.counts.outbound ?? map.counts.airborne);
  $('cntForage').textContent = fmt(map.counts.foraging);
  $('cntBack').textContent = fmt(map.counts.returning);
}

let guideShownCount = -1;
function renderGuide() {
  if (guideShownCount === S.learned.size) return;
  guideShownCount = S.learned.size;
  $('guideCount').textContent = `${S.learned.size} / ${TOTAL_WEEKS} terms`;
  $('guideBarFill').style.width = (S.learned.size / TOTAL_WEEKS * 100) + '%';
  const box = $('guideChips');
  if (!S.learned.size) return;
  box.innerHTML = [...S.learned.keys()].sort((a, b) => a - b)
    .map((i) => `<button class="guide-chip" data-term="${i}" title="Week ${i + 1} — revisit">✦ ${TERMS[i].term}</button>`).join('');
}

// ── Toast ──────────────────────────────────────────────────────────
let toastTimer = null;
function toast(html) {
  const t = $('toast');
  t.innerHTML = html;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 4200);
}

// ── Effects engine ─────────────────────────────────────────────────
function applyEffects(h, apply) {
  for (const [k, v] of Object.entries(apply || {})) {
    if (k === 'varroaFactor') h.varroa = clamp(h.varroa * v, 0, 30);
    else if (k === 'harvest') {
      const take = Math.min(h.honeyKg, h.honeyKg * clamp(v, 0, 1));
      h.honeyKg -= take; h.harvestedKg += take;
    } else if (k === 'newQueen') {
      h.queenAge = 0.2; h.laying = 1.12; h._collapsed = false;
      if (h.pop < 9000) h.pop = 9000;
    } else if (k in h && typeof h[k] === 'number') {
      h[k] += v;
    }
  }
  h.pop = clamp(h.pop, 2000, 76000);
  h.honeyKg = clamp(h.honeyKg, 0, 45);
  h.storesKg = clamp(h.storesKg, 0, 32);
  h.brood = clamp(h.brood, 0, 9.5);
  h.varroa = clamp(h.varroa, 0, 30);
  h.supers = clamp(Math.round(h.supers), 1, 4);
  h.stress = clamp(h.stress, 0, 100);
  h.swarmRisk = clamp(h.swarmRisk, 0, 100);
  h.laying = clamp(h.laying, 0.5, 1.4);
}

// ── Simulation tick ────────────────────────────────────────────────
function rollWeather(week) {
  const ph = phaseForWeek(week).name;
  const pool = ph === 'Winter'
    ? [WEATHERS[1], WEATHERS[2], WEATHERS[2], WEATHERS[3], WEATHERS[4]]
    : ph === 'Summer'
      ? [WEATHERS[0], WEATHERS[0], WEATHERS[1], WEATHERS[5], WEATHERS[2]]
      : [WEATHERS[0], WEATHERS[1], WEATHERS[1], WEATHERS[2], WEATHERS[3]];
  return pool[Math.floor(Math.random() * pool.length)];
}

function simTick(dtReal) {
  const f = (dtReal * S.speed) / WEEK_SECONDS;      // fraction of a week
  const wk = S.week;
  const phase = phaseForWeek(wk).name;
  const act = seasonalActivity();
  const ba = bloomAvg();
  const pollen = clamp(0.3 + act * ba * 1.8, 0, 1.3);
  const phaseNectar = phase === 'Spring' ? 0.55 : phase === 'Summer' ? 1 : phase === 'Autumn' ? 0.35 : 0;
  const nectarPerWeek = act * (0.4 + ba * 1.7) * phaseNectar * 2.4;

  let broodTarget;
  if (phase === 'Spring') broodTarget = 2 + (wk / 10) * 6;
  else if (phase === 'Summer') broodTarget = Math.max(5.5, 8.5 - (wk - 11) * 0.15);
  else if (phase === 'Autumn') broodTarget = Math.max(0, 4 - (wk - 23) * 0.55);
  else broodTarget = wk >= 39 ? 0.8 : 0;

  for (const h of S.hives) {
    // Food in / food burned.
    const income = nectarPerWeek * (h.pop / 42000) * (h._collapsed ? 0.3 : 1);
    h.honeyKg += income * 0.72 * f;
    h.storesKg += income * 0.28 * f;
    const burn = (h.pop / 45000) * (phase === 'Winter' ? 0.95 : 2.0) * f;
    let need = burn;
    const fromStores = Math.min(h.storesKg, need); h.storesKg -= fromStores; need -= fromStores;
    if (need > 0) h.honeyKg = Math.max(0, h.honeyKg - need);

    // Brood follows the season; mites sabotage it.
    const miteDrag = 1 - clamp(h.varroa, 0, 20) / 45;
    const bDiff = (broodTarget * (0.55 + 0.45 * h.laying) * clamp(pollen, 0.3, 1.15) * miteDrag) - h.brood;
    h.brood += clamp(bDiff * 0.55 * f * 4, -2.2 * f, 2.2 * f);

    // Population: births (from brood) minus deaths (age, mites, hunger).
    let births = 0;
    if (!h._collapsed && phase !== 'Winter') {
      births = (h.brood / 9) * (phase === 'Autumn' ? 1400 : 3900) * h.laying * clamp(pollen, 0.35, 1.1) * miteDrag * f;
    }
    let mortality = phase === 'Summer' ? 0.065 : phase === 'Spring' ? 0.04 : phase === 'Autumn' ? 0.05 : 0.012;
    mortality += Math.max(0, h.varroa - 3) * 0.008;
    if (h.storesKg + h.honeyKg < 1.5) mortality += 0.05;
    h.pop += births - h.pop * mortality * f;
    h.pop = clamp(h.pop, 2200, 74000);
    if (h.pop < 4500 && !h._collapsed) {
      h._collapsed = true;
      addLog(`<b>${h.name}</b> has dwindled to a whisper — likely queenless or mite-collapsed. It needs a decision, soon.`, 'warn');
      if (h.id === S.selected) toast(`⚠ <b>${h.name}</b> is collapsing — varroa ${h.varroa.toFixed(1)}%`);
    }

    // Varroa: exponential in brood season, dormant when broodless.
    if (h.brood > 0.4) {
      const g = phase === 'Autumn' ? 0.05 : phase === 'Winter' ? 0.005 : 0.085;
      h.varroa *= (1 + g * f);
    } else {
      h.varroa *= (1 - 0.03 * f);
    }
    h.varroa = clamp(h.varroa, 0, 28);

    // Swarm pressure: congestion + a full house in spring/summer.
    const congested = h.pop > 43000 && h.supers < 2 && h.brood > 5;
    if (congested && (phase === 'Spring' || phase === 'Summer')) h.swarmRisk += 9 * f;
    else h.swarmRisk -= 4 * f;
    h.swarmRisk = clamp(h.swarmRisk, 0, 100);
    if (h.swarmRisk >= 100 && !h._collapsed) {
      h.pop *= 0.55; h.honeyKg *= 0.72; h.swarmRisk = 12; h.stress += 18;
      addLog(`💨 <b>${h.name}</b> has SWARMED — half the colony is gone after the old queen. Add supers sooner next spring.`, 'warn');
      if (h.id === S.selected) toast(`💨 <b>${h.name}</b> swarmed! Half your bees are gone.`);
    }

    h.stress = clamp(h.stress * (1 - 0.22 * f), 0, 100);

    // Throttled warnings.
    const warn = (key, cond, html, cls) => {
      if (cond && h._warn[key] !== wk) { h._warn[key] = wk; addLog(html, cls); }
    };
    warn('varroa', h.varroa > 6, `⚠ <b>${h.name}</b> mites at ${h.varroa.toFixed(1)}% — week-on-week growth is exponential now. Treat at the next decision.`, 'warn');
    if (h.varroa > 4.5 && h.id !== S.selected && wk - (h._warn.varroa4 ?? -99) >= 3) {
      h._warn.varroa4 = wk;
      addLog(`🪳 <b>${h.name}</b> is crossing 4.5% mites — step inside her and use “Treat varroa” this week.`, 'warn');
    }
    warn('stores', phase === 'Winter' && h.storesKg < 7, `❄ <b>${h.name}</b> stores are critically low for winter (${h.storesKg.toFixed(1)} kg). The cluster may not reach food.`, 'warn');
    warn('queen', h.queenAge > 2.6 && h.laying < 0.85, `♛ <b>${h.name}</b>'s queen is aging (${h.queenAge.toFixed(1)} yr) and her pattern is thinning. Plan a replacement.`, '');
  }

  S.weekProgress += f;
  if (S.weekProgress >= 1) advanceWeek();
}

function advanceWeek() {
  S.weekProgress = 0;
  S.week++;
  if (S.week > TOTAL_WEEKS) { endSeason(); return; }
  S.weather = rollWeather(S.week);
  const ph = phaseForWeek(S.week);
  addLog(`— <b>Week ${S.week}</b> · ${ph.name}. ${S.weather.icon} ${S.weather.name}. ${ph.note}.`, 'gold');
  openDecision(S.week - 1);
}

// ── Ambient flavour logs ───────────────────────────────────────────
const FLAVOUR = [
  (h, p) => `<b>${h.name}</b>'s foragers pour in from the ${p.name.toLowerCase()}${p.km > 2 ? ' — a long haul, worth it' : ''}.`,
  (h, p) => `Pollen stream at <b>${h.name}</b>'s entrance: baskets packed ${p.name.split(' ')[0].toLowerCase()}-tan.`,
  (h) => `<b>${h.name}</b> fans at the doorstep, ripening the day's nectar.`,
  (h, p) => `A scout from <b>${h.name}</b> dances the ${p.name.toLowerCase()} run — waggle angle true as a compass.`,
  (h) => `Guards at <b>${h.name}</b> sniff every arrival like customs officers.`,
  (h, p) => `<b>${h.name}</b> is working the ${p.name.toLowerCase()} hard while it lasts.`,
  (h) => `The hum from <b>${h.name}</b> rises a semitone as the flow peaks.`,
  (h) => `<b>${h.name}</b>'s house bees draw comb by lantern-light (theirs).`,
];
let lastFlavour = 0;
function maybeFlavour(now) {
  if (!S.playing || now - lastFlavour < 8000) return;
  lastFlavour = now;
  const blooms = [...PATCHES].filter((p) => bloomAt(p, S.week) > 0.25);
  if (!blooms.length) return;
  const p = blooms[Math.floor(Math.random() * blooms.length)];
  const candidates = S.hives.filter((h) => !h._collapsed);
  const h = candidates[Math.floor(Math.random() * candidates.length)] || S.hives[0];
  addLog(FLAVOUR[Math.floor(Math.random() * FLAVOUR.length)](h, p));
}

// ── Decisions ──────────────────────────────────────────────────────
function fillTemplate(s, h) {
  return s.replaceAll('{name}', h.name);
}

function openDecision(termIdx) {
  const t = TERMS[termIdx];
  const h = S.hives[S.selected];
  const ph = phaseForWeek(termIdx + 1);
  $('decEyebrow').textContent = `Week ${termIdx + 1} of ${TOTAL_WEEKS} · ${ph.name} · inside ${h.name}`;
  $('decTerm').textContent = t.term;
  $('decDef').textContent = t.def;
  $('decAsk').textContent = fillTemplate(t.ask, h);
  const box = $('decChoices');
  box.innerHTML = '';
  t.choices.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'dec-choice';
    b.innerHTML = `<span class="dec-key">${i + 1}</span>
      <span><span class="dec-choice-label">${fillTemplate(c.label, h)}</span>
      <span class="dec-choice-desc">${fillTemplate(c.desc, h)}</span>
      <span class="dec-choice-fx">${c.fx}</span></span>`;
    b.addEventListener('click', () => chooseDecision(termIdx, i));
    box.appendChild(b);
  });
  $('decisionOverlay').hidden = false;
  S.decisionOpen = true;
  S.playing = false;
  setPlayIcon();
}

function chooseDecision(termIdx, choiceIdx) {
  const t = TERMS[termIdx];
  const c = t.choices[choiceIdx];
  const h = S.hives[S.selected];
  applyEffects(h, c.apply);
  // The apiary round: whatever you do for this hive, the beekeeper in you
  // does a half-strength version for every other colony that week.
  {
    const scaled = {};
    for (const [k, v] of Object.entries(c.apply || {})) {
      if (k === 'newQueen') continue;
      else if (k === 'varroaFactor') scaled[k] = Math.sqrt(v);
      else if (k === 'pop') scaled[k] = v > 0 ? v * 0.3 : 0;
      else if (k === 'harvest') scaled[k] = v * 0.5;
      else if (k === 'supers') scaled[k] = v > 0 ? 1 : 0;
      else scaled[k] = v * 0.4;
    }
    for (const other of S.hives) {
      if (other === h) continue;
      if (scaled.supers > 0 && other.supers >= 3) scaled.supers = 0;
      applyEffects(other, scaled);
      if (scaled.supers > 0) scaled.supers = 1;
    }
    if (c.apply.varroaFactor || c.apply.harvest || c.apply.supers) {
      addLog(`🧺 The apiary round follows <b>${h.name}</b>'s lead — every colony gets a share of that work.`);
    }
  }
  const isNew = !S.learned.has(termIdx);
  S.learned.set(termIdx, true);
  addLog(`📖 <b>${t.term}</b> — “${c.label}”. ${h.name} ${c.fx.toLowerCase()}.`, 'gold');
  if (isNew) toast(`📖 Field guide · <b>${t.term}</b> learned (${S.learned.size}/${TOTAL_WEEKS})`);
  $('decisionOverlay').hidden = true;
  S.decisionOpen = false;
  S.playing = true;
  setPlayIcon();
  refreshUI(true);
}

function openGuideEntry(termIdx) {
  const t = TERMS[termIdx];
  S.guideResume = S.playing;
  S.playing = false;
  $('decEyebrow').textContent = `Field guide · learned in week ${termIdx + 1}`;
  $('decTerm').textContent = t.term;
  $('decDef').textContent = t.def;
  $('decAsk').textContent = 'From your field guide — the term, kept.';
  const box = $('decChoices');
  box.innerHTML = '';
  const b = document.createElement('button');
  b.className = 'dec-choice';
  b.innerHTML = `<span class="dec-key">✦</span><span><span class="dec-choice-label">Back to the bees</span><span class="dec-choice-desc">Close the guide and return to ${S.hives[S.selected].name}.</span></span>`;
  b.addEventListener('click', () => {
    $('decisionOverlay').hidden = true;
    S.decisionOpen = false;
    S.playing = S.guideResume && !S.ended;
    setPlayIcon();
  });
  box.appendChild(b);
  $('decisionOverlay').hidden = false;
  S.decisionOpen = true;
  setPlayIcon();
}

function endSeason() {
  S.ended = true;
  S.playing = false;
  setPlayIcon();
  const harvested = S.hives.reduce((s, h) => s + h.harvestedKg, 0);
  const bees = S.hives.reduce((s, h) => s + h.pop, 0);
  const thriving = S.hives.filter((h) => hiveHealth(h) >= 55 && !h._collapsed).length;
  const avgHealth = Math.round(S.hives.reduce((s, h) => s + hiveHealth(h), 0) / 12);
  $('endStats').innerHTML = `
    <div class="end-stat"><div class="e-label">Honey harvested</div><div class="e-val">${harvested.toFixed(0)} kg</div></div>
    <div class="end-stat"><div class="e-label">Colonies thriving</div><div class="e-val">${thriving} / 12</div></div>
    <div class="end-stat"><div class="e-label">Bees entering spring</div><div class="e-val">${fmt(bees)}</div></div>
    <div class="end-stat"><div class="e-label">Terms learned · avg health</div><div class="e-val">${S.learned.size}/40 · ${avgHealth}</div></div>`;
  $('endVerdict').textContent =
    thriving >= 10 ? 'A masterful season. Twelve colonies humming bright into spring, mites beaten, stores counted, supers stacked ahead of the flow. The bees would hire you again.' :
    thriving >= 7 ? 'A good season with honest losses. Most colonies hum into spring; the rest taught you the expensive lessons — usually involving varroa.' :
    thriving >= 4 ? 'The bees survived you, mostly. Winter is the strictest teacher: next season, count mites earlier and stores heavier.' :
    'A hard year in the apiary. But every beekeeper\'s story starts with a season like this — and 40 terms wiser, the next one will hum differently.';
  $('endOverlay').hidden = false;
  addLog(`🐝 <b>Season complete.</b> ${harvested.toFixed(0)} kg harvested · ${thriving}/12 colonies thriving.`, 'gold');
}

// ── Quick actions ──────────────────────────────────────────────────
function quickAction(kind) {
  const h = S.hives[S.selected];
  h._acted = h._acted || {};
  if (['treat', 'feed', 'harvest'].includes(kind)) {
    if (h._acted[kind] === S.week) return;               // once per hive, per week
    h._acted[kind] = S.week;
  }
  if (kind === 'super') {
    if (h.supers >= 4) return;
    h.supers++; h.honeyKg = Math.max(0, h.honeyKg - 0.4); h.swarmRisk = clamp(h.swarmRisk - 20, 0, 100); h.stress += 3;
    addLog(`<b>${h.name}</b>: a fresh super goes on — empty shelves for the flow.`);
    toast(`＋ Super added to <b>${h.name}</b> (${h.supers} on now)`);
  } else if (kind === 'treat') {
    if (h.varroa < 0.4) return;
    const before = h.varroa;
    h.varroa *= 0.35; h.stress += 8; h.honeyKg = Math.max(0, h.honeyKg - 0.5);
    addLog(`✚ <b>${h.name}</b> treated: mites ${before.toFixed(1)}% → ${h.varroa.toFixed(1)}%.`);
    toast(`✚ <b>${h.name}</b> treated — mites down to ${h.varroa.toFixed(1)}%`);
  } else if (kind === 'harvest') {
    if (h.honeyKg < 1) return;
    const take = h.honeyKg * 0.8;
    h.honeyKg -= take; h.harvestedKg += take; h.storesKg += 0.4;
    addLog(`🍯 <b>${h.name}</b> harvested: ${take.toFixed(1)} kg of capped gold spun out.`, 'gold');
    toast(`🍯 Harvested <b>${take.toFixed(1)} kg</b> from ${h.name}`);
  } else if (kind === 'feed') {
    h.storesKg = clamp(h.storesKg + 2.5, 0, 32); h.honeyKg = Math.max(0, h.honeyKg - 0.8); h.stress = clamp(h.stress - 4, 0, 100);
    addLog(`◍ Fondant fed to <b>${h.name}</b> — stores topped up.`);
    toast(`◍ <b>${h.name}</b> fed — stores now ${h.storesKg.toFixed(1)} kg`);
  }
  refreshUI(true);
}

// ── Map wiring ─────────────────────────────────────────────────────
const map = new ForageMap($('forageMap'), PATCHES, {
  getWeek: () => S.week,
  getActivity: () => seasonalActivity(),
  getFocused: () => S.selected,
  getPops: () => S.hives.map((h) => h.pop),
  onHover: (patch) => {
    S.hoverPatch = patch;
    const tip = $('mapTooltip');
    if (!patch) { tip.hidden = true; renderLegend(); return; }
    const b = bloomAt(patch, S.week);
    const mood = b >= 0.7 ? 'in full, glorious bloom' : b >= 0.35 ? 'blooming nicely' : b >= 0.08 ? 'just opening' : 'dormant — bees are waiting';
    tip.innerHTML = `<b>${patch.name}</b><span class="t-sub">${patch.km.toFixed(1)} km out · ${mood} (${Math.round(b * 100)}%)</span><span class="t-sub">Nectar richness ${Math.round(patch.nectar * 100)}% · ${patch.km <= 1.2 ? 'a short, profitable commute' : 'worth the flight when in bloom'}</span>`;
    tip.hidden = false;
    renderLegend();
  },
});

// ── Hum scope ──────────────────────────────────────────────────────
function humHzUpdate() {
  const h = S.hives[S.selected];
  const health = hiveHealth(h);
  $('humHz').textContent = hum.on
    ? `${Math.round(hum.targetFreq())} Hz · ${health >= 70 ? 'bright & steady' : health >= 45 ? 'steady' : 'sagging & rough'}`
    : 'muted';
  $('humNote').innerHTML = hum.on
    ? `You are hearing <b>${h.name}</b> (health ${health}). Pitch follows colony health — treat her mites and listen to her brighten.`
    : `Healthy colonies hum bright and high. Press <b>♪ Hum</b> above and listen — pitch rises and falls with the health of the hive you are inside.`;
}

const scopeCtx = $('humScope').getContext('2d');
function drawScope(now) {
  const c = $('humScope');
  const W = c.width, H = c.height;
  scopeCtx.clearRect(0, 0, W, H);
  scopeCtx.strokeStyle = 'rgba(245,184,65,0.10)';
  scopeCtx.lineWidth = 1;
  for (let x = 0; x < W; x += 32) { scopeCtx.beginPath(); scopeCtx.moveTo(x, 0); scopeCtx.lineTo(x, H); scopeCtx.stroke(); }
  scopeCtx.beginPath();
  const wave = hum.getWaveform();
  if (wave) {
    for (let i = 0; i < W; i++) {
      const v = clamp((wave[Math.floor((i / W) * wave.length - 1)] / 128 - 1) * 2.6, -1, 1);
      const y = H / 2 + v * H * 0.42;
      i === 0 ? scopeCtx.moveTo(i, y) : scopeCtx.lineTo(i, y);
    }
  } else {
    const health = hiveHealth(S.hives[S.selected]) / 100;
    for (let i = 0; i < W; i++) {
      const t = i / W * Math.PI * 4 + now / 600;
      const y = H / 2 + (Math.sin(t) * 0.6 + Math.sin(t * 2.7) * 0.25) * H * 0.28 * (0.4 + health * 0.6);
      i === 0 ? scopeCtx.moveTo(i, y) : scopeCtx.lineTo(i, y);
    }
  }
  const grad = scopeCtx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(232,139,26,0.35)');
  grad.addColorStop(0.5, '#ffd76a');
  grad.addColorStop(1, 'rgba(232,139,26,0.35)');
  scopeCtx.strokeStyle = grad;
  scopeCtx.lineWidth = 2.2;
  scopeCtx.stroke();
}

// ── Critter animation (queen, workers, entrance stream) ────────────
const queenState = { x: 460, y: 450, tx: 520, ty: 470, wait: 0 };
function pickWorkerTarget(w) {
  const winter = phaseForWeek(S.week).name === 'Winter';
  if (winter && clusterCenter) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random());
    w.tx = clusterCenter.x + Math.cos(a) * d * 140;
    w.ty = clusterCenter.y + Math.sin(a) * d * 58;
  } else {
    w.tx = heroBounds.x0 + Math.random() * (heroBounds.x1 - heroBounds.x0);
    w.ty = heroBounds.y0 + Math.random() * (heroBounds.y1 - heroBounds.y0);
  }
}
function animateCritters(dt, now) {
  if (!queenEl || !heroBounds) return;
  const h = S.hives[S.selected];
  const winter = phaseForWeek(S.week).name === 'Winter';

  // Queen patrols the brood nest (or sits in the cluster).
  if (queenState.wait > 0) queenState.wait -= dt;
  else {
    const bx = winter ? clusterCenter.x : BOX.x + 60 + Math.random() * (BOX.w - 120);
    const by = winter ? clusterCenter.y : BOX.broodY + 66 + Math.random() * (BOX.broodH - 110);
    queenState.tx = bx; queenState.ty = by;
    queenState.wait = 2.5 + Math.random() * 3;
  }
  const qdx = queenState.tx - queenState.x, qdy = queenState.ty - queenState.y;
  const qd = Math.hypot(qdx, qdy);
  if (qd > 4) {
    const step = Math.min(qd, 15 * dt);
    queenState.x += (qdx / qd) * step;
    queenState.y += (qdy / qd) * step;
  }
  const flip = qdx < -2 ? -1 : 1;
  queenEl.setAttribute('transform', `translate(${queenState.x.toFixed(1)} ${queenState.y.toFixed(1)}) scale(${flip} 1)`);

  // Workers wander the frames.
  for (let i = 0; i < workerState.length; i++) {
    const w = workerState[i];
    const dx = w.tx - w.x, dy = w.ty - w.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) pickWorkerTarget(w);
    else {
      const step = Math.min(d, w.sp * dt * (winter ? 0.25 : 1));
      w.x += (dx / d) * step; w.y += (dy / d) * step;
    }
    const el = cachedWorkers[i];
    if (el) el.setAttribute('transform', `translate(${w.x.toFixed(1)} ${w.y.toFixed(1)}) scale(${dx < 0 ? -0.9 : 0.9} 0.9)`);
  }

  // Entrance stream: in with pollen, out empty — along a bowed ground path.
  const act = clamp(seasonalActivity(), 0, 1);
  const visibleCount = Math.round(entranceState.length * (0.06 + act * 0.94));
  const x0 = 128, y0 = 592, x1 = BOX.x + BOX.w / 2, y1 = 540;
  const cxp = 290, cyp = 520;
  entranceState.forEach((e, i) => {
    e.t += e.dir * e.sp * dt * (0.3 + act);
    if (e.t > 1) { e.t = 1; e.dir = -1; }
    if (e.t < 0) { e.t = 0; e.dir = 1; }
    const el = cachedEntrance[i];
    if (!el) return;
    el.style.display = i < visibleCount ? '' : 'none';
    const u = 1 - e.t;
    const px = u * u * x0 + 2 * u * e.t * cxp + e.t * e.t * x1;
    const py = u * u * y0 + 2 * u * e.t * cyp + e.t * e.t * y1 + Math.sin(now / 500 + e.t * 22) * 1.4;
    el.setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
    const pollen = el.querySelector('.ent-pollen');
    if (pollen) pollen.style.display = e.dir > 0 ? '' : 'none';   // laden on the way in (ground → hive)
  });
  void h;
}

// ── UI refresh ─────────────────────────────────────────────────────
function refreshUI(forceHero = false) {
  renderHeader(performance.now());
  renderRoster();
  renderHeroHead();
  renderStats();
  renderLegend();
  renderGuide();
  const h = S.hives[S.selected];
  const key = heroKeyFor(h);
  if (forceHero || key !== S.heroKey) {
    S.heroKey = key;
    const keep = { x: queenState.x, y: queenState.y };
    renderHero();
    queenState.x = keep.x; queenState.y = keep.y;
    // keep queen inside current brood box after a hive switch
    queenState.x = clamp(queenState.x, BOX.x + 70, BOX.x + BOX.w - 70);
    queenState.y = clamp(queenState.y, BOX.broodY + 60, BOX.broodY + BOX.broodH - 60);
    queenState.wait = 0;
  }
  hum.setHealth(hiveHealth(h));
}

// ── Controls ───────────────────────────────────────────────────────
function setPlayIcon() {
  $('playBtn').textContent = S.playing ? '❚❚' : '▶';
  $('playBtn').title = S.playing ? 'Pause the season (Space)' : 'Let the season run (Space)';
}
$('playBtn').addEventListener('click', () => {
  if (S.decisionOpen || S.ended) return;
  S.playing = !S.playing;
  setPlayIcon();
});
document.querySelectorAll('.speed-btn').forEach((b) => {
  b.addEventListener('click', () => {
    S.speed = +b.dataset.speed;
    document.querySelectorAll('.speed-btn').forEach((x) => x.classList.toggle('active', x === b));
  });
});
$('humBtn').addEventListener('click', () => {
  const on = hum.toggle();
  $('humBtn').textContent = on ? '♪ Hum on' : '♪ Hum off';
  $('humBtn').classList.toggle('on', !!on);
  humHzUpdate();
});
$('actSuper').addEventListener('click', () => quickAction('super'));
$('actTreat').addEventListener('click', () => quickAction('treat'));
$('actHarvest').addEventListener('click', () => quickAction('harvest'));
$('actFeed').addEventListener('click', () => quickAction('feed'));
$('hiveList').addEventListener('click', (e) => {
  const row = e.target.closest('[data-hive]');
  if (!row) return;
  const idx = +row.dataset.hive;
  if (idx === S.selected) return;
  S.selected = idx;
  initCritters(S.hives[idx]);
  queenState.x = BOX.x + BOX.w / 2; queenState.y = BOX.broodY + 95; queenState.wait = 0;
  refreshUI(true);
  addLog(`Stepping inside <b>${S.hives[idx].name}</b> — ${fmt(S.hives[idx].pop)} bees, queen ${S.hives[idx]._collapsed ? 'lost' : 'present'}.`);
});
$('guideChips').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-term]');
  if (chip) openGuideEntry(+chip.dataset.term);
});
$('restartBtn').addEventListener('click', () => location.reload());

window.addEventListener('keydown', (e) => {
  if (S.decisionOpen) {
    if (['1', '2', '3'].includes(e.key) && !S.guideResume) {
      const idx = S.week - 1;
      const choices = TERMS[idx]?.choices;
      const n = +e.key - 1;
      if (choices && choices[n] && !$('decisionOverlay').hidden && learnedPending()) chooseDecision(idx, n);
    }
    return;
  }
  if (e.code === 'Space' && !S.ended && e.target === document.body) {
    e.preventDefault();
    S.playing = !S.playing;
    setPlayIcon();
  }
});
function learnedPending() {
  // Decision overlay is showing a live (non-guide) card when week term not yet learned,
  // or when reopened for the current week before a choice. Guide cards never trigger keys 1-3.
  return !$('decisionOverlay').hidden && document.querySelectorAll('.dec-choice').length === 3;
}

let resizeTimer = null;
const scheduleMapResize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => map.resize(), 150);
};
window.addEventListener('resize', scheduleMapResize);
if (window.ResizeObserver) new ResizeObserver(scheduleMapResize).observe($('forageMap').parentElement);

// ── Boot ───────────────────────────────────────────────────────────
buildSeasonTrack();
S.weather = rollWeather(S.week);
initCritters(S.hives[S.selected]);
renderHero();
S.heroKey = heroKeyFor(S.hives[S.selected]);
refreshUI(true);
setPlayIcon();
{
  const h0 = S.hives[S.selected];
  const ph0 = phaseForWeek(S.week).name;
  addLog(`<b>${h0.name}</b> opens the season — queenright, brood stirring. Twelve colonies, one long year ahead.`, 'gold');
  addLog(S.week === 1
    ? 'Spring is a race: brood up, stores watched, mites counted. The first decision card is yours.'
    : `${ph0} already — you have deep-linked to week ${S.week}. The decision card is yours.`);
}
setTimeout(() => map.resize(), 120);
setTimeout(() => openDecision(S.week - 1), 500);

// ── Main loop ──────────────────────────────────────────────────────
let last = performance.now();
let uiAcc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (S.playing && !S.decisionOpen && !S.ended) {
    simTick(dt);
    maybeFlavour(now);
  }
  const mapDt = dt * (S.playing && !S.decisionOpen ? S.speed : S.decisionOpen ? 0.12 : 0.4);
  map.frame(mapDt, now);
  animateCritters(dt * (S.decisionOpen ? 0.35 : 1), now);
  drawScope(now);

  uiAcc += dt;
  if (uiAcc > 0.4) {
    uiAcc = 0;
    if (!S.decisionOpen) refreshUI(false);
    else { renderHeader(now); }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
