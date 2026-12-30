import { expandCatalog } from './expand-catalog.js';
import { letterRules } from './features.js';
import { specialistPrompts } from './catalog-data/specialist-prompts.js';
import { specialistPrompts2 } from './catalog-data/specialist-prompts-2.js';
import { specialistPrompts3 } from './catalog-data/specialist-prompts-3.js';
import { specialistPrompts4 } from './catalog-data/specialist-prompts-4.js';
import { specialistPrompts5 } from './catalog-data/specialist-prompts-5.js';
import { specialistPrompts6 } from './catalog-data/specialist-prompts-6.js';
import { specialistPrompts7 } from './catalog-data/specialist-prompts-7.js';
import { specialistPrompts8 } from './catalog-data/specialist-prompts-8.js';
import { specialistPrompts9 } from './catalog-data/specialist-prompts-9.js';
import { specialistPrompts10 } from './catalog-data/specialist-prompts-10.js';
import { specialistPrompts11 } from './catalog-data/specialist-prompts-11.js';
import { specialistPrompts12 } from './catalog-data/specialist-prompts-12.js';
import { specialistPrompts13 } from './catalog-data/specialist-prompts-13.js';
import { specialistPrompts14 } from './catalog-data/specialist-prompts-14.js';
import { specialistPrompts15 } from './catalog-data/specialist-prompts-15.js';
import { specialistPrompts16 } from './catalog-data/specialist-prompts-16.js';
import { specialistPrompts17 } from './catalog-data/specialist-prompts-17.js';
import { specialistPrompts18 } from './catalog-data/specialist-prompts-18.js';
import { partyPrompts } from './catalog-data/party-prompts.js';
import { sourcedAnswers } from './catalog-data/sourced-answers.js';

// Every prompt is a specialist prompt written from its event's 2027 Division C rules, so the
// player who studies that event does best. Events appear in the rules manual's order.
const officialEvents = ['Anatomy & Physiology', 'Astronomy', 'Boomilever', 'Botany', 'Chemistry Lab', 'Circuit Lab',
  'Codebusters', 'Designer Genes', 'Disease Detectives', 'Dynamic Planet', 'Electric Vehicle', 'Engineering CAD',
  'Experimental Design', 'Forensics', 'Hovercraft', 'Mission Possible', 'Ping Pong Parachute', 'Protein Modeling',
  'Remote Sensing', 'Rocks & Minerals', 'Thermodynamics', 'Water Quality', 'Wright Stuff'];

export const events = officialEvents.map(name => [name,
  [...specialistPrompts, ...specialistPrompts2, ...specialistPrompts3, ...specialistPrompts4, ...specialistPrompts5, ...specialistPrompts6, ...specialistPrompts7, ...specialistPrompts8, ...specialistPrompts9, ...specialistPrompts10, ...specialistPrompts11, ...specialistPrompts12, ...specialistPrompts13, ...specialistPrompts14, ...specialistPrompts15, ...specialistPrompts16, ...specialistPrompts17, ...specialistPrompts18].filter(([event]) => event === name)
    // Long lists pulled from open reference data (scripts/sourced-answers.mjs) follow the hand-written answers.
    .map(([, prompt, bank]) => [prompt, Object.hasOwn(sourcedAnswers, prompt) ? bank + '; ' + sourcedAnswers[prompt] : bank])]);

// About 11,000 of them, most of a second's work: only built when a mode that uses them is on.
if (letterRules) expandCatalog(events);

// Prompts only Buffer Party uses. They stay out of `events`, so no Daily, plan or letter-rule variant sees them.
export const partyEvents = officialEvents.map(name => [name, partyPrompts.filter(([event]) => event === name).map(([, prompt, bank]) => [prompt, bank])]);

// Themed packs are paused with the other non-Daily modes; the last value is the pack's first event.
export const packs = [
 ['Field Notebook','Plants, rocks, and fresh water','✿','#769cff',3],
 ['Night Observatory','Stars and stellar remnants','✦','#b77bff',1],
 ['Engineering Bay','Circuits and heat','ϟ','#4de3ff',5],
 ['Watershed Expedition','Rivers, lakes, and groundwater','≈','#ffb35c',9],
 ['Mineral Cabinet','The National Rocks and Minerals List','◆','#ff7bac',19]
];
