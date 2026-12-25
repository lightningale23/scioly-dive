// When Krillions are re-picked while a Daily is live, that Daily keeps its old ones until it ends, so
// everyone who dives that day plays the same answers. Each entry lists the old Krillions of one Daily (by
// day number); afterwards the picks in krillion-locks.js apply. Entries for past days do nothing.
export const krillionHolds = {
  // 2026-12-25: every Krillion was re-picked while this Daily was live
  20812: {
    "Name a sedimentary rock or a depositional environment where one forms.": "radiolarite",
    "Name a scientist or inventor known for work on heat, temperature, or heat engines.": "Pierre Prévost",
    "Name a kind of RNA, or a feature or chemical change found on an RNA molecule.": "queuosine",
    "Name a CAD program or a 3D model file format.": "ACIS",
    "Name an organism, toxin, or illness from harmful algal blooms.": "Ostreopsis",
    "Name a part of the digestive tract, an accessory organ, or a digestive enzyme or hormone.": "enteropeptidase",
    "Name a flip-flop, counter, or timing term from sequential logic.": "dynamic hazard",
  },
};
