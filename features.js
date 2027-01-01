// While answer lists are being filled in, the site offers only the Daily Dive.
// Set to false to bring back Unlimited, Archive, and Themed Packs.
export const dailyOnly = true;
// The letter-rule prompts ("Include the letter E.") belong to those modes, so they are only built with them.
// The tests set LETTER_RULES to keep checking them meanwhile.
export const letterRules = !dailyOnly || Boolean(globalThis.process?.env?.LETTER_RULES);
// Buffer Party, the multiplayer mode at /buffer-party (party.js, party-room.js, api/party.js). It has its own
// switch and needs the game server, so the static Pages build never offers it.
export const partyOpen = true;
// Buffer Party's own server on Cloudflare (party-server/). While partyLive is false everyone still plays on
// Vercel (api/party.js), and only /buffer-party?cloudflare uses the new one, for testing it with friends.
export const partyHost = 'https://party.sciokrillion.com';
export const partyLive = false;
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
    ["Remote Sensing","Name an aerosol or trace gas that a satellite instrument maps in the atmosphere."],
    ["Wright Stuff","Name an airfoil shape, wing planform, or wing measurement."],
    ["Forensics","Name a substance, material, or technique from the Forensics rules."],
    ["Codebusters","Name a Spanish article, preposition, pronoun, or conjunction that could help you solve a Xenocrypt."],
    ["Astronomy","Name a type of star, stellar remnant, or stellar explosion."],
    ["Disease Detectives","Name a type of disease surveillance, or a system that collects surveillance data."],
    ["Ping Pong Parachute","Name a way to pack or deploy a parachute, or a way deployment can go wrong."],
  ],
  // 2026-12-22 (planned by scripts/plan-dailies.mjs)
  20809: [
    ["Engineering CAD","Name a tolerance, fit, or GD&T symbol you could find on an engineering drawing."],
    ["Protein Modeling","Name a force, helper protein, or chemical that makes a protein fold, stay folded, or unfold."],
    ["Water Quality","Name a way a marine animal reproduces, or a larval stage it passes through."],
    ["Experimental Design","Name a famous experiment or trial that compared a test group against a control."],
    ["Designer Genes","Name a protein, structure, or step in DNA replication."],
    ["Circuit Lab","Name a digital logic gate, circuit, or concept."],
    ["Boomilever","Name a wood, adhesive, or joint used to build a Boomilever."],
  ],
  // 2026-12-23 (planned by scripts/plan-dailies.mjs)
  20810: [
    ["Mission Possible","Name an everyday device built around a pulley, screw, wedge, or ramp."],
    ["Thermodynamics","Name a law, coefficient, or number used to calculate heat transfer."],
    ["Botany","Name a plant disease, pest, or nutrient deficiency."],
    ["Chemistry Lab","Name a way to collect, dry, or identify a gas in the lab."],
    ["Electric Vehicle","Name a microcontroller, sensor, or programming concept used to control a vehicle."],
    ["Dynamic Planet","Name a type of wetland or a feature used to identify one."],
    ["Anatomy & Physiology","Name a muscle or nerve that helps you breathe or swallow."],
  ],
  // 2026-12-24 (planned by scripts/plan-dailies.mjs)
  20811: [
    ["Wright Stuff","Name a problem you could see on a free-flight test flight, or a trim fix for it."],
    ["Protein Modeling","Name a step of influenza infection, a part of the virus, or part of the immune response to it."],
    ["Astronomy","Name a fusion reaction, burning stage, or other nuclear process that powers a star or forges its elements."],
    ["Forensics","Name a clue from broken glass, a fired bullet, or a shoe or tire print."],
    ["Disease Detectives","Name a way a disease spreads, or a link in the chain of infection."],
    ["Boomilever","Name a truss or beam design a Boomilever builder could borrow from bridge and building engineering."],
    ["Remote Sensing","Name a feature of Earth’s ice, snow, or frozen ground that satellites track."],
  ],
  // 2026-12-25 (planned by scripts/plan-dailies.mjs)
  20812: [
    ["Rocks & Minerals","Name a sedimentary rock or a depositional environment where one forms."],
    ["Thermodynamics","Name a scientist or inventor known for work on heat, temperature, or heat engines."],
    ["Designer Genes","Name a kind of RNA, or a feature or chemical change found on an RNA molecule."],
    ["Engineering CAD","Name a CAD program or a 3D model file format."],
    ["Water Quality","Name an organism, toxin, or illness from harmful algal blooms."],
    ["Anatomy & Physiology","Name a part of the digestive tract, an accessory organ, or a digestive enzyme or hormone."],
    ["Circuit Lab","Name a flip-flop, counter, or timing term from sequential logic."],
  ],
  // 2026-12-26 (planned by scripts/plan-dailies.mjs)
  20813: [
    ["Botany","Name a spore-bearing plant group, or a structure it uses to reproduce."],
    ["Astronomy","Name an object or galactic feature from the 2027 Astronomy rules."],
    ["Electric Vehicle","Name something that can make an Electric Vehicle stop short, overshoot, or veer off line."],
    ["Protein Modeling","Name an amino acid, structural feature, or influenza term from Protein Modeling."],
    ["Chemistry Lab","Name a term for the steps a reaction takes or for its energy diagram."],
    ["Dynamic Planet","Name a drainage pattern, channel pattern, or stream-network term."],
    ["Mission Possible","Name an everyday tool or body part that works as a lever."],
  ],
  // 2026-12-27 (planned by scripts/plan-dailies.mjs)
  20814: [
    ["Designer Genes","Name an enzyme, technique, or molecule used in molecular genetics."],
    ["Water Quality","Name an emerging contaminant turning up in rivers, lakes, or the ocean."],
    ["Forensics","Name a bloodstain pattern, blood test, or term for reading blood evidence."],
    ["Anatomy & Physiology","Name a vaccine type, vaccine ingredient, or way a vaccine is given."],
    ["Boomilever","Name an engineer or scientist whose ideas about beams, trusses, or bridges help Boomilever builders."],
    ["Rocks & Minerals","Name a mineral known for an unusual property, such as fluorescence, magnetism, or a strange smell or taste."],
    ["Thermodynamics","Name an engine, refrigerator, or thermodynamic cycle that turns heat into work or moves heat around."],
  ],
  // 2026-12-28 (planned by scripts/plan-dailies.mjs)
  20815: [
    ["Botany","Name a part of a flower or a type of inflorescence."],
    ["Astronomy","Name a real star that is a famous example of its stellar type or life stage."],
    ["Boomilever","Name a kind of wood a Boomilever builder might choose for its weight or strength."],
    ["Protein Modeling","Name a post-translational modification or processing step that can change a protein like hemagglutinin."],
    ["Circuit Lab","Name something you would use or measure in Circuit Lab’s breadboard and multimeter tasks."],
    ["Ping Pong Parachute","Name a part, measurement, or rule term from Ping Pong Parachute."],
    ["Remote Sensing","Name a part of the electromagnetic spectrum, a sensor band, or a spectral index."],
  ],
  // 2026-12-29 (planned by scripts/plan-dailies.mjs)
  20816: [
    ["Designer Genes","Name a phase of mitosis or meiosis, or a structure or protein that runs it."],
    ["Forensics","Name a natural or synthetic textile fiber that could turn up as trace evidence."],
    ["Dynamic Planet","Name a type of flood or a way people measure or reduce flooding."],
    ["Anatomy & Physiology","Name a layer, cell type, or gland in the wall of the stomach or intestines."],
    ["Mission Possible","Name a simple machine, mechanical-advantage term, or form of energy a Mission Possible device could use."],
    ["Rocks & Minerals","Name a crystal system, silicate structure, or mineral group used to classify minerals."],
    ["Thermodynamics","Name an everyday example of heat moving by conduction, convection, or radiation."],
  ],
  // 2026-12-30 (planned by scripts/plan-dailies.mjs)
  20817: [
    ["Engineering CAD","Name a solid, surface, or curve from geometry that you could model in CAD."],
    ["Chemistry Lab","Name a unit, constant, or variable you would use in a gas law or kinetics calculation."],
    ["Wright Stuff","Name an aerodynamics or stability term that explains how a rubber-powered plane flies."],
    ["Water Quality","Name an invasive or harmful species that upsets lakes, rivers, or oceans."],
    ["Codebusters","Name a math or computing idea that ciphers, old or new, rely on."],
    ["Disease Detectives","Name a food or drink that could be, or has been, the source of a foodborne outbreak."],
    ["Hovercraft","Name a physics concept, part, or rule term from the Hovercraft event."],
  ],
  // 2026-12-31 (planned by scripts/plan-dailies.mjs)
  20818: [
    ["Remote Sensing","Name a source, sink, gas, or process in the carbon cycle or nitrogen cycle."],
    ["Boomilever","Name a force, stress, or wood property that decides whether a Boomilever holds its load."],
    ["Protein Modeling","Name an atom, chemical group, or kind of interaction found inside a folded protein."],
    ["Experimental Design","Name a statistic, graph type, or data-analysis term used in an Experimental Design report."],
    ["Astronomy","Name an object or event that sends X-rays, gravitational waves, neutrinos, or cosmic rays across space."],
    ["Circuit Lab","Name a component that has its own symbol on a circuit schematic."],
    ["Ping Pong Parachute","Name a part of a bottle rocket, or a shape its nose cone or fins could have."],
  ],
  // 2027-01-01 (planned by scripts/plan-dailies.mjs)
  20819: [
    ["Designer Genes","Name a scientist known for a discovery about genes, DNA, or inheritance."],
    ["Forensics","Name a fingerprint pattern, ridge detail, or technique for finding, lifting, or classifying prints."],
    ["Electric Vehicle","Name a part of an Electric Vehicle’s drivetrain, from the battery to the wheels."],
    ["Dynamic Planet","Name something that controls how much rain or snow a place gets, or a kind of weather that brings it."],
    ["Anatomy & Physiology","Name a medicine that calms, boosts, or redirects the immune system, or a kind of transplant."],
    ["Mission Possible","Name a chemical, reaction, or change of state that could power or trigger a step in a Mission Possible device."],
    ["Thermodynamics","Name a term connected to entropy, enthalpy, or how useful energy gets spread out and lost."],
  ],
  // 2027-01-02 (planned by scripts/plan-dailies.mjs)
  20820: [
    ["Disease Detectives","Name an epidemiology term, measure, or study design."],
    ["Rocks & Minerals","Name a carbonate, sulfate, phosphate, or halide mineral."],
    ["Botany","Name a word a botanist uses to describe a leaf’s shape, edge, veins, or arrangement."],
    ["Engineering CAD","Name a mechanical part you could be asked to model in an Engineering CAD drawing."],
    ["Water Quality","Name a plant, animal, or alga that lives in an estuary, salt marsh, or mangrove forest."],
    ["Chemistry Lab","Name an acid or base a chemistry student should be able to name and write a formula for."],
    ["Codebusters","Name a clue, technique, or term used to solve a Codebusters cipher by hand."],
  ],
  // 2027-01-03 (planned by scripts/plan-dailies.mjs)
  20821: [
    ["Circuit Lab","Name a material used in electronics because it conducts, insulates, or does something in between."],
    ["Boomilever","Name a famous bridge, crane, building, or everyday object that works as a cantilever or a truss."],
    ["Hovercraft","Name a problem that makes a hovercraft run slow, crooked, or not at all, or a fix for it."],
    ["Ping Pong Parachute","Name something about the air, the weather, or the launch site that changes how long a parachute stays up."],
    ["Protein Modeling","Name a lab method or software tool used to determine or display a protein’s 3D structure."],
    ["Astronomy","Name an observatory, telescope, or detector used for multi-wavelength or multi-messenger astronomy."],
    ["Experimental Design","Name a type of study design, sample, or control group a careful scientist could choose."],
  ],
  // 2027-01-04 (planned by scripts/plan-dailies.mjs)
  20822: [
    ["Electric Vehicle","Name a type of electric motor, a motor part, or a term for how a motor performs."],
    ["Remote Sensing","Name an Earth-observing satellite, satellite series, or onboard sensor."],
    ["Designer Genes","Name a term for building or reading a phylogenetic tree."],
    ["Wright Stuff","Name a part, trim adjustment, or rule term for a rubber-powered free-flight plane."],
    ["Forensics","Name a gene marker, lab step, or term from DNA profiling."],
    ["Anatomy & Physiology","Name a nutrient your intestines absorb, or a carrier or enzyme that helps it across."],
    ["Dynamic Planet","Name a term for how a river picks up, carries, sorts, or drops its sediment."],
  ],
  // 2027-01-05 (planned by scripts/plan-dailies.mjs)
  20823: [
    ["Disease Detectives","Name a strategy to control or prevent disease in a population."],
    ["Rocks & Minerals","Name a silicate mineral."],
    ["Botany","Name a molecule, structure, or step involved in photosynthesis."],
    ["Water Quality","Name a coral, by its common name or genus."],
    ["Mission Possible","Name a gear, linkage, or mechanism that turns one kind of motion into another."],
    ["Chemistry Lab","Name a way to speed up, slow down, or measure the rate of a chemical reaction."],
    ["Codebusters","Name a term, signal, person, or gadget from the world of Morse code and telegraphs."],
  ],
  // 2027-01-06 (planned by scripts/plan-dailies.mjs)
  20824: [
    ["Circuit Lab","Name a term from electrostatics, or a device or everyday event that shows static electricity at work."],
    ["Designer Genes","Name a kind of DNA mutation or DNA damage, or a way a cell repairs it."],
    ["Electric Vehicle","Name a physics quantity or law you use to make an Electric Vehicle stop on target."],
    ["Thermodynamics","Name a unit or scale used to measure temperature, heat, energy, or power."],
    ["Protein Modeling","Name a display style, color scheme, command, or menu choice for viewing a protein in Jmol or JUDE."],
    ["Experimental Design","Name a variable an Experimental Design team could change, measure, or hold constant."],
    ["Astronomy","Name an equation, law, or method astronomers use to find a distance, mass, or orbit."],
  ],
  // 2027-01-07 (planned by scripts/plan-dailies.mjs)
  20825: [
    ["Disease Detectives","Name an animal that carries, spreads, or harbors a disease that infects people."],
    ["Remote Sensing","Name a term from Earth’s energy balance or a climate feedback."],
    ["Forensics","Name a blood cell, blood group, or blood clue that shows whose, or which animal’s, blood a sample is."],
    ["Wright Stuff","Name an airplane layout, tail or wing arrangement, or class of model plane."],
    ["Anatomy & Physiology","Name a microbe that lives in the human digestive tract, or something the gut microbiome does or makes."],
    ["Hovercraft","Name a real hovercraft, or another vehicle, inventor, or gadget that floats on air or magnets."],
    ["Dynamic Planet","Name a river, lake, wetland, aquifer, or cave that hydrology books use as a classic example."],
  ],
  // 2027-01-08 (planned by scripts/plan-dailies.mjs)
  20826: [
    ["Electric Vehicle","Name a component, measurement, or rule term from the Electric Vehicle event."],
    ["Circuit Lab","Name a scientist or inventor known for work on electricity or electronics."],
    ["Botany","Name a technique or material gardeners and growers use to start, shape, or feed plants."],
    ["Thermodynamics","Name a material or design feature for a heat-collecting device."],
    ["Rocks & Minerals","Name a place, process, or kind of deposit where minerals form."],
    ["Designer Genes","Name a protein, structure, or chemical tag that packages DNA or marks chromatin."],
    ["Mission Possible","Name an everyday object a Rube Goldberg builder could use to pass motion from one step to the next."],
  ],
  // 2027-01-09 (planned by scripts/plan-dailies.mjs)
  20827: [
    ["Boomilever","Name a kind of beam, support, or load an engineer would draw in a beam diagram."],
    ["Water Quality","Name a fish, shellfish, or other animal that lives on a coral reef."],
    ["Engineering CAD","Name a property, measurement, or analysis CAD software can report about a part or assembly."],
    ["Protein Modeling","Name a protein secondary structure, motif, domain, or fold."],
    ["Codebusters","Name an alphabet, writing system, or code that turns letters or words into dots, flags, symbols, or numbers."],
    ["Chemistry Lab","Name an ionic compound a chemistry student should be able to name and write a formula for."],
    ["Astronomy","Name a spectral class, spectral line, or law used to read the spectrum of a star."],
  ],
  // 2027-01-10 (planned by scripts/plan-dailies.mjs)
  20828: [
    ["Disease Detectives","Name a type of bias or error that can distort an epidemiologic study."],
    ["Forensics","Name a part of a hair, a kind of hair, or something an examiner notes when comparing hairs."],
    ["Ping Pong Parachute","Name a spacecraft, vehicle, animal, or seed that slows down with a parachute or glides on the air."],
    ["Anatomy & Physiology","Name a disease in which the immune system attacks the body, overreacts, or fails to do its job."],
    ["Hovercraft","Name a physics equation, unit, or quantity used to plan or score a hovercraft run."],
    ["Experimental Design","Name a term for how scientists reason, argue from evidence, or draw a conclusion."],
    ["Dynamic Planet","Name an equation, number, or type of flow used to describe water moving through a channel or an aquifer."],
  ],
  // 2027-01-11 (planned by scripts/plan-dailies.mjs)
  20829: [
    ["Electric Vehicle","Name a type of brake, clutch, or trick for bringing a rolling vehicle to a stop."],
    ["Circuit Lab","Name an electrical unit, or a quantity that is measured in one."],
    ["Botany","Name a fossil plant, extinct plant group, or landmark in plant evolution."],
    ["Thermodynamics","Name a thermodynamic process, a gas law, or a property of a real or ideal gas."],
    ["Remote Sensing","Name a term for the resolution, orbit, or processing of a satellite image."],
    ["Wright Stuff","Name a term for the rubber motor that powers a model plane, how it is wound, or what can go wrong with it."],
    ["Designer Genes","Name a term from Mendelian, population, or evolutionary genetics."],
  ],
  // 2027-01-12 (planned by scripts/plan-dailies.mjs)
  20830: [
    ["Boomilever","Name a test, method, or calculation used to find out how strong a stick, joint, or truss is."],
    ["Astronomy","Name a stage in the life of a star, or a line, region, or track on the H-R diagram."],
    ["Chemistry Lab","Name an element or compound that is a gas at room temperature (25 °C) and 1 atm."],
    ["Rocks & Minerals","Name an oxide, a sulfide, or a mineral that is a pure element."],
    ["Engineering CAD","Name a drafting tool, or a person, program, or company from the history of engineering drawing."],
    ["Protein Modeling","Name a protein famous for how its shape fits its job."],
    ["Experimental Design","Name a part of an experiment or report scored on the Experimental Design checklist."],
  ],
  // 2027-01-13 (planned by scripts/plan-dailies.mjs)
  20831: [
    ["Disease Detectives","Name a rate, ratio, or statistic an epidemiologist would calculate."],
    ["Forensics","Name a pollen, seed, or soil clue that could tie a suspect to a crime scene."],
    ["Mission Possible","Name a switch, sensor, or electromechanical part that could trigger the next step in a Mission Possible device."],
    ["Anatomy & Physiology","Name an antibody class, a part of an antibody, or a job antibodies do."],
    ["Hovercraft","Name a fluid-flow or pressure idea behind how a hovercraft’s fans and air cushion work."],
    ["Dynamic Planet","Name a layer, zone, current, or process found inside a lake."],
    ["Ping Pong Parachute","Name a knot, fold, cut, seam, or attachment method that could go into making a parachute."],
  ],
  // 2027-01-14 (planned by scripts/plan-dailies.mjs)
  20832: [
    ["Electric Vehicle","Name a part, measurement, or trick that keeps an Electric Vehicle rolling straight and gripping the floor."],
    ["Circuit Lab","Name a type of diode, transistor, or other semiconductor device."],
    ["Botany","Name a type of plant stem, root, or bud, or a tissue layer found inside one."],
    ["Remote Sensing","Name a satellite, instrument, or concept from the Remote Sensing rules."],
    ["Thermodynamics","Name a kind of thermometer or temperature sensor."],
    ["Wright Stuff","Name a part, measurement, or flaw of a rubber-powered plane’s propeller."],
    ["Designer Genes","Name a method or tool scientists use to sequence, copy, or edit DNA."],
  ],
  // 2027-01-15 (planned by scripts/plan-dailies.mjs)
  20833: [
    ["Astronomy","Name something you could see or measure when galaxies collide, merge, or burst with new stars."],
    ["Anatomy & Physiology","Name a structure of the respiratory tract or lungs."],
    ["Chemistry Lab","Name a scientist known for work on gases, reaction rates, or the laws of chemistry."],
    ["Rocks & Minerals","Name a tool, test, or clue a geologist uses to tell one mineral or rock from another."],
    ["Protein Modeling","Name an influenza subtype, lineage, named strain, or flu pandemic."],
    ["Experimental Design","Name a part of a good graph or data table, or a mistake that spoils one."],
    ["Mission Possible","Name a device, material, or living thing that changes energy from one form to another."],
  ],
  // 2027-01-16 (planned by scripts/plan-dailies.mjs)
  20834: [
    ["Disease Detectives","Name a chart, question, test, or tool a disease detective uses to investigate an outbreak."],
    ["Remote Sensing","Name a climate pattern, wind belt, or ocean current that shapes weather around the world."],
    ["Forensics","Name a term from chromatography or mass spectrometry."],
    ["Water Quality","Name an organism, toxin, or illness from harmful algal blooms."],
    ["Botany","Name a structure, force, or process that moves water, sugar, or gases through a plant."],
    ["Engineering CAD","Name a sketch constraint or assembly mate in a CAD program."],
    ["Hovercraft","Name a type of fan, propeller, blower, or pump that moves air, or a part of one."],
  ],
  // 2027-01-17 (planned by scripts/plan-dailies.mjs)
  20835: [
    ["Ping Pong Parachute","Name a kind of parachute or recovery system, or a part of one."],
    ["Astronomy","Name a galaxy, by its nickname or catalog number."],
    ["Designer Genes","Name a jumping gene, a retrovirus, or an enzyme or sequence that helps DNA move around a genome."],
    ["Thermodynamics","Name a material known for blocking heat or for carrying it well."],
    ["Anatomy & Physiology","Name a barrier, cell, or chemical your body uses to fight germs before antibodies get involved."],
    ["Mission Possible","Name a device, material, or natural event that could be used to measure out or delay time."],
    ["Dynamic Planet","Name a freshwater landform, process, or feature from the study of rivers, lakes, and groundwater."],
  ],
  // 2027-01-18 (planned by scripts/plan-dailies.mjs)
  20836: [
    ["Remote Sensing","Name an effect of climate change that satellites can measure or watch for."],
    ["Forensics","Name a type of plastic, or a test or property that helps tell plastics apart."],
    ["Botany","Name a fruit type or a way plants spread their seeds."],
    ["Boomilever","Name a way a wooden structure fails under load, or a defect that weakens wood."],
    ["Thermodynamics","Name a term from the physics of glowing objects, or something that glows because it is hot."],
    ["Rocks & Minerals","Name a mineral mined as an ore of a metal."],
    ["Protein Modeling","Name a scientist known for work on proteins, their shapes, or the influenza virus."],
  ],
  // 2027-01-19 (planned by scripts/plan-dailies.mjs)
  20837: [
    ["Electric Vehicle","Name a kind of wheel, tire, or bearing, or a part of one."],
    ["Circuit Lab","Name a Boolean algebra law, a number system, or a term for storing information as 1s and 0s."],
    ["Disease Detectives","Name a pathogen (virus, bacterium, parasite, fungus, or prion) that causes human disease."],
    ["Water Quality","Name a water treatment step or water pollutant."],
    ["Chemistry Lab","Name a safety rule, hazard, or piece of safety equipment in a chemistry lab."],
    ["Engineering CAD","Name a term, part, material, or problem from 3D printing."],
    ["Codebusters","Name a person, place, machine, or operation from the codebreaking of the two World Wars."],
  ],
  // 2027-01-20 (planned by scripts/plan-dailies.mjs)
  20838: [
    ["Wright Stuff","Name an airfoil shape, wing planform, or wing measurement."],
    ["Designer Genes","Name an enzyme that cuts, copies, joins, unwinds, or edits DNA or RNA."],
    ["Dynamic Planet","Name a rock, sediment, or property of the ground that controls how groundwater moves or is stored."],
    ["Anatomy & Physiology","Name a blood vessel, lymph vessel, or lymph organ that serves the lungs, gut, or immune system."],
    ["Hovercraft","Name a material you could build a hovercraft’s hull, frame, or air skirt from."],
    ["Experimental Design","Name a scientist famous for an experiment or a careful set of observations."],
    ["Ping Pong Parachute","Name something that goes wrong with a bottle rocket or its parachute, or a fix for it."],
  ],
  // 2027-01-21 (planned by scripts/plan-dailies.mjs)
  20839: [
    ["Remote Sensing","Name a cloud type or a precipitation feature seen in satellite or radar imagery."],
    ["Forensics","Name a chemical, solvent, dye, or indicator you could find on a forensic lab’s shelf."],
    ["Boomilever","Name a design or building change that could raise a Boomilever’s score."],
    ["Botany","Name a genetically modified plant, or a trait, gene, or method used to make one."],
    ["Thermodynamics","Name a term, tool, or step from a calorimetry experiment or a heating and cooling curve."],
    ["Rocks & Minerals","Name a rock or mineral on the 2027 National Rocks and Minerals List."],
    ["Mission Possible","Name a reason a step in a Mission Possible device fails, or a fix that makes it more reliable."],
  ],
  // 2027-01-22 (planned by scripts/plan-dailies.mjs)
  20840: [
    ["Electric Vehicle","Name a term for a battery’s chemistry, wiring, or performance."],
    ["Circuit Lab","Name a flip-flop, counter, or timing term from sequential logic."],
    ["Water Quality","Name a way people protect, restore, or clean up coasts, reefs, or the ocean."],
    ["Disease Detectives","Name a person who shaped the history of epidemiology or public health."],
    ["Engineering CAD","Name a machine, tool, or cutting operation from a machine shop or makerspace."],
    ["Chemistry Lab","Name a molecular (covalent) compound a chemistry student should be able to name and write a formula for."],
    ["Astronomy","Name a term for how two stars, or a star and a black hole, orbit or feed each other."],
  ],
  // 2027-01-23 (planned by scripts/plan-dailies.mjs)
  20841: [
    ["Anatomy & Physiology","Name a disease or disorder of the respiratory, digestive, or immune system."],
    ["Hovercraft","Name a part of a hovercraft, from a full-size passenger craft to a model on a track."],
    ["Codebusters","Name a way to hide a secret message, or a story, book, movie, or game with a secret code in it."],
    ["Thermodynamics","Name a phase change, phase-diagram feature, or state of matter."],
    ["Ping Pong Parachute","Name a tool or household item that could help you build, launch, or test a bottle rocket."],
    ["Designer Genes","Name a process, pattern, or piece of evidence from the study of evolution."],
    ["Dynamic Planet","Name a type of dam, a part of a dam, or something that happens when a river is dammed."],
  ],
  // 2027-01-24 (planned by scripts/plan-dailies.mjs)
  20842: [
    ["Boomilever","Name a mistake in building, storing, or testing a Boomilever that could make it break early."],
    ["Botany","Name a conifer, cycad, or other gymnosperm, or a structure those plants have."],
    ["Remote Sensing","Name an aerosol or trace gas that a satellite instrument maps in the atmosphere."],
    ["Forensics","Name something investigators do, use, or watch out for when they process a crime scene."],
    ["Protein Modeling","Name a force, helper protein, or chemical that makes a protein fold, stay folded, or unfold."],
    ["Mission Possible","Name a force, law, or physics idea at work in a Rube Goldberg device."],
    ["Rocks & Minerals","Name a type of volcano, lava, or material that erupts from one."],
  ],
  // 2027-01-25 (planned by scripts/plan-dailies.mjs)
  20843: [
    ["Electric Vehicle","Name a part, material, or idea for building an Electric Vehicle’s frame, body, or bottle pusher."],
    ["Circuit Lab","Name a wire, connector, cable, or power source that carries electricity to a device."],
    ["Water Quality","Name a role, relationship, or adaptation you could find in a marine food web."],
    ["Disease Detectives","Name a famous outbreak, epidemic, or poisoning from the history of public health."],
    ["Engineering CAD","Name a mistake in a CAD model, an assembly, or an engineering drawing."],
    ["Chemistry Lab","Name a piece of glassware or equipment in a chemistry lab."],
    ["Astronomy","Name a term about the expanding universe, from Hubble’s law to dark energy."],
  ],
  // 2027-01-26 (planned by scripts/plan-dailies.mjs)
  20844: [
    ["Anatomy & Physiology","Name a term from the physiology of breathing, from spirometry to gas exchange."],
    ["Hovercraft","Name a tool, sensor, or method for measuring speed, time, force, weight, or air pressure."],
    ["Codebusters","Name a person famous for making or breaking ciphers."],
    ["Thermodynamics","Name a way an animal, a person, or a house keeps warm or cool."],
    ["Ping Pong Parachute","Name a real rocket, a rocket part, or a kind of rocket engine or fuel."],
    ["Designer Genes","Name a trait or organism that textbooks use to teach an inheritance pattern."],
    ["Dynamic Planet","Name something you could find or read on a topographic map."],
  ],
  // 2027-01-27 (planned by scripts/plan-dailies.mjs)
  20845: [
    ["Boomilever","Name a type of glue, or a term for how glue sets, sticks, or fails."],
    ["Botany","Name a plant with an unusual way of getting food or water, such as eating insects, stealing from other plants, or storing water."],
    ["Remote Sensing","Name a feature of Earth’s ice, snow, or frozen ground that satellites track."],
    ["Wright Stuff","Name a step, trick, or technique for building a light, straight model airplane."],
    ["Forensics","Name a real person or a real case from the history of forensic science."],
    ["Protein Modeling","Name a step of influenza infection, a part of the virus, or part of the immune response to it."],
    ["Rocks & Minerals","Name a country, state, mine, or place famous for a rock, mineral, or gem found there."],
  ],
  // 2027-01-28 (planned by scripts/plan-dailies.mjs)
  20846: [
    ["Circuit Lab","Name a mistake or fault that keeps a circuit from working."],
    ["Water Quality","Name a marine habitat, a coastal landform, or a zone of the ocean."],
    ["Disease Detectives","Name a type of disease surveillance, or a system that collects surveillance data."],
    ["Electric Vehicle","Name a tool, supply, or piece of hardware you would use to build an Electric Vehicle."],
    ["Experimental Design","Name a good habit, a rule, or a kind of misconduct in scientific research."],
    ["Chemistry Lab","Name a type of chemical reaction or a classic reaction demonstration."],
    ["Astronomy","Name a term that describes a black hole, neutron star, or white dwarf."],
  ],
  // 2027-01-29 (planned by scripts/plan-dailies.mjs)
  20847: [
    ["Anatomy & Physiology","Name a symptom or sign a doctor would look for in a patient with a lung or digestive disease."],
    ["Hovercraft","Name something that slides, glides, spins, or rolls with very little friction, or a way to reduce friction."],
    ["Codebusters","Name a term from modern encryption, passwords, or computer security."],
    ["Botany","Name a plant hormone, pigment, or biochemical a botanist studies."],
    ["Thermodynamics","Name an energy source or a part of a power plant that helps turn heat into electricity."],
    ["Wright Stuff","Name a material, tool, or part used to build or fly a rubber-powered model plane."],
    ["Rocks & Minerals","Name an optical effect, flaw, cut, or quality term a gemologist would use to describe a gem."],
  ],
  // 2027-01-30 (planned by scripts/plan-dailies.mjs)
  20848: [
    ["Disease Detectives","Name a way a disease spreads, or a link in the chain of infection."],
    ["Remote Sensing","Name a way people could slow climate change or adapt to it."],
    ["Ping Pong Parachute","Name a design parameter, flight measurement, or physics term for a Ping Pong Parachute rocket."],
    ["Protein Modeling","Name a molecule, organelle, or step involved in making a protein and shipping it to the cell surface."],
    ["Experimental Design","Name an everyday object or material an Experimental Design team could be given to run an experiment with."],
    ["Chemistry Lab","Name a mistake or real-world effect that would throw off your results in a gas or reaction-rate experiment."],
    ["Astronomy","Name a star cluster, nebula, or star-forming region, by its name or catalog number."],
  ],
  // 2027-01-31 (planned by scripts/plan-dailies.mjs)
  20849: [
    ["Anatomy & Physiology","Name a hormone, nerve, or reflex that helps control digestion or breathing."],
    ["Water Quality","Name an estuary or marine-ecology concept from Water Quality Part I."],
    ["Hovercraft","Name an electrical part, wiring term, or tool you would use to wire up a hovercraft."],
    ["Botany","Name a type of plant cell, or a structure found inside one."],
    ["Codebusters","Name a puzzle, or a term from cryptarithms and logic puzzles."],
    ["Wright Stuff","Name a person, plane, or event from the history of flight."],
    ["Dynamic Planet","Name a drainage pattern, channel pattern, or stream-network term."],
  ],
  // 2027-02-01 (planned by scripts/plan-dailies.mjs)
  20850: [
    ["Circuit Lab","Name a battery, cell, or other device that generates or stores electrical energy."],
    ["Disease Detectives","Name something you would ask about or record in a line list during an outbreak."],
    ["Experimental Design","Name a scientific law, effect, or relationship you could test with a quick classroom experiment."],
    ["Remote Sensing","Name something scientists can map from orbit on the land, ice, or ocean surface."],
    ["Engineering CAD","Name an Onshape feature, CAD tool, or engineering-drawing term."],
    ["Forensics","Name a lab technique or instrument a forensic scientist uses to analyze evidence."],
    ["Protein Modeling","Name a disease linked to a misfolded, missing, or mutated protein."],
  ],
};
