// Buffer Party's flask: a bicarbonate buffer being used up by hydrochloric acid, in pixels. Each drop of acid
// turns one HCO₃⁻ into CO₂ and water (HCO₃⁻ + H⁺ → CO₂ + H₂O), so the blue ions disappear, the fizz builds and
// the pH barely moves until the last of them is gone. Then loose H⁺ piles up, the pH crashes and it foams over.
// A right answer pours in base, which undoes it: OH⁻ takes up the loose H⁺ and turns the CO₂ back into HCO₃⁻.
// Everything follows this turn's strain (strainAt in party-buddies.js), never the hidden timer.

export const FLASK_W = 72, FLASK_H = 64, IONS = 14;
// How long the flask takes to break after a pop, in milliseconds.
export const BREAKING = 1300;
// How long the base takes to mend it after an answer.
export const MENDING = 1000;
// How long a new flask takes to land and fill with buffer after a pop.
export const REFILLING = 1300;
const PKA = 6.35;

// Acid added so far, in drops: IONS of them use up the buffer, which happens at strain 1.
export const drops = strain => Math.max(0, strain) * IONS;
// Henderson–Hasselbalch while there is buffer left, then a crash as acid piles up with nothing to hold it.
export function acidity(strain) {
  const used = Math.max(0, strain);
  if (used < 1) return Math.min(8.3, PKA + Math.log10((1 - used + .004) / (used + .008)));
  return Math.max(1.5, PKA + Math.log10(.004) - (used - 1) * 14);
}
// Universal indicator, by pH.
const INDICATOR = [[2, [255, 59, 84]], [4, [255, 106, 61]], [5, [255, 154, 61]], [5.8, [255, 205, 61]], [6.4, [214, 222, 74]], [7, [98, 212, 98]], [8.3, [45, 196, 178]]];
export function indicator(pH) {
  const next = INDICATOR.findIndex(([at]) => at >= pH);
  if (next < 1) return `rgb(${INDICATOR.at(next).slice(1)[0].join()})`;
  const [a, from] = INDICATOR[next - 1], [b, to] = INDICATOR[next], mix = (pH - a) / (b - a);
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * mix)).join()})`;
}

const MID = 36, LIP = 12, SHOULDER = 28, BASE = 60;
// Half the inside width of the flask at a height.
const half = y => y < SHOULDER ? 6 : 6 + Math.round((y - SHOULDER) * 17 / (BASE - SHOULDER));
const GLASS = '#d8ecf7', FOAM = '#f4fbff', ACID = '#ff4d6d', BASIC = '#2f6bff';
// A steady pseudo-random number from 0 to 1.
const noise = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const HCL = ['.......#', '#.#.##.#', '#.#.#..#', '###.#..#', '#.#.#..#', '#.#.##.#'];
const OH = ['...........', '###.#.#....', '#.#.#.#.###', '#.#.###....', '#.#.#.#....', '###.#.#....'];

function ion(box, x, y, plus) {
  // H⁺ is darker than the acid it floats in.
  box(x - 2, y - 2, 5, 5, plus ? '#a3123f' : BASIC);
  box(x - 1, y, 3, 1, '#fff');
  if (plus) box(x, y - 1, 1, 3, '#fff');
}
// The acid bottle, lying on its side over the mouth of the flask; `flip` puts it on the left.
function bottle(box, flip, left, lift, [label, fill] = [HCL, ACID]) {
  const at = (x, y, w, h, color) => box(flip ? FLASK_W - x - w : x, y - lift, w, h, color);
  at(46, 1, 22, 12, GLASS); at(47, 2, 20, 10, '#1a2c46');
  const full = Math.max(1, Math.round(left * 9)); at(47, 12 - full, 20, full, fill);
  at(42, 4, 5, 7, GLASS); at(42, 5, 5, 5, fill); at(38, 6, 4, 4, GLASS); at(38, 8, 3, 2, fill);
  at(51, 3, 12, 7, '#f4fbff');
  // The label reads the right way round on either side.
  label.forEach((row, y) => [...row].forEach((cell, x) => { if (cell === '#') box((flip ? FLASK_W - 63 : 51) + 2 + x, 3 + y - lift, 1, 1, '#0b1526'); }));
}

// Draws the flask. `strain` is how far gone the buffer is, `time` a running clock in milliseconds, `moving`
// is off for reduced motion, and `broken` (0 to 1) plays the break after a pop, `base` (0 to 1)
// the mending after an answer, `refill` (0 to 1) a
// new flask being filled.
export function drawFlask(g, {strain, time, moving, flip, broken = null, base = null, refill = null}) {
  const box = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), w, h); };
  g.clearRect(0, 0, FLASK_W, FLASK_H);
  if (broken != null && (broken > .38 || !moving)) {
    // The mess clears away just before the next flask comes.
    g.globalAlpha = moving ? Math.min(1, (1 - broken) / .15) : 1;
    spill(box, moving ? (broken - .38) / .62 : 1);
    g.globalAlpha = 1;
    return;
  }
  // A new flask lands empty, then fills from the bottom.
  const filled = refill == null ? 1 : Math.min(1, Math.max(0, (refill - .3) / .5));
  const pour = broken == null ? 0 : broken / .38;
  const added = pour ? IONS * (1.2 + pour) : drops(strain), landed = Math.floor(added), part = added - landed;
  const over = Math.max(0, added / IONS - 1), color = indicator(pour ? 2 : acidity(strain));
  // The liquid rises a little with the acid, and the foam on it with the CO₂.
  const surface = Math.round(BASE - (BASE - 40 + Math.min(5, added / IONS * 3)) * filled), fizz = Math.min(1, added / IONS);
  const foam = filled < 1 ? 0 : Math.round(pour ? surface - LIP + 4 : 1 + fizz * 9 + Math.min(1, over * 2.4) * (surface - LIP - 8));
  for (let y = LIP; y < BASE; y++) {
    const w = half(y);
    box(MID - w, y, w * 2, 1, y >= surface ? color : '#0b1a2ccc');
    if (y >= surface - foam && y < surface) for (let x = -w; x < w; x++) box(MID + x, y, 1, 1, noise(x * 3 + y * 17 + (moving ? Math.floor(time / 160) : 0)) > .28 ? FOAM : color);
  }
  // CO₂ bubbles, more of them as the acid goes in.
  for (let i = 0, count = filled < 1 ? 0 : Math.round(fizz * 12 + Math.min(1, over) * 10); i < count; i++) {
    const rise = moving ? (time / (900 + noise(i) * 700) + noise(i + 40)) % 1 : noise(i + 40), y = BASE - 3 - rise * (BASE - 4 - surface);
    const x = MID + (noise(i + 80) * 2 - 1) * (half(y) - 3), size = noise(i + 7) > .6 ? 3 : 2;
    box(x, y, size, size, FOAM);
    if (size === 3) box(x + 1, y + 1, 1, 1, color);
  }
  const place = i => {
    const row = i < 6 ? 0 : i < 11 ? 1 : 2, column = row === 0 ? i : row === 1 ? i - 6 : i - 11, many = [6, 5, 3][row];
    const sway = moving ? [Math.sin(time / 520 + i * 2.1), Math.cos(time / 610 + i * 1.7)] : [0, 0];
    return [MID + (column - (many - 1) / 2) * 7 + sway[0], 56 - row * 6 + sway[1]];
  };
  // HCO₃⁻ that is left; each drop takes the next one, from the top down.
  for (let i = 0; i < Math.min(IONS - landed, Math.floor(filled * IONS)); i++) ion(box, ...place(i), false);
  // With the buffer gone, H⁺ stays loose.
  for (let i = 0; i < Math.min(IONS, landed - IONS); i++) ion(box, ...place(i), true);
  // The drop on its way: out of the bottle, down the neck, onto an ion.
  if (refill != null) { if (filled > 0 && filled < 1) box(MID - 2, LIP - 3, 4, surface - LIP + 3, color); }
  else if (pour) box(MID - 2, LIP - 3, 4, surface - LIP + 3, ACID);
  else if (base != null) {
    // Base: a blue stream, breaking into OH⁻ as it ends.
    if (base < .55) box(MID - 2, LIP - 3, 4, surface - LIP + 3 + base * 18, BASIC);
    for (let i = 0; i < 6; i++) {
      const fall = Math.min(1, Math.max(0, base * 1.7 - i * .12)), side = (noise(i + 11) * 2 - 1) * 15 * fall;
      if (fall > 0 && fall < 1) { box(MID + side - 1, LIP + fall * 38, 3, 3, '#fff'); box(MID + side, LIP + 1 + fall * 38, 1, 1, BASIC); }
    }
  } else if (strain > 0 && moving) {
    const spout = [MID, LIP - 3], target = place(landed < IONS ? IONS - 1 - landed : Math.min(IONS - 1, landed - IONS)), fall = Math.max(0, (part - .35) / .65);
    if (part < .35) box(spout[0] - 1, spout[1], 2, 1 + Math.round(part * 6), ACID);
    else ion(box, spout[0] + (target[0] - spout[0]) * Math.max(0, fall * 2 - 1), spout[1] + (target[1] - spout[1]) * fall * fall, true);
  }
  // The glass.
  for (let y = LIP; y < BASE; y++) { const w = half(y); box(MID - w - 2, y, 2, 1, GLASS); box(MID + w, y, 2, 1, GLASS); }
  box(MID - 9, LIP - 1, 4, 3, GLASS); box(MID + 5, LIP - 1, 4, 3, GLASS); box(MID - 25, BASE, 50, 2, GLASS);
  // Foam over the lip once the buffer has had it.
  const spilled = pour ? 1 : Math.min(1, Math.max(0, over - .12) * 3.2);
  if (spilled) for (let i = 0; i < 26 * spilled; i++) {
    const side = i % 2 ? 1 : -1, down = noise(i + 3) * 24 * spilled + (moving ? Math.sin(time / 200 + i) : 0), y = LIP - 3 + down;
    box(MID + side * (i % 5 ? half(y) + 2 + noise(i) * 3 : noise(i) * 6) - 1, i % 5 ? y : LIP - 2 - noise(i) * 3, 3, 3, i % 4 ? FOAM : color);
  }
  if (refill != null) {
    // The bottle of buffer comes down, pours and lifts away. Its label is the ion inside.
    const lift = Math.round(Math.max(0, .3 - refill, refill - .82) * 110);
    bottle(box, flip, 1 - filled * .8, lift, [[], color]);
    return ion(box, flip ? FLASK_W - 58 : 57, 6 - lift, false);
  }
  if (base != null) return bottle(box, flip, 1 - base * .7, Math.round(Math.max(0, base - .8) * 60), [OH, BASIC]);
  bottle(box, flip, 1 - Math.min(.85, added / IONS * .5), 0);
}

// The end: glass flies apart and the acid runs out over the table.
function spill(box, p) {
  const out = 1 - (1 - p) ** 3, wide = Math.round(16 + 19 * out), color = indicator(2);
  box(MID - wide, BASE - 2, wide * 2, 3, color); box(MID - wide + 4, BASE - 4, wide * 2 - 8, 2, color); box(MID - wide + 3, BASE + 1, wide * 2 - 6, 2, color);
  // What is left of the flask: a jagged base.
  for (let x = -23; x < 23; x++) { const tall = Math.round(3 + noise(Math.floor(x / 3)) * 8 * (Math.abs(x) / 23)); box(MID + x, BASE - tall, 1, tall, Math.abs(x) > 20 ? GLASS : color); }
  box(MID - 25, BASE, 50, 2, GLASS);
  for (let i = 0; i < 16; i++) {
    const angle = Math.PI * (1.08 + .84 * noise(i)), far = (14 + noise(i + 20) * 26) * out, size = 2 + Math.floor(noise(i + 60) * 3);
    box(MID + Math.cos(angle) * far, Math.min(BASE - 2, 38 + Math.sin(angle) * far + 44 * p * p), size, i % 3 ? size : 1, i % 4 ? GLASS : color);
  }
  for (let i = 0; i < 5; i++) ion(box, MID + (i - 2) * wide * .4, BASE - 3 - (1 - p) * noise(i + 5) * 24, true);
  for (let i = 0; i < 9; i++) box(MID + (noise(i + 30) * 2 - 1) * wide * .85, BASE - 5 - noise(i + 31) * 3, 2, 2, FOAM);
}
