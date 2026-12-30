// Every sound in the game, made on the spot with Web Audio (no audio files): the dive and Buffer Party share
// one set, so a sound means the same thing in both. Three families:
//   - marimba notes going up a C pentatonic scale for a catch. Each rarity tier is one step, so a rarer answer
//     is a longer climb and only a Krillion reaches the top C. In the dive each step sounds as the answer
//     sinks past that tier's line; in the party the same climb is played quickly.
//   - water: drips for every kind of countdown (quicker and higher means more urgent), plips and splashes.
//   - two low falling notes for no, two rising ones for "did you mean", glass for the flask.
// Everything is over in about a second and most of it in a quarter of one. A test checks the lengths.
const C5 = 523.25, STEPS = [C5 * .75, C5, C5 * 1.26, C5 * 1.5, C5 * 2];
const TIERS = [10, 30, 60, 85, 100];
// The step a tier's note is on. 15 ("Too Clever") is unused but still a tier.
export const stepOf = points => Math.max(0, TIERS.filter(tier => tier <= points).length - 1);

// The instruments. Each takes seconds from now (`at`) and a peak level.
function kit(context, out, start) {
  let latest = 0;
  const envelope = (at, length, level, attack) => {
    const gain = context.createGain(), from = start + at;
    gain.gain.setValueAtTime(0, from);
    gain.gain.linearRampToValueAtTime(level, from + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, from + length);
    gain.connect(out);
    latest = Math.max(latest, at + length);
    return gain;
  };
  // A plain tone, sliding to `to` if given.
  function tone(at, hz, length, level, {to, type = 'sine', attack = .004, slide = length} = {}) {
    const wave = context.createOscillator();
    wave.type = type;
    wave.frequency.setValueAtTime(hz, start + at);
    if (to) wave.frequency.exponentialRampToValueAtTime(to, start + at + slide);
    wave.connect(envelope(at, length, level, attack));
    wave.start(start + at); wave.stop(start + at + length + .02);
  }
  // Filtered noise, for water and breaking glass.
  function hiss(at, hz, length, level, {to, type = 'bandpass', q = .8, attack = .008} = {}) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter();
    source.buffer = noiseFor(context);
    filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(hz, start + at);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, start + at + length);
    source.connect(filter); filter.connect(envelope(at, length, level, attack));
    source.start(start + at, Math.random() * .5); source.stop(start + at + length + .02);
  }
  // A marimba bar: the note, and the bar's fourth harmonic dying away at once.
  function bar(at, hz, level = .2, length = .34) {
    tone(at, hz, length, level);
    tone(at, hz * 4, length * .25, level * .28, {attack: .002});
  }
  // A drop hitting water: the pitch of the trapped bubble shoots up as it closes.
  const drip = (at, hz, level = .15, length = .09) => tone(at, hz, length, level, {to: hz * 2.1, slide: length * .7});
  const glass = (at, hz, level = .06, length = .25) => { tone(at, hz, length, level, {attack: .001}); tone(at, hz * 2.76, length * .5, level * .5, {attack: .001}); };
  return {tone, hiss, bar, drip, glass, length: () => latest};
}
let noise = null;
function noiseFor(context) {
  if (noise?.sampleRate === context.sampleRate) return noise;
  noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}
// How each tier's climb ends: a small chord, brighter and longer the rarer it is.
function landing({tone, hiss, bar}, step, at = 0) {
  const note = STEPS[step];
  tone(at, 150 - step * 12, .16 + step * .05, .2 + step * .025, {to: 60}); // the thump of touching down
  bar(at, note, .24, .3 + step * .09);
  if (step >= 1) bar(at + .01, note / 2, .1, .3);
  if (step >= 2) bar(at + .07, note * 1.5, .12, .4);
  if (step >= 3) { bar(at + .14, note * 2, .12, .5); hiss(at, 5200, .5, .022, {to: 9000, q: 1.5, attack: .1}); }
  if (step >= 4) [1.26, 1.5, 2, 2.52, 3].forEach((ratio, i) => bar(at + .21 + i * .075, note * ratio, .11 - i * .012, .5));
}

export const sounds = {
  // ---- Anywhere ----
  tap: ({drip}) => drip(0, 620, .07, .05),
  on: ({bar}) => { bar(0, STEPS[1], .16, .2); bar(.08, STEPS[3], .16, .3); },
  // An answer sent off to be checked: one quiet sonar ping.
  ping: ({tone}) => tone(0, 1180, .22, .055, {attack: .006}),
  no: ({tone}) => { tone(0, 233, .1, .2, {type: 'triangle'}); tone(.1, 175, .16, .22, {type: 'triangle'}); },
  hint: ({bar}) => { bar(0, STEPS[2], .13, .14); bar(.1, STEPS[2] * 1.335, .15, .26); },
  // 3, 2, 1: the same note each time (the owner's request).
  count: ({bar}) => bar(0, STEPS[0], .13, .16),

  // ---- The dive ----
  go: ({bar}) => { bar(0, STEPS[1], .15, .16); bar(.07, STEPS[4], .17, .3); },
  splash: ({tone, hiss, drip}) => {
    tone(0, 130, .25, .28, {to: 48});
    hiss(0, 1700, .5, .2, {to: 320, attack: .012});
    drip(.24, 420, .09); drip(.33, 560, .08); drip(.41, 720, .06);
  },
  swim: ({hiss, drip}) => { hiss(0, 300, .5, .38, {to: 1000, q: .9, attack: .16}); drip(.3, 480, .11); drip(.4, 640, .1); },
  // The last five seconds, climbing a little each time.
  urgent: ({drip, tone}, {left = 5} = {}) => { drip(0, 520 + (5 - left) * 75, .2, .1); if (left <= 2) tone(0, 110, .12, .14); },
  timeup: ({tone, hiss}) => { tone(0, 330, .42, .2, {to: 98, type: 'triangle'}); hiss(.05, 700, .4, .07, {to: 180}); },
  skip: ({tone, hiss}) => { hiss(0, 900, .22, .1, {to: 300, attack: .03}); tone(0, 300, .16, .1, {to: 190}); },
  // The answer drops in; then a step for each tier line it passes; then it lands.
  plip: ({drip, hiss}) => { drip(0, 360, .2, .12); hiss(.03, 1300, .16, .06, {to: 500}); },
  line: ({bar}, {step = 0} = {}) => bar(0, STEPS[step], .13, .22),
  land: (play, {points = 10} = {}) => landing(play, stepOf(points)),
  // Results: the sub breaks the surface, and the medal lands. Better medals play a longer tune.
  surface: ({hiss, drip}) => { hiss(0, 500, .42, .22, {to: 1900, attack: .06}); drip(.22, 560, .1); drip(.32, 760, .08); },
  medal: ({bar, hiss, glass}, {metal = 'ribbon'} = {}) => {
    const rank = ['ribbon', 'bronze', 'silver', 'gold'].indexOf(metal), tune = [[1, 3], [1, 2, 3], [1, 2, 3, 4], [1, 3, 2, 3, 4]][Math.max(0, rank)];
    tune.forEach((step, i) => bar(i * .095, STEPS[step], .19, i === tune.length - 1 ? .6 : .2));
    const end = (tune.length - 1) * .095;
    bar(end, STEPS[tune.at(-1)] * .75, .11, .5); bar(end, STEPS[tune.at(-1)] / 2, .11, .5);
    if (rank >= 2) glass(end + .06, 2093, .04, .4);
    if (rank === 3) { bar(end + .1, STEPS[4] * 1.26, .1, .5); bar(end + .18, STEPS[4] * 1.5, .1, .5); hiss(end, 6000, .55, .025, {to: 9500, attack: .08}); }
  },

  // ---- Buffer Party ----
  // The whole climb at once, up to the answer's tier.
  catch: (play, {points = 10} = {}) => {
    const step = stepOf(points);
    for (let i = 0; i < step; i++) play.bar(i * .055, STEPS[i], .13, .14);
    landing(play, step, step * .055);
  },
  // Nothing else sounds like this one: two bright bells and a knock, as the flask reaches you.
  turn: ({bar, glass, tone}) => { tone(0, 196, .1, .16); bar(0, STEPS[3], .2, .2); glass(.09, STEPS[4], .13, .42); },
  // A new prompt settles on the table, softly, under water: from here on it can be answered.
  settle: ({tone, hiss, drip}) => { tone(0, 118, .26, .28, {to: 58, attack: .012}); hiss(0, 420, .22, .1, {to: 200, attack: .03}); drip(.12, 460, .1); drip(.2, 620, .08); },
  pass: ({hiss}) => hiss(0, 700, .22, .2, {to: 1500, q: 1.4, attack: .07}),
  // Acid dripping into the flask. `heat` is 0 when a turn begins and 1 at its hottest; once the flask can break, every
  // drip fizzes too.
  acid: ({drip, hiss, tone}, {heat = 0, critical = false} = {}) => {
    drip(0, 330 + heat * 430, .14 + heat * .08, .09);
    if (critical) { hiss(.02, 4200, .13, .045, {q: 1.4}); tone(0, 92, .1, .16); }
  },
  // Glass set down, then filling up: the pitch climbs as the air space shrinks.
  refill: ({glass, drip}) => { glass(.24, 1450, .09, .2); for (let i = 0; i < 5; i++) drip(.42 + i * .085, 300 + i * 70, .16, .08); },
  // `loss`: '' for someone else's flask, 'heart' or 'out' for yours.
  pop: ({tone, hiss, glass}, {loss = ''} = {}) => {
    tone(0, 170, .32, .4, {to: 42});
    hiss(0, 2600, .1, .34, {type: 'highpass', attack: .001});
    hiss(.02, 1500, .4, .13, {to: 420});
    [2350, 3120, 2780, 3900, 2100].forEach((hz, i) => glass(.03 + i * .05, hz, .06 - i * .006, .16));
    if (loss) (loss === 'out' ? [392, 311, 233] : [392, 294]).forEach((hz, i, all) => tone(.3 + i * .14, hz, i === all.length - 1 ? .36 : .15, .18, {type: 'triangle'}));
  },
  heart: ({bar}) => { bar(0, STEPS[3], .15, .14); bar(.08, STEPS[4], .15, .14); bar(.16, STEPS[4] * 1.26, .17, .4); },
  // The end of a game, won or watched.
  win: ({bar, hiss, tone}) => {
    [1, 2, 3, 4].forEach((step, i) => bar(i * .08, STEPS[step], .18, .18));
    [1, 1.26, 1.5, 2].forEach((ratio, i) => bar(.36 + i * .012, STEPS[4] * ratio, .13, .75));
    tone(.36, 131, .4, .2); hiss(.36, 6000, .6, .03, {to: 9500, attack: .08});
  },
  end: ({bar}) => { bar(0, STEPS[3], .14, .2); bar(.13, STEPS[2], .14, .2); bar(.26, STEPS[1], .16, .5); },
  chat: ({drip}) => { drip(0, 760, .1, .06); drip(.07, 980, .09, .06); },
  join: ({bar}) => { bar(0, STEPS[1], .11, .12); bar(.07, STEPS[2], .11, .2); },
  leave: ({bar}) => { bar(0, STEPS[2], .09, .12); bar(.07, STEPS[0], .09, .2); },
};

// Puts one sound on a context and returns its length in seconds. Also used by the test, on a stand-in context.
export function render(context, out, name, options, start = context.currentTime) {
  const play = kit(context, out, start);
  sounds[name](play, options);
  return play.length();
}

let context = null, master = null;
function ready() {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 1.1;
    // Several sounds at once (a pop, a catch and a turn) are held down instead of crackling.
    const limit = context.createDynamicsCompressor();
    limit.threshold.value = -9; limit.ratio.value = 8; limit.attack.value = .002; limit.release.value = .12;
    master.connect(limit); limit.connect(context.destination);
  }
  return context;
}
// Browsers keep a page silent until it is tapped or typed on, and iPhones silence it again after a call or a
// switch of apps, so every tap and key wakes it. Call once.
export function wakeSound(enabled) {
  const wake = () => { if (enabled()) try { if (ready().state !== 'running') context.resume().catch(() => {}); } catch {} };
  for (const type of ['pointerup', 'keydown']) addEventListener(type, wake, {capture: true, passive: true});
}
// `volume` scales the sound (someone else's turn is quieter than yours) and `delay` is in seconds.
export function playSound(name, {volume = 1, delay = 0, ...options} = {}) {
  try {
    ready();
    const go = () => {
      const gain = context.createGain();
      gain.gain.value = volume;
      gain.connect(master);
      const length = render(context, gain, name, options, context.currentTime + .005 + delay);
      setTimeout(() => gain.disconnect(), (length + delay + .3) * 1000);
    };
    if (context.state === 'running') return go();
    // Still silent: play it if the page wakes right away, but never let sounds pile up for later.
    const asked = performance.now();
    context.resume().then(() => { if (performance.now() - asked < 200) go(); }).catch(() => {});
  } catch {}
}
