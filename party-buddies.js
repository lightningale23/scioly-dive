// The buddies a Buffer Party player can pick, shared by the page and the server. Players pick by position,
// so add new ones at the end.
export const buddies = [['🧪', 'Beaker'], ['🔭', 'Scope'], ['🧬', 'Helix'], ['🦠', 'Microbe'], ['🌋', 'Magma'],
  ['💎', 'Crystal'], ['🛰️', 'Orbiter'], ['🪂', 'Chute'], ['⚙️', 'Gear'], ['🌿', 'Fern']];
export const buddyNames = buddies.map(([, name]) => name);
// How worked up the flask looks: 0 when a turn begins, 1 (critical) once it could pop, and past that it only gets
// worse. `ready` is how long this turn is safe, which every player could work out for themselves (party-room.js).
export const strainAt = (age, ready) => age < ready ? Math.max(0, age / ready) : 1 + (age - ready) / 8000;
// The points that earn a heart.
export const METER = 300;
// A fresh flask lasts between these many milliseconds.
export const FUSE_MIN = 10000, FUSE_MAX = 30000;
