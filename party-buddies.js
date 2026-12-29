// The buddies a Buffer Party player can pick, shared by the page and the server. Players pick by position,
// so add new ones at the end.
export const buddies = [['🧪', 'Beaker'], ['🔭', 'Scope'], ['🧬', 'Helix'], ['🦠', 'Microbe'], ['🌋', 'Magma'],
  ['💎', 'Crystal'], ['🛰️', 'Orbiter'], ['🪂', 'Chute'], ['⚙️', 'Gear'], ['🌿', 'Fern']];
export const buddyNames = buddies.map(([, name]) => name);
// A fresh flask lasts between these many milliseconds. The page shows them as "can't pop yet" and "any second".
// How worked up the flask looks, in shortest turns: nobody's flask can pop before 1, and CRITICAL and full are
// only for show.
export const CRITICAL = 1.75, GAUGE_FULL = 2.5;
// The points that earn a heart.
export const METER = 300;
export const FUSE_MIN = 10000, FUSE_MAX = 30000;
