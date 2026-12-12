# Apiary

**A beehive digital twin.** Twelve hives as cross-section frames. Thousands of
agent bees forage a living radius map, return laden with pollen, and hum at a
pitch that rises and falls with colony health. You add supers, treat varroa
mites, and try to keep all twelve colonies alive until spring.

A full season is **40 weeks ≈ 20 minutes** — and **one decision card per
week**, each teaching a single beekeeping term.

## Play

No build step, no dependencies. Run a local server:

```bash
npm run dev        # python3 -m http.server 5173
# then open http://localhost:5173
```

Or just open `index.html` through any static server. Deep links work too:
`?week=35&hive=3` jumps straight into the winter cluster of hive No. 4.

**Controls**

| Input | Effect |
|---|---|
| Click a hive in *The twelve* | Step inside it — hero cross-section, stats, and the hum all follow |
| `1` `2` `3` | Choose on the weekly decision card |
| `Space` | Pause / resume the season |
| `1× 2× 4×` | Season speed |
| `♪ Hum` | Listen to the hive — pitch tracks that colony's health (148 Hz failing → 238 Hz thriving) |
| Quick actions | Add a super, treat varroa, harvest, feed — once per hive per week |

## What's inside

- **Twelve cross-section hives** — Langstroth boxes with movable frames:
  capped brood, pollen arcs, honey bands, a patrolling queen, wandering
  workers, an entrance stream of laden foragers, and varroa mites that appear
  on the brood as infestation climbs. In winter the colony contracts into a
  pulsing cluster over the brood nest.
- **2,600 agent bees on a radius map** — the BengaluruAtlas trick, for bees:
  concentric 1/2/3 km rings, eight flower patches with seasonal bloom curves
  (borage in spring, linden burst in early summer, heather last), and
  optimal-foraging flight paths. Returners carry visible pollen loads.
- **A living simulation** — weather rolls weekly and gates foraging; brood
  follows the season; varroa grows exponentially in brood season; congestion
  triggers swarms; stores burn through winter. Health is derived from mites,
  stores, queen age, swarm pressure, and stress.
- **40 terms, 40 decisions** — queenright → brood nest → waggle dance →
  varroa destructor → oxalic acid → the winter cluster → harvest. Every
  choice is collected into your **Field guide**, revisit-able from the roster
  panel.
- **The hum** — a WebAudio hive hum (saw + sub + wingbeat AM + filtered
  noise). Bright and steady when a colony thrives; sagging and dissonant
  when mites and hunger close in. Pitch follows the focused hive's health.

## Project layout

```
index.html            page shell, panels, overlays
assets/
  style.css           honey-and-espresso design system
  data.js             12 starter colonies, 8 forage patches, 40-week curriculum
  bees.js             radius-map canvas + 2,600 forager agents
  audio.js            health-tracking hive hum (WebAudio)
  app.js              simulation, hero cross-section renderer, decisions, UI
scripts/build.sh      copies the site into docs/ for GitHub Pages
docs/                 built site (Pages deploys main:/docs)
```

## Deploy (GitHub Pages)

```bash
npm run build        # writes docs/
git add . && git commit -m "..." && git push
```

Then in repo **Settings → Pages**, serve from `main` branch, `/docs` folder.

## Factoids baked in

A queen lays up to 2,000 eggs a day · bees forage within ~3 km · honey is
capped below ~18.6% moisture · a winter colony needs roughly 20 kg of stores ·
the cluster mantle must never fall below ~9°C · drones are evicted in autumn.

*Langstroth movable frames, 1852–∞. Built for the love of bees.*
