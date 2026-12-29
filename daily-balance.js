// Keeps each Daily's seven rounds balanced across kinds of science, so no day leans on one area.
// Used by scripts/plan-dailies.mjs to choose lineups and by the tests to check every planned day.
// Dailies from FIRST_BALANCED_DAY on are planned this way; earlier ones had already been played.
export const FIRST_BALANCED_DAY = 20790;

// Every official event belongs to one category. Hovercraft sits with physics, since its prompts are
// mostly mechanics and fluids; the other build events make up Engineering.
export const eventCategories = {
  'Life & Health': ['Anatomy & Physiology', 'Botany', 'Designer Genes', 'Disease Detectives', 'Protein Modeling'],
  'Earth & Space': ['Astronomy', 'Dynamic Planet', 'Remote Sensing', 'Rocks & Minerals', 'Water Quality'],
  'Chemistry & Physics': ['Chemistry Lab', 'Circuit Lab', 'Forensics', 'Hovercraft', 'Thermodynamics'],
  'Engineering': ['Boomilever', 'Electric Vehicle', 'Engineering CAD', 'Mission Possible', 'Ping Pong Parachute', 'Wright Stuff'],
  'Inquiry': ['Codebusters', 'Experimental Design'],
};
// The most rounds one category may take in a day, and the categories every day must include.
export const categoryLimit = {'Life & Health': 2, 'Earth & Space': 2, 'Chemistry & Physics': 2, 'Engineering': 2, 'Inquiry': 1};
export const requiredCategories = ['Life & Health', 'Earth & Space', 'Chemistry & Physics', 'Engineering'];

const categoryByEvent = new Map(Object.entries(eventCategories).flatMap(([category, events]) => events.map(event => [event, category])));
export const categoryOf = event => categoryByEvent.get(event);

// Subjects that cross event lines. Two prompts sharing one stay on different days, even when their
// events differ (an immune-system prompt and an influenza prompt, two "name a person" prompts).
export const subjects = [
  ['people', /scientist(?!s can)|inventor|pioneer|person(?!, or a house)|codebreaker|astronomer|botanist/i],
  ['infection and immunity', /immun|antibod|influenza|pathogen|vaccin|\bflu\b|germ\b|germs|microbe|outbreak/i],
  ['fresh and salt water', /water|river|lake|groundwater|estuar|marine|coral|karst|hydrolog|plankton|wetland|salt marsh|aquifer|\breef/i],
  ['electronics', /circuit|schematic|logic gate|microcontroller|drivetrain|battery|boolean|electromechanical|electricity|electronics|electric motor|electrical|\bdiode/i],
  ['flight', /plane|parachute|rocket|flight|aerodynamic|\bfan\b/i],
  ['light and spectra', /electromagnetic|spectr|wavelength|telescope|observator|glow/i],
  ['mechanisms', /mechanism|machine|gear|linkage|drivetrain|fastener|\bbrake/i],
  ['heat', /\bheat|warm or cool|thermodynamic|thermal|change of state|glow/i],
  ['error and bias', /\bbias|\berror|mistake|\bfault|goes wrong|device fails/i],
  ['blood', /blood/i],
  ['atmosphere and climate', /greenhouse|ozone|climate|atmospher|weather|\brain\b|carbon cycle/i],
];
export const subjectsOf = prompt => subjects.filter(([, pattern]) => pattern.test(prompt.split('\n')[0])).map(([name]) => name);

// What, if anything, unbalances a day's lineup ([event, prompt] pairs). An empty list means it is balanced.
export function balanceProblems(rounds) {
  const problems = [], counts = new Map(), seen = new Map();
  for (const [event, prompt] of rounds) {
    const category = categoryOf(event);
    if (!category) { problems.push(event + ' has no category'); continue; }
    counts.set(category, (counts.get(category) ?? 0) + 1);
    for (const subject of subjectsOf(prompt)) {
      if (seen.has(subject)) problems.push(`${seen.get(subject)} and ${event} share the subject ${subject}`);
      else seen.set(subject, event);
    }
  }
  for (const [category, count] of counts) if (count > categoryLimit[category]) problems.push(`${count} ${category} events (at most ${categoryLimit[category]})`);
  for (const category of requiredCategories) if (!counts.has(category)) problems.push('no ' + category + ' event');
  return problems;
}
