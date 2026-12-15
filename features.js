// While answer lists are being filled in, the site offers only the Daily Dive.
// Set to false to bring back Unlimited, Archive, Themed Packs and the Puffer Party preview.
export const dailyOnly = true;
export const modeAllowed = mode => !dailyOnly || mode === 'Daily';

// AI judging for answers that aren't in a prompt's list (api/judge.js on Vercel). Leave empty to turn it
// off: unlisted answers are then simply not accepted. Example: 'https://sciokrillion.com/api/judge'.
export const judgeUrl = 'https://sciokrillion.com/api/judge';

// Trial events (not yet official Division C events) are left out of every dive for now.
export const pausedEvents = ['Code Craze', 'Hydraulics', 'Junkyard Challenge'];

// Hand-picked Dailies, keyed by day number (days since 1970-01-01). From 20786 on, Daily N runs
// midnight to midnight Pacific time on the date before N (see daily-clock.js), so the date comments
// below name each Daily's day number, one day after it is played: seven [event, prompt]
// pairs in round order. Every prompt must exist in the catalog; test/catalog.test.js checks this.
export const featuredDailies = {
  // 2026-11-27: specialist prompts drawn from the 2027 rules.
  20784: [
    ['Rocks & Minerals', 'Name a rock or mineral on the 2027 National Rocks and Minerals List.'],
    ['Circuit Lab', 'Name a digital logic gate, circuit, or concept.'],
    ['Anatomy & Physiology', 'Name a disease or disorder of the respiratory, digestive, or immune system.'],
    ['Chemistry Lab', 'Name a concept, law, or quantity from gas behavior or reaction kinetics.'],
    ['Designer Genes', 'Name an enzyme, technique, or molecule used in molecular genetics.'],
    ['Astronomy', 'Name a type of star, stellar remnant, or stellar explosion.'],
    ['Disease Detectives', 'Name an epidemiology term, measure, or study design.'],
  ],
  // 2026-11-28
  20785: [
    ["Astronomy","Name an object or galactic feature from the 2027 Astronomy rules."],
    ["Forensics","Name a substance, material, or technique from the Forensics rules."],
    ["Boomilever","Name a structural concept or rule term from Boomilever."],
    ["Chemistry Lab","Name an ion you are expected to know for Chemistry Lab."],
    ["Dynamic Planet","Name a freshwater landform, process, or feature from the study of rivers, lakes, and groundwater."],
    ["Wright Stuff","Name a part, trim adjustment, or rule term for a rubber-powered free-flight plane."],
    ["Designer Genes","Name a term from Mendelian, population, or evolutionary genetics."],
  ],
  // 2026-11-29
  20786: [
    ["Anatomy & Physiology","Name a cell, organ, or molecule of the human immune system."],
    ["Remote Sensing","Name a satellite, instrument, or concept from the Remote Sensing rules."],
    ["Electric Vehicle","Name a component, measurement, or rule term from the Electric Vehicle event."],
    ["Codebusters","Name a cipher, code type, or cryptanalysis technique from Codebusters."],
    ["Botany","Name a plant tissue, structure, or process a botanist studies."],
    ["Thermodynamics","Name a thermodynamics law, process, quantity, or scientist from the rules."],
    ["Rocks & Minerals","Name a mineral habit, physical property, or rock texture from the Rocks and Minerals rules."],
  ],
  // 2026-11-30
  20787: [
    ["Circuit Lab","Name a DC circuit idea, component, or pioneer from Circuit Lab."],
    ["Water Quality","Name a coral reef organism, water test, or marine ecology term from Water Quality."],
    ["Engineering CAD","Name an Onshape feature, CAD tool, or engineering-drawing term."],
    ["Disease Detectives","Name a strategy to control or prevent disease in a population."],
    ["Mission Possible","Name an action, machine, or rule term from Mission Possible."],
    ["Protein Modeling","Name an amino acid, structural feature, or influenza term from Protein Modeling."],
    ["Botany","Name a plant disease, pest, or nutrient deficiency."],
  ],
  // 2026-12-01
  20788: [
    ["Experimental Design","Name a part of an experiment or report scored on the Experimental Design checklist."],
    ["Hovercraft","Name a physics concept, part, or rule term from the Hovercraft event."],
    ["Ping Pong Parachute","Name a part, measurement, or rule term from Ping Pong Parachute."],
    ["Remote Sensing","Name a part of the electromagnetic spectrum, a sensor band, or a spectral index."],
    ["Thermodynamics","Name a material or design feature for a heat-collecting device."],
    ["Water Quality","Name a water treatment step or water pollutant."],
    ["Boomilever","Name a wood, adhesive, or joint used to build a Boomilever."],
  ],
  // 2026-12-02 (planned by scripts/plan-dailies.mjs)
  20789: [
    ["Codebusters","Name a clue, technique, or term used to solve a Codebusters cipher by hand."],
    ["Forensics","Name a test, reagent, or clue used to identify a powder, hair, fiber, or plastic in Forensics."],
    ["Electric Vehicle","Name a microcontroller, sensor, or programming concept used to control a vehicle."],
    ["Astronomy","Name an observatory, telescope, or detector used for multi-wavelength or multi-messenger astronomy."],
    ["Anatomy & Physiology","Name a part of the digestive tract, an accessory organ, or a digestive enzyme or hormone."],
    ["Wright Stuff","Name a material, tool, or part used to build or fly a rubber-powered model plane."],
    ["Designer Genes","Name a stage, structure, or factor in transcription or translation."],
  ],
  // 2026-12-03 (planned by scripts/plan-dailies.mjs)
  20790: [
    ["Protein Modeling","Name a step of influenza infection, a part of the virus, or part of the immune response to it."],
    ["Dynamic Planet","Name a freshwater landform, process, or feature from the study of rivers, lakes, and groundwater."],
    ["Circuit Lab","Name a digital logic gate, circuit, or concept."],
    ["Botany","Name a plant hormone, pigment, or biochemical a botanist studies."],
    ["Mission Possible","Name a simple machine, mechanical-advantage term, or form of energy a Mission Possible device could use."],
    ["Rocks & Minerals","Name a mineral mined as an ore of a metal."],
    ["Chemistry Lab","Name an element or compound that is a gas at room temperature (25 °C) and 1 atm."],
  ],
  // 2026-12-04 (planned by scripts/plan-dailies.mjs)
  20791: [
    ["Engineering CAD","Name a fastener, or a hole or slot machined to hold one, that you could model in CAD."],
    ["Forensics","Name a substance, material, or technique from the Forensics rules."],
    ["Experimental Design","Name a statistic, graph type, or data-analysis term used in an Experimental Design report."],
    ["Remote Sensing","Name an Earth-observing satellite, satellite series, or onboard sensor."],
    ["Disease Detectives","Name an epidemiology term, measure, or study design."],
    ["Thermodynamics","Name a scientist or inventor known for work on heat, temperature, or heat engines."],
    ["Ping Pong Parachute","Name a kind of parachute or recovery system, or a part of one."],
  ],
  // 2026-12-05 (planned by scripts/plan-dailies.mjs)
  20792: [
    ["Protein Modeling","Name an amino acid, structural feature, or influenza term from Protein Modeling."],
    ["Electric Vehicle","Name a part of an Electric Vehicle’s drivetrain, from the battery to the wheels."],
    ["Codebusters","Name a person famous for making or breaking ciphers."],
    ["Disease Detectives","Name a strategy to control or prevent disease in a population."],
    ["Water Quality","Name an estuary or marine-ecology concept from Water Quality Part I."],
    ["Hovercraft","Name a physics equation, unit, or quantity used to plan or score a hovercraft run."],
    ["Wright Stuff","Name an aerodynamics or stability term that explains how a rubber-powered plane flies."],
  ],
  // 2026-12-06 (planned by scripts/plan-dailies.mjs)
  20793: [
    ["Boomilever","Name a truss or beam design a Boomilever builder could borrow from bridge and building engineering."],
    ["Circuit Lab","Name a component that has its own symbol on a circuit schematic."],
    ["Experimental Design","Name a part of an experiment or report scored on the Experimental Design checklist."],
    ["Dynamic Planet","Name a type of lake or pond that a limnologist would recognize."],
    ["Forensics","Name a natural or synthetic textile fiber that could turn up as trace evidence."],
    ["Mission Possible","Name a gear, linkage, or mechanism that turns one kind of motion into another."],
    ["Anatomy & Physiology","Name a disease or disorder of the respiratory, digestive, or immune system."],
  ],
  // 2026-12-07 (planned by scripts/plan-dailies.mjs)
  20794: [
    ["Protein Modeling","Name a lab method or software tool used to determine or display a protein’s 3D structure."],
    ["Engineering CAD","Name a view, line type, or annotation on an engineering drawing."],
    ["Experimental Design","Name a measuring tool an Experimental Design team could use to collect quantitative data."],
    ["Disease Detectives","Name a pathogen (virus, bacterium, parasite, fungus, or prion) that causes human disease."],
    ["Rocks & Minerals","Name a rock or mineral on the 2027 National Rocks and Minerals List."],
    ["Hovercraft","Name a physics concept, part, or rule term from the Hovercraft event."],
    ["Ping Pong Parachute","Name a design parameter, flight measurement, or physics term for a Ping Pong Parachute rocket."],
  ],
  // 2026-12-08 (planned by scripts/plan-dailies.mjs)
  20795: [
    ["Botany","Name a botanist or plant scientist famous for a discovery about how plants live, grow, or are classified."],
    ["Thermodynamics","Name an engine, refrigerator, or thermodynamic cycle that turns heat into work or moves heat around."],
    ["Remote Sensing","Name a term from Earth’s energy balance or a climate feedback."],
    ["Codebusters","Name a cipher, code type, or cryptanalysis technique from Codebusters."],
    ["Electric Vehicle","Name a physics quantity or law you use to make an Electric Vehicle stop on target."],
    ["Chemistry Lab","Name a piece of glassware or equipment in a chemistry lab."],
    ["Designer Genes","Name an enzyme, technique, or molecule used in molecular genetics."],
  ],
  // 2026-12-09 (planned by scripts/plan-dailies.mjs)
  20796: [
    ["Dynamic Planet","Name a way people change, use, or protect rivers and groundwater."],
    ["Boomilever","Name a structural concept or rule term from Boomilever."],
    ["Forensics","Name a lab technique or instrument a forensic scientist uses to analyze evidence."],
    ["Mission Possible","Name a switch, sensor, or electromechanical part that could trigger the next step in a Mission Possible device."],
    ["Thermodynamics","Name a material or design feature for a heat-collecting device."],
    ["Astronomy","Name a spectral class, spectral line, or law used to read the spectrum of a star."],
    ["Anatomy & Physiology","Name a structure of the respiratory tract or lungs."],
  ],
  // 2026-12-10 (planned by scripts/plan-dailies.mjs)
  20797: [
    ["Protein Modeling","Name a protein secondary structure, motif, domain, or fold."],
    ["Water Quality","Name a coral reef organism, water test, or marine ecology term from Water Quality."],
    ["Experimental Design","Name a source of experimental error or bias, or a way to reduce it."],
    ["Disease Detectives","Name an animal that carries, spreads, or harbors a disease that infects people."],
    ["Circuit Lab","Name a DC circuit idea, component, or pioneer from Circuit Lab."],
    ["Engineering CAD","Name a sketch constraint or assembly mate in a CAD program."],
    ["Rocks & Minerals","Name a gemstone or a named gem variety."],
  ],
  // 2026-12-11 (planned by scripts/plan-dailies.mjs)
  20798: [
    ["Botany","Name a plant that a medicine or drug comes from."],
    ["Chemistry Lab","Name a type of chemical reaction or a classic reaction demonstration."],
    ["Remote Sensing","Name a term for the resolution, orbit, or processing of a satellite image."],
    ["Codebusters","Name a famous cipher machine, code, or encrypted message from history."],
    ["Engineering CAD","Name an Onshape feature, CAD tool, or engineering-drawing term."],
    ["Hovercraft","Name a physics equation, unit, or quantity used to plan or score a hovercraft run."],
    ["Designer Genes","Name a kind of DNA mutation or DNA damage, or a way a cell repairs it."],
  ],
  // 2026-12-12 (planned by scripts/plan-dailies.mjs)
  20799: [
    ["Dynamic Planet","Name a process or store in the hydrologic cycle."],
    ["Forensics","Name a fingerprint pattern, ridge detail, or technique for finding, lifting, or classifying prints."],
    ["Anatomy & Physiology","Name a term from the physiology of breathing, from spirometry to gas exchange."],
    ["Boomilever","Name a wood, adhesive, or joint used to build a Boomilever."],
    ["Thermodynamics","Name a kind of thermometer or temperature sensor."],
    ["Astronomy","Name an astronomer famous for a discovery about stars, galaxies, or the universe."],
    ["Designer Genes","Name a term from Mendelian, population, or evolutionary genetics."],
  ],
  // 2026-12-13 (planned by scripts/plan-dailies.mjs)
  20800: [
    ["Engineering CAD","Name a manufacturing process that could make a part you modeled in CAD."],
    ["Water Quality","Name a kind of plankton or a term from plankton ecology."],
    ["Disease Detectives","Name a type of bias or error that can distort an epidemiologic study."],
    ["Rocks & Minerals","Name a metamorphic rock, metamorphic facies, or index mineral."],
    ["Designer Genes","Name a stage, structure, or factor in transcription or translation."],
    ["Circuit Lab","Name a battery, cell, or other device that generates or stores electrical energy."],
    ["Boomilever","Name a truss or beam design a Boomilever builder could borrow from bridge and building engineering."],
  ],
  // 2026-12-14 (planned by scripts/plan-dailies.mjs)
  20801: [
    ["Remote Sensing","Name a satellite, instrument, or concept from the Remote Sensing rules."],
    ["Wright Stuff","Name a part, trim adjustment, or rule term for a rubber-powered free-flight plane."],
    ["Chemistry Lab","Name a concept, law, or quantity from gas behavior or reaction kinetics."],
    ["Dynamic Planet","Name a karst or groundwater feature, or something you could read from a topographic map, well, or hydrograph."],
    ["Designer Genes","Name a model organism or a landmark experiment or discovery in genetics."],
    ["Hovercraft","Name a fluid-flow or pressure idea behind how a hovercraft’s fans and air cushion work."],
    ["Boomilever","Name a way a wooden structure fails under load, or a defect that weakens wood."],
  ],
  // 2026-12-15 (planned by scripts/plan-dailies.mjs)
  20802: [
    ["Ping Pong Parachute","Name a material you could use for a ping pong ball parachute’s canopy, lines, or tape."],
    ["Forensics","Name a test, reagent, or clue used to identify a powder, hair, fiber, or plastic in Forensics."],
    ["Protein Modeling","Name an influenza subtype, lineage, named strain, or flu pandemic."],
    ["Engineering CAD","Name a fastener, or a hole or slot machined to hold one, that you could model in CAD."],
    ["Astronomy","Name a variable star type or a standard candle astronomers use to measure distance."],
    ["Anatomy & Physiology","Name a cell, structure, or product of the liver or pancreas."],
    ["Thermodynamics","Name a phase change, phase-diagram feature, or state of matter."],
  ],
  // 2026-12-16 (planned by scripts/plan-dailies.mjs)
  20803: [
    ["Water Quality","Name a threat or disease that damages coral reefs."],
    ["Botany","Name a plant people grow or gather for fiber, rubber, dye, wax, or resin."],
    ["Chemistry Lab","Name an ion you are expected to know for Chemistry Lab."],
    ["Wright Stuff","Name a material, tool, or part used to build or fly a rubber-powered model plane."],
    ["Rocks & Minerals","Name an igneous rock, igneous texture, or igneous rock body."],
    ["Disease Detectives","Name a person who shaped the history of epidemiology or public health."],
    ["Circuit Lab","Name an electrical hazard or a device that protects people from one."],
  ],
  // 2026-12-17 (planned by scripts/plan-dailies.mjs)
  20804: [
    ["Engineering CAD","Name a view, line type, or annotation on an engineering drawing."],
    ["Remote Sensing","Name a cloud type or a precipitation feature seen in satellite or radar imagery."],
    ["Designer Genes","Name a chromosomal or single-gene disorder that a karyotype or pedigree could reveal."],
    ["Dynamic Planet","Name an instrument, method, or graph a hydrologist uses to measure streams or groundwater."],
    ["Anatomy & Physiology","Name a cell, organ, or molecule of the human immune system."],
    ["Boomilever","Name a tool you could use to cut, shape, measure, or glue wood for a Boomilever."],
    ["Hovercraft","Name a material you could build a hovercraft’s hull, frame, or air skirt from."],
  ],
  // 2026-12-18 (planned by scripts/plan-dailies.mjs)
  20805: [
    ["Forensics","Name an insect, life stage, or decomposition clue used to estimate time of death."],
    ["Botany","Name a plant tissue, structure, or process a botanist studies."],
    ["Rocks & Minerals","Name a mineral habit, physical property, or rock texture from the Rocks and Minerals rules."],
    ["Wright Stuff","Name a measurement or setting a Wright Stuff team could record in its flight log."],
    ["Chemistry Lab","Name a catalyst used in a lab, a factory, or a living cell."],
    ["Astronomy","Name a galaxy type, Hubble class, or part of a galaxy’s structure."],
    ["Disease Detectives","Name a famous outbreak, epidemic, or poisoning from the history of public health."],
  ],
  // 2026-12-19 (planned by scripts/plan-dailies.mjs)
  20806: [
    ["Engineering CAD","Name an engineering material you could assign to a part in Onshape."],
    ["Designer Genes","Name a regulatory element or mechanism that switches a gene on or off."],
    ["Circuit Lab","Name an op-amp or transistor circuit, or a term for how one works."],
    ["Water Quality","Name a tool, test, or unit used to measure water quality."],
    ["Anatomy & Physiology","Name a test or treatment doctors use for a respiratory or digestive disease."],
    ["Boomilever","Name a structural concept or rule term from Boomilever."],
    ["Thermodynamics","Name a thermodynamics law, process, quantity, or scientist from the rules."],
  ],
  // 2026-12-20 (planned by scripts/plan-dailies.mjs)
  20807: [
    ["Botany","Name a flowering plant family, by its scientific or common family name."],
    ["Mission Possible","Name an action, machine, or rule term from Mission Possible."],
    ["Rocks & Minerals","Name a mineral or rock used in building, farming, or industry (not as a metal ore)."],
    ["Chemistry Lab","Name a gas that warms the climate or destroys stratospheric ozone."],
    ["Dynamic Planet","Name a sedimentary structure or deposit that records how water flowed or stood long ago."],
    ["Electric Vehicle","Name a component, measurement, or rule term from the Electric Vehicle event."],
    ["Anatomy & Physiology","Name a cytokine, interferon, or immune signaling pathway."],
  ],
  // 2026-12-21 (planned by scripts/plan-dailies.mjs)
  20808: [
    ["Water Quality","Name an emerging contaminant turning up in rivers, lakes, or the ocean."],
    ["Botany","Name a part of a flower or a type of inflorescence."],
    ["Boomilever","Name a kind of wood a Boomilever builder might choose for its weight or strength."],
    ["Forensics","Name a substance, material, or technique from the Forensics rules."],
    ["Astronomy","Name a type of star, stellar remnant, or stellar explosion."],
    ["Designer Genes","Name a term for building or reading a phylogenetic tree."],
    ["Ping Pong Parachute","Name a part, measurement, or rule term from Ping Pong Parachute."],
  ],
  // 2026-12-22 (planned by scripts/plan-dailies.mjs)
  20809: [
    ["Protein Modeling","Name a step of influenza infection, a part of the virus, or part of the immune response to it."],
    ["Circuit Lab","Name a digital logic gate, circuit, or concept."],
    ["Remote Sensing","Name a part of the electromagnetic spectrum, a sensor band, or a spectral index."],
    ["Wright Stuff","Name an aerodynamics or stability term that explains how a rubber-powered plane flies."],
    ["Codebusters","Name a clue, technique, or term used to solve a Codebusters cipher by hand."],
    ["Disease Detectives","Name an epidemiology term, measure, or study design."],
    ["Thermodynamics","Name a scientist or inventor known for work on heat, temperature, or heat engines."],
  ],
  // 2026-12-23 (planned by scripts/plan-dailies.mjs)
  20810: [
    ["Mission Possible","Name a simple machine, mechanical-advantage term, or form of energy a Mission Possible device could use."],
    ["Dynamic Planet","Name a freshwater landform, process, or feature from the study of rivers, lakes, and groundwater."],
    ["Experimental Design","Name a statistic, graph type, or data-analysis term used in an Experimental Design report."],
    ["Chemistry Lab","Name an element or compound that is a gas at room temperature (25 °C) and 1 atm."],
    ["Electric Vehicle","Name a microcontroller, sensor, or programming concept used to control a vehicle."],
    ["Anatomy & Physiology","Name a part of the digestive tract, an accessory organ, or a digestive enzyme or hormone."],
    ["Rocks & Minerals","Name a mineral mined as an ore of a metal."],
  ],
  // 2026-12-24 (planned by scripts/plan-dailies.mjs)
  20811: [
    ["Designer Genes","Name an enzyme, technique, or molecule used in molecular genetics."],
    ["Water Quality","Name a water treatment step or water pollutant."],
    ["Forensics","Name a natural or synthetic textile fiber that could turn up as trace evidence."],
    ["Botany","Name a plant disease, pest, or nutrient deficiency."],
    ["Astronomy","Name an object or galactic feature from the 2027 Astronomy rules."],
    ["Hovercraft","Name a physics concept, part, or rule term from the Hovercraft event."],
    ["Ping Pong Parachute","Name a kind of parachute or recovery system, or a part of one."],
  ],
  // 2026-12-25 (planned by scripts/plan-dailies.mjs)
  20812: [
    ["Thermodynamics","Name an engine, refrigerator, or thermodynamic cycle that turns heat into work or moves heat around."],
    ["Protein Modeling","Name an amino acid, structural feature, or influenza term from Protein Modeling."],
    ["Engineering CAD","Name a sketch constraint or assembly mate in a CAD program."],
    ["Codebusters","Name a person famous for making or breaking ciphers."],
    ["Disease Detectives","Name a strategy to control or prevent disease in a population."],
    ["Circuit Lab","Name a component that has its own symbol on a circuit schematic."],
    ["Remote Sensing","Name an Earth-observing satellite, satellite series, or onboard sensor."],
  ],
  // 2026-12-26 (planned by scripts/plan-dailies.mjs)
  20813: [
    ["Dynamic Planet","Name a type of lake or pond that a limnologist would recognize."],
    ["Electric Vehicle","Name a part of an Electric Vehicle’s drivetrain, from the battery to the wheels."],
    ["Experimental Design","Name a part of an experiment or report scored on the Experimental Design checklist."],
    ["Chemistry Lab","Name a piece of glassware or equipment in a chemistry lab."],
    ["Anatomy & Physiology","Name a disease or disorder of the respiratory, digestive, or immune system."],
    ["Boomilever","Name a wood, adhesive, or joint used to build a Boomilever."],
    ["Rocks & Minerals","Name a rock or mineral on the 2027 National Rocks and Minerals List."],
  ],
  // 2026-12-27 (planned by scripts/plan-dailies.mjs)
  20814: [
    ["Designer Genes","Name a kind of DNA mutation or DNA damage, or a way a cell repairs it."],
    ["Water Quality","Name an estuary or marine-ecology concept from Water Quality Part I."],
    ["Ping Pong Parachute","Name a design parameter, flight measurement, or physics term for a Ping Pong Parachute rocket."],
    ["Forensics","Name a fingerprint pattern, ridge detail, or technique for finding, lifting, or classifying prints."],
    ["Botany","Name a plant hormone, pigment, or biochemical a botanist studies."],
    ["Astronomy","Name an observatory, telescope, or detector used for multi-wavelength or multi-messenger astronomy."],
    ["Mission Possible","Name a gear, linkage, or mechanism that turns one kind of motion into another."],
  ],
  // 2026-12-28 (planned by scripts/plan-dailies.mjs)
  20815: [
    ["Protein Modeling","Name a lab method or software tool used to determine or display a protein’s 3D structure."],
    ["Circuit Lab","Name a DC circuit idea, component, or pioneer from Circuit Lab."],
    ["Engineering CAD","Name an Onshape feature, CAD tool, or engineering-drawing term."],
    ["Codebusters","Name a cipher, code type, or cryptanalysis technique from Codebusters."],
    ["Disease Detectives","Name a pathogen (virus, bacterium, parasite, fungus, or prion) that causes human disease."],
    ["Remote Sensing","Name a term from Earth’s energy balance or a climate feedback."],
    ["Thermodynamics","Name a material or design feature for a heat-collecting device."],
  ],
  // 2026-12-29 (planned by scripts/plan-dailies.mjs)
  20816: [
    ["Chemistry Lab","Name a type of chemical reaction or a classic reaction demonstration."],
    ["Dynamic Planet","Name a way people change, use, or protect rivers and groundwater."],
    ["Experimental Design","Name a measuring tool an Experimental Design team could use to collect quantitative data."],
    ["Electric Vehicle","Name a physics quantity or law you use to make an Electric Vehicle stop on target."],
    ["Anatomy & Physiology","Name a structure of the respiratory tract or lungs."],
    ["Hovercraft","Name a physics equation, unit, or quantity used to plan or score a hovercraft run."],
    ["Rocks & Minerals","Name a gemstone or a named gem variety."],
  ],
};
