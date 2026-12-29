// The buddies a Buffer Party player can pick, shared by the page and the server. Players pick by position,
// so add new ones at the end.
export const buddies = [['🧪', 'Beaker'], ['🔭', 'Scope'], ['🧬', 'Helix'], ['🦠', 'Microbe'], ['🌋', 'Magma'],
  ['💎', 'Crystal'], ['🛰️', 'Orbiter'], ['🪂', 'Chute'], ['⚙️', 'Gear'], ['🌿', 'Fern']];
export const buddyNames = buddies.map(([, name]) => name);
// A fresh flask lasts between these many milliseconds. The page shows them as "can't pop yet" and "any second".
export const FUSE_MIN = 10000, FUSE_MAX = 30000;
