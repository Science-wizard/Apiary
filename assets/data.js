// Apiary — data layer: hives, forage patches, and the 40-week curriculum.
// One decision card per week, each teaching one beekeeping term.

export const HIVE_NAMES = [
  'Aurora', 'Borage', 'Clover', 'Damson', 'Ember', 'Fennel',
  'Gorse', 'Heather', 'Indigo', 'Juniper', 'Kalmia', 'Linden',
];

export const HIVE_ACCENTS = [
  '#f5b841', '#7fb069', '#ef8354', '#c77dff', '#ff5964', '#43aa8b',
  '#f9c74f', '#b565d8', '#577590', '#90be6d', '#f372b5', '#fee440',
];

function seededHive(i) {
  // Deterministic starting colonies so every season opens the same way.
  const r = (n) => {
    let x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  return {
    id: i,
    name: HIVE_NAMES[i],
    accent: HIVE_ACCENTS[i],
    pop: Math.round(26000 + r(1) * 24000),        // bees
    honeyKg: +(6 + r(2) * 14).toFixed(1),          // capped honey in supers
    storesKg: +(4 + r(3) * 6).toFixed(1),          // food stores in brood nest
    brood: +(3.5 + r(4) * 4).toFixed(1),           // frames of brood (of 10)
    varroa: +(1.2 + r(5) * 2.6).toFixed(2),        // % infestation
    supers: 1 + (r(6) > 0.55 ? 1 : 0),
    queenAge: +(0.4 + r(7) * 2.2).toFixed(1),      // years
    laying: +(0.85 + r(8) * 0.3).toFixed(2),       // queen laying multiplier
    swarmRisk: +(r(9) * 30).toFixed(0),            // 0–100
    stress: +(r(10) * 20).toFixed(0),
    temperament: ['Gentle', 'Calm', 'Curious', 'Busy', 'Steady'][i % 5],
    harvestedKg: 0,
  };
}

export const INITIAL_HIVES = HIVE_NAMES.map((_, i) => seededHive(i));

// ---------------------------------------------------------------------------
// Forage patches on the radius map (the "BengaluruAtlas trick, for bees"):
// polar coordinates in km from the apiary. Bees strongly prefer nearby,
// rich flowers — optimal foraging, just like the real thing.
// ---------------------------------------------------------------------------
export const PATCHES = [
  { id: 'lavender', name: 'Lavender Row',        km: 1.15, angle: -128, color: '#a06cd5', pollen: '#b388ff', nectar: 0.85, bloom: [0.3, 0.5, 0.9, 1.0, 0.95, 0.7, 0.35, 0.15, 0.05, 0], size: 0.34 },
  { id: 'borage',   name: 'Borage Bank',         km: 0.85, angle: 108,  color: '#5e8ce6', pollen: '#7fb2ff', nectar: 0.95, bloom: [0.7, 0.9, 1.0, 1.0, 0.9, 0.7, 0.5, 0.3, 0.1, 0], size: 0.28 },
  { id: 'meadow',   name: 'Wildflower Meadow',   km: 1.65, angle: 148,  color: '#ef7aa0', pollen: '#ffb3c9', nectar: 0.8,  bloom: [0.6, 0.85, 1.0, 0.9, 0.85, 0.8, 0.7, 0.55, 0.3, 0.1], size: 0.46 },
  { id: 'clover',   name: 'Clover Pasture',      km: 1.4,  angle: -38,  color: '#8fd18b', pollen: '#ffe29a', nectar: 0.9,  bloom: [0.1, 0.4, 0.8, 1.0, 1.0, 0.85, 0.5, 0.2, 0.05, 0], size: 0.38 },
  { id: 'sunflower',name: 'Sunflower Field',     km: 2.15, angle: -8,   color: '#ffd23f', pollen: '#ff9f1c', nectar: 1.0,  bloom: [0, 0.1, 0.4, 0.9, 1.0, 0.95, 0.5, 0.15, 0, 0], size: 0.44 },
  { id: 'linden',   name: 'Linden Grove',        km: 2.65, angle: -62,  color: '#f2e8b5', pollen: '#fff3b0', nectar: 1.1,  bloom: [0, 0.2, 0.7, 1.0, 0.7, 0.2, 0, 0, 0, 0], size: 0.4 },
  { id: 'rooftop',  name: 'Rooftop Gardens',     km: 1.85, angle: -96,  color: '#6fd3c7', pollen: '#a7f3ea', nectar: 0.45, bloom: [0.5, 0.6, 0.7, 0.7, 0.65, 0.6, 0.55, 0.5, 0.4, 0.3], size: 0.32 },
  { id: 'heather',  name: 'Heather Moor',        km: 2.85, angle: 176,  color: '#c77da6', pollen: '#e8a2c8', nectar: 0.9,  bloom: [0, 0, 0, 0.15, 0.5, 0.9, 1.0, 0.7, 0.3, 0.05], size: 0.5 },
];

export const PHASES = [
  { name: 'Spring',  weeks: [1, 10],  temp: [12, 20], note: 'Build-up · first pollen' },
  { name: 'Summer',  weeks: [11, 22], temp: [21, 30], note: 'Nectar flow · swarm season' },
  { name: 'Autumn',  weeks: [23, 32], temp: [8, 16],  note: 'Winter bees · preparation' },
  { name: 'Winter',  weeks: [33, 40], temp: [-2, 7],  note: 'The cluster · survival' },
];

export function phaseForWeek(week) {
  for (const p of PHASES) if (week >= p.weeks[0] && week <= p.weeks[1]) return p;
  return PHASES[3];
}

// Bloom index 0..1 for a patch in a given week (10-slot seasonal curve stretched over 40 weeks).
export function bloomAt(patch, week) {
  const idx = Math.min(9, Math.floor((week - 1) / 4));
  return patch.bloom[idx] ?? 0;
}

export const WEATHERS = [
  { name: 'Bright & warm', forage: 1.15, temp: +3, icon: '☀' },
  { name: 'Sunny spells',  forage: 1.0,  temp: +1, icon: '⛅' },
  { name: 'Overcast',      forage: 0.72, temp: 0,  icon: '☁' },
  { name: 'Drizzle',       forage: 0.38, temp: -2, icon: '🌦' },
  { name: 'Steady rain',   forage: 0.12, temp: -3, icon: '🌧' },
  { name: 'Heatwave',      forage: 0.9,  temp: +6, icon: '♨' },
];

// ---------------------------------------------------------------------------
// The curriculum: 40 weeks, 40 terms, 40 decisions.
// `apply` keys: pop, honeyKg, storesKg, varroa (points), varroaFactor,
// supers, brood, stress, swarmRisk, laying; specials: harvest, newQueen.
// ---------------------------------------------------------------------------
export const TERMS = [
  {
    term: 'Queenright', def: 'A colony is queenright when a healthy, laying queen is present. Her pheromones hold the colony together — workers smell her and know the hive is home. Without her, panic rises within hours and hopelessness within weeks.',
    ask: '{name} is humming a little louder than usual. A quick inspection frames-wide: do you find the queen and her eggs?',
    choices: [
      { label: 'She is laying beautifully', desc: 'Solid brood pattern, eggs standing in cells. Close her up gently — she is doing her job.', fx: 'Calm colony · + confidence', apply: { stress: -12, laying: 0.08 } },
      { label: 'No eggs, no queen', desc: 'Workers are restless. Introduce a bred queen in a protective cage and let them accept her.', fx: 'New queen · honey cost', apply: { newQueen: true, honeyKg: -1.5, stress: 10 } },
      { label: 'Wait a week to re-check', desc: 'Queens hide well. Maybe you missed her. Risky — a queenless colony starts raising emergency cells.', fx: 'Risk · swarm stress rises', apply: { stress: 14, swarmRisk: 8 } },
    ],
  },
  {
    term: 'The brood nest', def: 'The heart of the hive: a warm oval of capped brood at 35°C, ringed by pollen and honey. Everything the colony does — heating, feeding, defending — orbits this nursery where 2,000 eggs a day become bees.',
    ask: 'Spring sun is strengthening over {name}. The brood nest needs room to grow, but cold nights still bite.',
    choices: [
      { label: 'Let her expand naturally', desc: 'She will follow the warmth. Compact and safe, if a touch slow.', fx: 'Steady · brood +', apply: { brood: 0.8, stress: -4 } },
      { label: 'Rotate frames around the nest', desc: 'Move empty drawn comb in, older brood out. Gives her laying lanes.', fx: 'Brood ++ · slight chill risk', apply: { brood: 1.6, stress: 6 } },
      { label: 'Feed pollen substitute', desc: 'A protein patty mimics spring pollen and kick-starts brood rearing early.', fx: 'Brood + · honey cost', apply: { brood: 1.2, honeyKg: -1, storesKg: -0.5 } },
    ],
  },
  {
    term: 'Drawn comb', def: 'Bees do not build comb from blueprints — they secrete wax flakes, chew them soft, and sculpt hexagons. Drawn comb is finished architecture: the colony\'s most precious, reusable infrastructure.',
    ask: 'Fresh foundation in {name} sits untouched. Bees draw comb best during a nectar flow, when wax glands are humming.',
    choices: [
      { label: 'Leave it in the flow', desc: 'With nectar coming in, they will draw it fast and straight.', fx: 'Comb + · honey +', apply: { brood: 0.6, honeyKg: 1.2, stress: -5 } },
      { label: 'Mist with syrup spray', desc: 'A light sugar mist teases them onto the new wax. Old trick, works a treat.', fx: 'Comb ++ · small cost', apply: { brood: 1.1, storesKg: -0.6, stress: 2 } },
      { label: 'Remove and store it dry', desc: 'Save it for the main flow. Un-drawn foundation keeps, but earns nothing now.', fx: 'Safe · no gain', apply: { stress: -2 } },
    ],
  },
  {
    term: 'Corbiculae — pollen baskets', def: 'On her hind legs a forager carries pollen in a smooth-packed basket called a corbicula. Watch the entrance: orange, yellow and cream pellets streaming in are protein for brood — and a live weather-and-bloom report.',
    ask: 'Foragers from {name} return heavy-legged every afternoon. Their pollen loads tell you exactly what is blooming within 3 km.',
    choices: [
      { label: 'Note the colours, log the bloom', desc: 'Dandelion gold, willow cream, hawthorn white — your forage map comes alive.', fx: 'Knowledge · brood +', apply: { brood: 0.7, stress: -6 } },
      { label: 'Sample a load for the microscope', desc: 'Identify the pollen grains and you know the true menu of the parish.', fx: 'Brood ++ · hive opened', apply: { brood: 1.3, stress: 5 } },
      { label: 'Just enjoy the show', desc: 'Bees know their business. Watch from a bee-chair with tea.', fx: 'Calm · small brood +', apply: { brood: 0.4, stress: -8 } },
    ],
  },
  {
    term: 'The waggle dance', def: 'Karl von Frisch decoded it: a returning forager dances a figure-eight. The angle of the waggle run encodes direction from the sun; its duration encodes distance. A map, drawn in movement, on the comb.',
    ask: 'A scout from {name} dances on the landing board. Her sisters pour out in her wake. Where is she sending them?',
    choices: [
      { label: 'Follow the dance: south-west, 1.6 km', desc: 'Wildflower Meadow. The dance never lies — she has found a rich seam.', fx: 'Forage ++ · honey +', apply: { honeyKg: 2.2, stress: -4 } },
      { label: 'Trust the close borage instead', desc: 'Shorter trips, less energy spent. Reliable calories over grand adventure.', fx: 'Honey + · safe', apply: { honeyKg: 1.4, stress: -6 } },
      { label: 'Let the colony decide', desc: 'Dancers compete; the best flower wins the vote. Democracy with wings.', fx: 'Balanced · honey +', apply: { honeyKg: 1.7, stress: -2 } },
    ],
  },
  {
    term: 'Swarm preparations', def: 'A thriving colony\'s descendants: when congestion and queen pheromone dilution say "now", workers raise queen cups along the frame edges. A prime swarm leaves with the old queen — half your bees, gone in an afternoon.',
    ask: '{name} is booming — bees beard the entrance at dusk. Are those queen cups capped along the frames?',
    choices: [
      { label: 'Capped queen cells found — split now', desc: 'A classic artificial swarm: old queen stays, flying bees move with a new box and frames of brood.', fx: 'Swarm risk gone · pop shared', apply: { swarmRisk: -70, pop: -4000, brood: 0.5 } },
      { label: 'Cups empty — add space and re-check', desc: 'Play charged, but not yet fired. A super buys time and elbow room.', fx: 'Supers +1 · risk down', apply: { supers: 1, swarmRisk: -25, honeyKg: -0.8 } },
      { label: 'Ignore it, hope for the best', desc: 'Swarming is natural — but your honey crop walks out of the gate with it.', fx: 'Risk ++', apply: { swarmRisk: 30, stress: 10 } },
    ],
  },
  {
    term: 'The super', def: 'A super is a shallow box of frames stacked above the brood nest — the colony\'s pantry shelf. Add supers ahead of the flow so bees store honey in the attic, not in the nursery, where it would choke brood rearing.',
    ask: 'Nectar is coming in fast. {name} has one super and it is filling. Bees store up, never down — where will the next load go?',
    choices: [
      { label: 'Add a second super now', desc: 'Room to spare beats a honey-bound brood nest. The flow rewards the prepared.', fx: 'Supers +1 · honey +', apply: { supers: 1, honeyKg: 1, swarmRisk: -15 } },
      { label: 'Wait until it is 80% capped', desc: 'Bees like a cosy, nearly-full box before they start upstairs. Timing is everything.', fx: 'Small gain · slight congestion', apply: { honeyKg: 0.5, swarmRisk: 8 } },
      { label: 'Harvest first super, then re-super', desc: 'Cash in the capped frames and give them fresh comb to work.', fx: 'Harvest + · fresh start', apply: { harvest: 0.7, stress: -4 } },
    ],
  },
  {
    term: 'Nectar flow', def: 'When flowers open en masse and weather cooperates, nectar arrives faster than the colony can store it — the flow. Beekeepers measure it in hive weight: a strong colony can gain 2–4 kg on a perfect day.',
    ask: 'Linden is in full bloom and the air over {name} hums from dawn. This is the flow the whole year is built around.',
    choices: [
      { label: 'Super aggressively — stack two up', desc: 'Never store-bound during a flow. Empty comb is money waiting to happen.', fx: 'Supers +1 · honey ++', apply: { supers: 1, honeyKg: 2.5, swarmRisk: -18 } },
      { label: 'Keep one super, harvest mid-flow', desc: 'Take capped honey early — linden honey is pale, fragrant, and prized.', fx: 'Harvest +++ · brood space', apply: { harvest: 0.8, honeyKg: 1 } },
      { label: 'Do nothing, enjoy the hum', desc: 'The bees will manage... until they run out of shelves mid-flow.', fx: 'Honey + · congestion risk', apply: { honeyKg: 0.8, swarmRisk: 16 } },
    ],
  },
  {
    term: "A forager's life", def: 'A summer worker lives six weeks: house bee, nurse, builder, guard — then forager for her final fortnight. At peak, a colony fields 10,000 foragers, each flying up to 30 flower visits per trip.',
    ask: '{name} losses mount on windy evenings — foragers blown off course never come home. How do you shore up the workforce?',
    choices: [
      { label: 'Plant a shelter belt of shrubs', desc: 'Windbreaks near the entrance save thousands of laden returners.', fx: 'Pop protected · stress down', apply: { pop: 1500, stress: -8 } },
      { label: 'Trust the colony\'s conveyor belt', desc: 'Nurses graduate to foragers daily. Demography is destiny, and it self-corrects.', fx: 'Neutral · brood +', apply: { brood: 0.6, stress: -2 } },
      { label: 'Trickle in syrup to keep house bees home', desc: 'A little feed discourages premature foraging by the young.', fx: 'Stores cost · pop +', apply: { storesKg: -1, pop: 900, stress: 3 } },
    ],
  },
  {
    term: 'Drones', def: 'Drones are the colony\'s sons — big-eyed, stingless, built only to mate. In spring the colony raises thousands; in autumn, an unemployed drone is evicted at the door. Harsh economics, elegant genetics.',
    ask: 'Drone patrols from {name} climb to the congregation area each warm afternoon, hunting a virgin queen. Worth feeding the luxury, or trimming the budget?',
    choices: [
      { label: 'Let them fly — genetics matter', desc: 'Your drones may father queens across the valley. Good neighbours, good genes.', fx: 'Laying ++ · apiary karma', apply: { laying: 0.06, stress: -5 } },
      { label: 'Cull drone brood frames', desc: 'Drone-comb frames trap varroa mites preferring drone brood. Cut, freeze, done.', fx: 'Varroa down · pop cost', apply: { varroa: -0.7, pop: -1200 } },
      { label: 'Ignore — nature\'s budget balances', desc: 'They eat, they fly, autumn settles accounts as always.', fx: 'Small cost · no change', apply: { honeyKg: -0.4, stress: 2 } },
    ],
  },
  {
    term: 'Queen excluder', def: 'A grille with gaps sized for workers but not the queen\'s wider thorax. Placed over the brood box, it keeps eggs out of your honey supers — honey frames stay brood-free and easy to harvest.',
    ask: 'The queen of {name} has wandered into the honey super again. Traditionally: add an excluder. Modernists grumble it slows the bees.',
    choices: [
      { label: 'Fit the excluder', desc: 'Clean honey supers, zero brood casualties at harvest. A small toll on traffic.', fx: 'Honey quality ++', apply: { honeyKg: 1.6, stress: -3 } },
      { label: 'No excluder — let her roam', desc: 'Bees hate the grille; many keepers skip it and simply check frames at harvest.', fx: 'Flow faster · harvest hassle', apply: { honeyKg: 2.0, stress: 8 } },
      { label: 'Move brood frames down, super up', desc: 'Re-arrange the furniture so she prefers home. Fiddly, but excluder-free.', fx: 'Balanced · stress +', apply: { stress: 5, honeyKg: 1.2 } },
    ],
  },
  {
    term: 'Capped honey', def: 'Bees fan nectar until its water falls below about 18.6%, then seal it in wax caps. Capped — not liquid — is ripe. Harvest too early and honey ferments; capped frames are the beekeeper\'s signature of readiness.',
    ask: 'Half the frames in {name}\'s top super shine uncapped under the sun. Shake tomato... err, tip a frame: does the nectar drip?',
    choices: [
      { label: 'Fully capped — spin it out', desc: 'Ripe, storable, saleable. Take the crop and bank the season\'s wages.', fx: 'Harvest +++', apply: { harvest: 0.85, stress: -6 } },
      { label: 'Leave it with the bees', desc: 'Overwinter insurance costs nothing if the flow continues. Hunger is the real thief.', fx: 'Stores ++ · forgone cash', apply: { storesKg: 2.4, honeyKg: -1 } },
      { label: 'Harvest half the frames', desc: 'Take the ripe ones, leave the workers their working capital.', fx: 'Harvest ++ · stores +', apply: { harvest: 0.4, storesKg: 1 } },
    ],
  },
  {
    term: 'Propolis', def: '"Bee glue": resin gathered from buds, mixed with wax, stronger than the hive\'s own woodwork. Bees varnish the interior with it — antimicrobial, antifungal, and stubbornly sticky on veils, gloves, and everything you love.',
    ask: 'Frames in {name} are glued fast with amber propolis. The hive tool sings. Is this craftsmanship or nuisance?',
    choices: [
      { label: 'Scrape and tincture it', desc: 'Propolis tincture: folk medicine, real chemistry, good money at markets.', fx: 'Honey + (tincture) · hive opened', apply: { honeyKg: 0.8, stress: 4 } },
      { label: 'Leave their varnish alone', desc: 'A propolis envelope keeps brood healthier than any product on a shelf.', fx: 'Health + · stress down', apply: { stress: -9 } },
      { label: 'Mind the gaps anyway', desc: 'Wax moths love unsealed corners. A quick check, a quick seal.', fx: 'Small care · stress down', apply: { stress: -4 } },
    ],
  },
  {
    term: 'Varroa destructor', def: 'The mite that rewrote beekeeping. Varroa feeds on fat bodies, spreads viruses, and — unchecked — collapses a colony in two seasons. Sugar-roll tests count them: if mites exceed 3% of bees, treat, now.',
    ask: 'You sugar-roll three hundred bees from {name}\'s brood frame. Nine mites tumble out. That is 3%. The season is far from over.',
    choices: [
      { label: 'Treat today — formic strips', desc: 'Fast, effective, brood-penetrating. Two weeks and the count craters. Honey supers must come off.', fx: 'Varroa −−− · supers off briefly', apply: { varroaFactor: 0.25, stress: 10 } },
      { label: 'Drone-frame trapping first', desc: 'Let mites climb into drone brood, then cut it out. Slower, chemical-free, needs diligence.', fx: 'Varroa −− · ongoing work', apply: { varroaFactor: 0.55, stress: 5 } },
      { label: '3% can wait for autumn', desc: 'It cannot. Mites double monthly in brood season. By autumn there is no colony left to savour.', fx: 'Varroa ++ soon · risk', apply: { varroa: 1.4, stress: 12 } },
    ],
  },
  {
    term: 'Brood break', def: 'Remove the queen (or cage her) and brood rearing halts. Mites pour off the vanishing brood onto adult bees — suddenly exposed to treatment. A breeder\'s trick that turns biology against the parasite.',
    ask: '{name} mite count is stubborn. A deliberate two-week brood break would strand every mite on adult bees, naked to treatment.',
    choices: [
      { label: 'Do the brood break properly', desc: 'Cage the queen, treat a week later, release her to a mite-free nursery.', fx: 'Varroa −−− · brood pause', apply: { varroaFactor: 0.3, brood: -1.2, stress: 8 } },
      { label: 'Make a split instead', desc: 'Artificial swarm achieves the same break — and gives you a bonus colony.', fx: 'New colony split · pop shared', apply: { varroaFactor: 0.45, pop: -5000, swarmRisk: -40 } },
      { label: 'Treat through the brood', desc: 'Some strips penetrate cappings. Simpler, but the mites hiding inside laugh at you.', fx: 'Varroa − · easier', apply: { varroaFactor: 0.6, stress: 4 } },
    ],
  },
  {
    term: 'Hygienic behaviour', def: 'Some bees smell sick brood through the wax cap, uncap the cell, and remove the pupae before disease or mites can mature. Hygienic colonies shed varroa and chalkbrood resistance like water off wax.',
    ask: 'In {name}, a few worker heads poke from uncapping cells like tiny periscopes. The undertakers are on patrol — this colony cleans itself.',
    choices: [
      { label: 'Bred for hygiene — raise queens from her', desc: 'Her daughters will inherit the housekeeping genes. Select, propagate, share.', fx: 'Laying + · mite resistance', apply: { laying: 0.08, varroaFactor: 0.8, stress: -6 } },
      { label: 'Leave her to her housekeeping', desc: 'Good stock, quietly working. Note her frame number for spring grafting.', fx: 'Calm · small gain', apply: { stress: -5 } },
      { label: 'Add a test frame of dead brood', desc: 'A freeze-killed brood frame tests hygienic speed. Science has a stopwatch.', fx: 'Knowledge · stress +', apply: { varroaFactor: 0.85, stress: 6 } },
    ],
  },
  {
    term: 'The dearth', def: 'Between flowerings, the landscape offers nothing — the gap. Colonies burn stores, brood rearing stalls, and weak hives get robbed by desperate neighbours. The dearth is when beekeepers earn their calm.',
    ask: 'Brook gone dry, clover grazed bare. {name} is flying lighter every day. The gap between spring and the heather looms.',
    choices: [
      { label: 'Feed light syrup, entrance reduced', desc: 'A holding ration, and a narrow door against robbers. Classic dearth drill.', fx: 'Stores held · robbers deterred', apply: { storesKg: 1, honeyKg: -0.8, stress: -6 } },
      { label: 'Let them tighten their belts', desc: 'Colonies evolved for gaps. Foragers find scraps you cannot see.', fx: 'Stores − · no cost', apply: { storesKg: -0.8, stress: 4 } },
      { label: 'Move {name} to the heather early', desc: 'Migratory beekeeping: the moor is blooming two valleys over.', fx: 'Honey ++ · transport stress', apply: { honeyKg: 2.6, stress: 14 } },
    ],
  },
  {
    term: 'Robbing', def: 'In a dearth, strong colonies turn pirate: they scout weak hives, fight guards, and drain honey in hours. A robbing frenzy smells of torn comb and panic — and spreads disease between apiaries.',
    ask: 'A crack of bees pours sideways from {name}\'s neighbour — robbing in progress. Torn wax, frantic wings, a war at the door.',
    choices: [
      { label: 'Close the victim down to one bee-width', desc: 'Guards can defend a crack. Add wet grass masking the scent.', fx: 'Victim saved · stress down', apply: { stress: -10 } },
      { label: 'Move the victim behind a fence', desc: 'Break the robbers\' flight line and they lose the address.', fx: 'Safe · hive disturbed', apply: { stress: 6, honeyKg: 0.5 } },
      { label: 'Feed everyone, everywhere', desc: 'Satiate the pirates and the war ends in dessert. Expensive peace.', fx: 'Apiary peace · stores cost', apply: { honeyKg: -2, storesKg: 1.5, stress: -8 } },
    ],
  },
  {
    term: 'Nectar ripening', def: 'Nectar arrives at 60–80% water. House bees pass it mouth-to-mouth, spread it in films, and fan with their wings until only ~18% remains. Every jar of honey is thousands of bee-hours of evaporation.',
    ask: 'Warm evenings over {name}: the whole colony fans at the entrance, a living air-conditioner ripening the day\'s harvest.',
    choices: [
      { label: 'Ventilate the roof a crack', desc: 'Help the fanners. Moist air out, honey sets faster.', fx: 'Honey + · small chill', apply: { honeyKg: 1.4, stress: 2 } },
      { label: 'Leave the hive sealed tight', desc: 'They know their humidity. Honey bees invented climate control.', fx: 'Honey + · calm', apply: { honeyKg: 0.9, stress: -4 } },
      { label: 'Super early so ripening has shelves', desc: 'Evaporation needs surface area. More frames, more films of nectar.', fx: 'Supers +1 · honey ++', apply: { supers: 1, honeyKg: 1.8 } },
    ],
  },
  {
    term: 'The laying rate', def: 'At peak flow a good queen lays 1,500–2,000 eggs a day — her own body weight daily. Egg, larva, pupa: 21 days to a worker. A colony\'s summer workforce is decided by spring laying alone.',
    ask: '{name}\'s queen is a year older and her brood pattern develops bald patches. Is she slowing, or merely resting between flows?',
    choices: [
      { label: 'Mark and monitor a week', desc: 'Spotty patterns have many authors — chilled brood, inbreeding, mite bites.', fx: 'Diagnosis · stress small', apply: { stress: 3, laying: -0.03 } },
      { label: 'Plan a spring supersedure', desc: 'Let the workers raise a replacement queen naturally — they do it better than you.', fx: 'Future queen · risk now', apply: { stress: 6, laying: 0.04 } },
      { label: 'Replace her outright', desc: 'Buy a bred queen, cage, release. Costs money, buys certainty and youth.', fx: 'New queen · cost', apply: { newQueen: true, honeyKg: -2, stress: 6 } },
    ],
  },
  {
    term: 'Supersedure', def: 'When a queen falters, workers quietly raise a daughter to replace her — one or two cells mid-frame, no swarm preparations, no drama. The old queen is dispatched without ceremony. Out with the grandmother, in with the heir.',
    ask: '{name} carries a single plump queen cell mid-frame. A supersedure is underway — the colony has voted, and your candidate is retiring.',
    choices: [
      { label: 'Let them supersede in peace', desc: 'A mated daughter mid-season is gold. Do not interfere with the coronation.', fx: 'Queen renewed · calm', apply: { newQueen: true, stress: -8 } },
      { label: 'Steal the cell for a spare colony', desc: 'A ripe cell is a free queen. Graft it into a nuc and grow your apiary.', fx: 'Bonus queen · colony risk', apply: { pop: 2000 + 0, stress: 10, laying: -0.1 } },
      { label: 'Remove the cell, keep the old queen', desc: 'She still lays. Colonies\' judgment is not infallible — but it usually is.', fx: 'Risky · stress +', apply: { stress: 12, swarmRisk: 10 } },
    ],
  },
  {
    term: 'Small hive beetle', def: 'A hitchhiker from Africa now tours the world in bee boxes. Beetle larvae tunnel comb, slime honey, and ferment it sour. Strong colonies police them into propolis prisons; weak ones drown in slime.',
    ask: 'A beetle scuttles across {name}\'s top bars — shiny, unbothered. One is funny. Two hundred are a funeral.',
    choices: [
      { label: 'Trap and keep the colony strong', desc: 'In-hive traps plus nuisance-level patrolling. Beetles hate a busy hive.', fx: 'Beetles down · stress down', apply: { stress: -8, honeyKg: 0.6 } },
      { label: 'Cull the slimed frames', desc: 'Fermented honey frames attract every beetle in the shire. Cut losses.', fx: 'Honey − · colony saved', apply: { honeyKg: -1.6, stress: 4 } },
      { label: 'Sun the hive — beetles flee heat', desc: 'Beetles avoid hot, dry boxes. Open her up on the hottest afternoon.', fx: 'Small fix · stress +', apply: { stress: 6 } },
    ],
  },
  {
    term: 'Autumn feeding — 2:1 syrup', def: 'To ready a colony for winter, beekeepers feed thick syrup (two parts sugar, one part water) in autumn. Bees cap it like honey — winter food, manufactured while the air is still warm enough to ripen it.',
    ask: 'First frost rimed the meadow this morning. {name}\'s stores sit at half of what winter will demand. The conversion window is closing.',
    choices: [
      { label: 'Feed 12 kg of 2:1 syrup, fast', desc: 'A rapid top-up while she can still ripen and cap it. Stores surge.', fx: 'Stores +++ · cost', apply: { storesKg: 4.5, honeyKg: -1.2, stress: -4 } },
      { label: 'Feed fondant instead', desc: 'Solid sugar cake: no ripening needed, no fermentation risk, but bees take it slowly.', fx: 'Stores ++ · safe', apply: { storesKg: 2.8, honeyKg: -0.8, stress: -2 } },
      { label: 'She has enough — trust her', desc: 'Count again before you trust. Winter does not negotiate with optimists.', fx: 'Stores risk · free', apply: { stress: 10 } },
    ],
  },
  {
    term: 'Oxalic acid', def: 'In late autumn, when brood vanishes, almost every mite is exposed on adult bees. A vapour of oxalic acid crystals then is devastatingly effective — one treatment, near-total mite knockdown, zero residue in honey.',
    ask: 'Broodless now, {name} hides perhaps nine in a hundred mites — on the bees themselves, fully exposed. The perfect window rarely knocks twice.',
    choices: [
      { label: 'Vapourise oxalic today', desc: 'Fifteen minutes, one dose, mites rain dead. Winter bees enter the cluster clean.', fx: 'Varroa −−− · winter ready', apply: { varroaFactor: 0.12, stress: 5 } },
      { label: 'Trickle oxalic-glycerol mix', desc: 'A dribble between frames. Gentler on the cluster, slightly slower kill.', fx: 'Varroa −− · gentle', apply: { varroaFactor: 0.3, stress: 2 } },
      { label: 'Skip — the count looked fine in August', desc: 'August mites are December\'s viruses. Winter bees live or die by this number.', fx: 'Varroa ++ · danger', apply: { varroa: 2.2, stress: 12 } },
    ],
  },
  {
    term: 'Winter bees & fat bodies', def: 'Autumn bees are a different animal: long-lived "winter bees" packed with fat bodies — protein and fat stores that fuel muscle and brood-food glands through five months without a flower. Raised well, they survive; raised mite-bitten, they starve in a full pantry.',
    ask: 'The last brood of {name} is emerging now. Whatever those bees carry — fat, health, mite bites — is the colony\'s winter currency.',
    choices: [
      { label: 'Delay final treatment until broodless', desc: 'Protect the winter bees\' fat bodies: treat late, hard, once.', fx: 'Winter bees strong', apply: { varroaFactor: 0.25, stress: -5 } },
      { label: 'Add a pollen patty for protein', desc: 'Late protein fattens winter bees for the long dark.', fx: 'Stores + · cost', apply: { storesKg: 1, honeyKg: -0.7, stress: -3 } },
      { label: 'Nothing — she is full of bees', desc: 'Headcount is not health. Mite-bitten bees die young in a crowd.', fx: 'Illusion of safety', apply: { stress: 8 } },
    ],
  },
  {
    term: 'Mouse guard', def: 'As nights turn cold, mice move into warm hives — drawn to honey and shelter. A wintering mouse chews comb, fouls frames, and terrifies the cluster. A steel grille at the entrance ends the tenancy before it starts.',
    ask: 'Droppings dust {name}\'s landing board, and something small has been scratching inside the roof at night. Tenants incoming.',
    choices: [
      { label: 'Fit a mouse guard today', desc: 'One bee-width gap: bees pass, mice do not. Five minutes, whole winter safe.', fx: 'Protected · stress down', apply: { stress: -10 } },
      { label: 'Trap first, guard later', desc: 'Catch the current tenant before he sets up a nursery in the insulation.', fx: 'Tenant evicted · disturbance', apply: { stress: 5 } },
      { label: 'Mice keep hives warm — leave him', desc: 'They also eat comb and honey, foul stores, and the cluster deserts the cold frames.', fx: 'Stores risk · stress up', apply: { storesKg: -1.2, stress: 8 } },
    ],
  },
  {
    term: 'Condensation', def: 'Warm, moist hive air meets a cold roof and rains back down. Drips on the cluster chill bees lethally; a breathable crown board lets vapour escape upward instead — dry bees, warm bees, living bees.',
    ask: 'Morning inspection: water beads the roof of {name} and drips onto the top bars. The cluster below is damp and grumbling.',
    choices: [
      { label: 'Fit a breathable crown board', desc: 'Vapour escapes up and out; the cluster stays dry beneath its warm blanket.', fx: 'Cluster safe · stress down', apply: { stress: -9 } },
      { label: 'Crack the roof for ventilation', desc: 'A fingertip gap vents moisture. Too wide and you refrigerate the bees.', fx: 'Partial fix · chill risk', apply: { stress: 3 } },
      { label: 'Seal everything tighter', desc: 'Warmth felt right to you. To bees, trapped humidity is a cold shower.', fx: 'Damp risk ++', apply: { stress: 11 } },
    ],
  },
  {
    term: 'Counting stores', def: 'A colony needs roughly 18–25 kg of honey to winter well in a temperate climate. Heft the hive from behind: a light box tips like a feather, a well-stored one fights your knees. Kilograms are survival math.',
    ask: 'You heft {name} from the rear handles. She rises like a paper bag. Behind you: five months, one cluster, and whatever is (or is not) in the pantry.',
    choices: [
      { label: 'Emergency fondant, 5 kg, now', desc: 'Solid feed directly over the cluster. No flight weather required.', fx: 'Stores +++ · cost', apply: { storesKg: 4, honeyKg: -1.5 } },
      { label: 'Merge with a strong neighbour', desc: 'Two weak colonies, one strong winter. Combine, queen to the stronger hive.', fx: 'Pop pooled · one colony lost', apply: { pop: +6000, storesKg: 2.5, stress: 6 } },
      { label: 'Leave honey supers on as stores', desc: 'Untouched supers become the pantry — but ensure frames are capped and low.', fx: 'Stores ++ · harvest forgone', apply: { storesKg: 3, honeyKg: -3 } },
    ],
  },
  {
    term: 'Wax moth', def: 'Greater wax moth lays eggs in cracks and old comb. Larvae tunnel through wax and pollen, leaving silk-lined galleries. Strong bees patrol them away; stored frames and weak colonies are a moth nursery.',
    ask: 'Webbing threads a forgotten frame of {name}\'s — moth silk, frass, a little tunnelling. The colony is busy elsewhere.',
    choices: [
      { label: 'Freeze the frame 48 hours', desc: 'Cold kills every life stage. Return it clean; the bees rebuild the damage.', fx: 'Moth gone · comb saved', apply: { stress: -5, brood: -0.3 } },
      { label: 'Cut out the damaged comb', desc: 'Sacrifice the corner, keep the frame. Bees redraw fast in spring.', fx: 'Clean break · small loss', apply: { brood: -0.8, stress: 2 } },
      { label: 'Let the bees police it', desc: 'A strong colony evicts moths for sport. A weak one hosts a colony of them.', fx: 'Depends on strength', apply: { stress: 6 } },
    ],
  },
  {
    term: 'Nosema', def: 'A microscopic gut parasite, easing dysentery through winter clusters. Spots on the hive front, crawling bees, a colony that emerges thin. Clean comb, dry hives, and spring feeding are the usual medicine.',
    ask: 'Yellow spotting streaks {name}\'s entrance and a few bees crawl, wings trembling. Nosema season is here — or is it just age?',
    choices: [
      { label: 'Swap in clean drawn comb', desc: 'Fresh comb breaks the faecal-oral cycle. Strong spring medicine.', fx: 'Health ++ · comb cost', apply: { stress: -8, brood: 0.8 } },
      { label: 'Feed and keep her dry', desc: 'Warmth, dryness, calories: most colonies shake nosema by spring.', fx: 'Mild fix', apply: { storesKg: 1, stress: -3 } },
      { label: 'Wait for the spring cleansing flights', desc: 'If she makes it that far. Crawling bees today are tomorrow\'s paperwork.', fx: 'Risk · stress up', apply: { stress: 9 } },
    ],
  },
  {
    term: 'Insulation', def: 'Bees heat the cluster, not the box — but insulation around them cuts fuel burn dramatically. A colony over straw or foam sips stores; a colony in thin pine burns them warming empty corners.',
    ask: 'Frost feathers the roof of {name}. Every gram of honey burned tonight is a gram she will not have in February.',
    choices: [
      { label: 'Wrap the hive in insulation', desc: 'Straw skirts or foam panels: less honey burned keeping the cluster\'s edge warm.', fx: 'Stores saved · stress down', apply: { storesKg: 1.2, stress: -7 } },
      { label: 'Pile snow against the walls', desc: 'Nature\'s own insulation — free, and it melts where the sun touches.', fx: 'Free insulation · brief work', apply: { storesKg: 0.8, stress: -3 } },
      { label: 'Leave her bare — bees know best', desc: 'Bees know clusters, not carpentry. Uninsulated hives simply burn more.', fx: 'Stores burn', apply: { storesKg: -1.5, stress: 5 } },
    ],
  },
  {
    term: 'Drone eviction', def: 'Autumn arithmetic: drones cannot feed, sting, or forage. As flowers fail, workers drag them from the hive, wings torn, to starve outside. The colony\'s final act of accounting before winter.',
    ask: 'Drones crowd {name}\'s entrance, begging — and workers are pulling them out by the wing. Brutal, honest, efficient.',
    choices: [
      { label: 'Let the eviction run its course', desc: 'Every drone fed is honey a winter bee will miss in February.', fx: 'Stores saved · nature red in tooth', apply: { storesKg: 0.8, stress: -4 } },
      { label: 'Feed the drones a corner of syrup', desc: 'Mercy, of a sort. Sentimental, but they may father next spring\'s queens.', fx: 'Stores cost · karma', apply: { storesKg: -0.7, stress: 4 } },
      { label: 'Close up and prepare for winter', desc: 'Eviction done, guards posted: time to fit the winter door.', fx: 'Ready · stress down', apply: { stress: -5 } },
    ],
  },
  {
    term: 'The winter cluster', def: 'Below about 10°C, bees ball into a cluster: thousands pressed flank to flank, shivering flight muscles generating up to 30°C at the core while the outer mantle holds at 9°C. The cluster creeps across stores like a slow tide.',
    ask: 'It is −3°C and {name} is a wooden heartbeat in the snow. Inside, the cluster tightens. Your job now: stillness, stores, silence.',
    choices: [
      { label: 'Do not open her. Listen instead.', desc: 'An ear to the wall: a steady hum is a living, eating cluster. Silence is data too.', fx: 'Cluster undisturbed', apply: { stress: -6 } },
      { label: 'Check the weight by hefting', desc: 'A two-second lift tells you the stores story without breaking the seal.', fx: 'Knowledge · tiny disturbance', apply: { stress: 2 } },
      { label: 'Crack her open "just to peek"', desc: 'Cold air floods in; the cluster contracts in panic and burns precious honey.', fx: 'Cluster harm ++', apply: { storesKg: -1.4, stress: 12 } },
    ],
  },
  {
    term: 'Cluster temperature', def: 'The cluster thermostat is exquisite: core 20–35°C when brood is present, mantle never allowed below ~9°C — colder and bees go torpid and fall. Individual bees rotate: hours outside, minutes inside, warming.',
    ask: 'A January thaw leaks over {name}. Thermometer on the roof reads 6°C. Somewhere inside, mantle bees are 9°C and falling asleep.',
    choices: [
      { label: 'Add insulation, keep her sealed', desc: 'Every degree the box holds is honey the cluster need not burn.', fx: 'Stores saved', apply: { storesKg: 1, stress: -5 } },
      { label: 'Ventilate — warm air must flow', desc: 'Stale air is a myth in winter; bees happily breathe is still air. Heat is the currency.', fx: 'Heat lost', apply: { storesKg: -1, stress: 6 } },
      { label: 'Shade her from the low sun', desc: 'Winter sun can lure bees out to die on snow. Shade is a kindness.', fx: 'Flights prevented', apply: { stress: -3 } },
    ],
  },
  {
    term: 'Cleansing flights', def: 'Healthy bees hold their bowels all winter — no toilet in the hive. On the first mild day (above ~10°C, still air), the whole colony pours out for a cleansing flight: a joyful, streaking evacuation a metre from home.',
    ask: 'One soft afternoon breaks the frost over {name}, and a thousand bees erupt — looping, voiding, alive. The first flight of the year. Witness it.',
    choices: [
      { label: 'Stand back with tea and watch', desc: 'Interfere not. This is the colony exhaling after four months underwater.', fx: 'Wonder · stress down', apply: { stress: -10 } },
      { label: 'Note the spotting on snow', desc: 'Faecal spots tell the winter story: dysentery, nosema, or clean health.', fx: 'Diagnosis · small stress', apply: { stress: 3 } },
      { label: 'Feed a candy board right after', desc: 'They burned calories flying. A top-up as thanks.', fx: 'Stores + · cost', apply: { storesKg: 1.2, honeyKg: -0.5 } },
    ],
  },
  {
    term: 'Starvation vs freezing', def: 'Dead colonies tell two tales: bees with full honeycombs nearby froze beside empty frames — "isolation starvation". Bees head-down in empty cells starved outright. The cluster must always touch food, or it dies rich.',
    ask: 'A cold snap locks {name} down for a week. If the cluster cannot reach the next frame of stores, plenty is no protection.',
    choices: [
      { label: 'Slide fondant in beside the cluster', desc: 'Food at the cluster\'s edge: reachable, reachable, reachable. The golden rule.', fx: 'Stores assured', apply: { storesKg: 2.2, honeyKg: -0.8, stress: -4 } },
      { label: 'Wait for the thaw', desc: 'Clusters move slowly in cold. A week at −5°C can strand them a frame from feast.', fx: 'Isolation risk', apply: { stress: 9 } },
      { label: 'Move frames toward the cluster', desc: 'Rearranged stores in their path. Opening the hive in deep cold is itself a tax.', fx: 'Fix · disturbance', apply: { storesKg: 1, stress: 7 } },
    ],
  },
  {
    term: 'Condensation drip', def: 'The winter enemy is rarely cold — it is wet cold. Moisture condensing above the cluster drips on mantle bees, chilling them below flight muscle temperature. Dry air above a warm cluster is worth more than extra insulation below.',
    ask: 'Ice rings {name}\'s roof vent, and a slow drip ticks above the cluster. Each drop is a tiny executioner falling on warm bees.',
    choices: [
      { label: 'Clear the vent, tilt the roof', desc: 'Let vapour escape; let drips run to the wall, not the bees.', fx: 'Cluster dry · stress down', apply: { stress: -8 } },
      { label: 'Insulate above the cluster hard', desc: 'A warmer ceiling condenses less. Warmth and dryness together.', fx: 'Dry + warm', apply: { storesKg: 0.7, stress: -5 } },
      { label: 'Ignore a single drip', desc: 'Drips multiply. By February the top bars are a waterfall.', fx: 'Damp ++ · stress up', apply: { stress: 10 } },
    ],
  },
  {
    term: 'The broodless window', def: 'For a few winter weeks there is no brood at all — and every varroa mite is riding an adult bee, fully exposed. Oxalic vapour now achieves 95% knockdown. Miss the window and mites shelter in spring brood for another year.',
    ask: 'Midwinter. {name} is broodless — the one moment of the year when every mite can be reached. The vaporiser is in your pocket.',
    choices: [
      { label: 'Vapourise — now, once, properly', desc: 'A puff through the entrance, hive closed, mites dead within days.', fx: 'Varroa −−− · spring secured', apply: { varroaFactor: 0.06, stress: 3 } },
      { label: 'Wait for a milder day', desc: 'The mites will not wait with you; spring brood is coming either way.', fx: 'Window closing', apply: { varroaFactor: 0.5, stress: 6 } },
      { label: 'Skip it — mites were low in autumn', desc: 'Autumn counts lie by spring. Low can become lethal in one brood cycle.', fx: 'Mites ride into spring', apply: { varroa: 1.2, stress: 7 } },
    ],
  },
  {
    term: 'First pollen', def: 'Colonies restart brood on the first willow and hazel pollen — often weeks before flight weather allows a full day out. Short, brave trips by a few foragers can decide whether {name} builds or merely survives.',
    ask: 'Catkins glow along the lane, and {name}\'s first brave foragers return dusted cream. Spring, technically, has begun — underground.',
    choices: [
      { label: 'Leave early pollen frames untouched', desc: 'Every pellet is spring fuel. Resist tidying; the nest is sacred now.', fx: 'Brood restart +', apply: { brood: 1.2, stress: -6 } },
      { label: 'Offer a protein patty alongside', desc: 'Bridge the gap until the meadow wakes. Spring colonies spend recklessly.', fx: 'Brood ++ · cost', apply: { brood: 1.8, storesKg: -0.8 } },
      { label: 'Check for the queen\'s first eggs', desc: 'A peek costs the cluster warmth. A patient keeper waits one week more.', fx: 'Knowledge · chill tax', apply: { brood: 0.5, stress: 6 } },
    ],
  },
  {
    term: 'Harvest & uncapping', def: 'At season\'s end the crop comes off: frames uncapped with a hot knife, spun in the extractor, honey settling clear. What remains in the hive is next year\'s beginning — and the beekeeper\'s true harvest is measured in surviving colonies.',
    ask: 'The supers come off {name} one final time. Some frames are capped gold; some hold the bees\' winter wages. What do you take?',
    choices: [
      { label: 'Take the ripe crop, leave 20 kg', desc: 'The beekeeper\'s tithe: honey beyond the colony\'s needs is yours by right.', fx: 'Harvest +++ · bees fed', apply: { harvest: 0.9, storesKg: 1 } },
      { label: 'Take everything, feed syrup back', desc: 'Maximum cash now; the colony eats sugar all winter. Legal, common, debated.', fx: 'Harvest ++++ · stores risk', apply: { harvest: 1.2, storesKg: -2.5, honeyKg: -1 } },
      { label: 'Leave it all — a year of plenty', desc: 'A full pantry forgives many sins. The bees will build on it in spring.', fx: 'Stores +++ · no cash', apply: { storesKg: 3.5, honeyKg: -2 } },
    ],
  },
];

export const TOTAL_WEEKS = TERMS.length; // 40
