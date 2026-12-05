// Selectable personality traits / states and situations (HU + EN), plus input sanitising.
// Ids are stable (stored in the history); labels are display text only.

export const TRAIT_GROUPS = [
  { id: "focus", label: { hu: "Fókusz", en: "Focus" }, items: [
    { id: "scattered", hu: "szétszórt", en: "scattered", steps: true },
    { id: "short_focus", hu: "nem tudok sokáig fókuszálni", en: "can't focus for long", steps: true },
    { id: "procrastinator", hu: "halogató", en: "procrastinating", steps: true },
    { id: "rushed", hu: "kapkodó", en: "rushed / hasty", steps: true },
  ] },
  { id: "energy", label: { hu: "Energia", en: "Energy" }, items: [
    { id: "exhausted", hu: "kimerült", en: "exhausted", steps: true },
    { id: "sleep_deprived", hu: "kialvatlan", en: "sleep-deprived", steps: true },
    { id: "overloaded", hu: "túlterhelt", en: "overloaded", steps: true },
    { id: "unmotivated", hu: "motiválatlan", en: "unmotivated", steps: true },
  ] },
  { id: "self", label: { hu: "Önkép", en: "Self-image" }, items: [
    { id: "low_confidence", hu: "önbizalomhiányos", en: "low self-confidence" },
    { id: "impostor", hu: "imposztor szindróma", en: "impostor syndrome" },
    { id: "too_much", hu: "\"túl sok vagyok\"", en: "feel \"too much\"" },
  ] },
  { id: "social", label: { hu: "Társas és érzelmi", en: "Social & emotional" }, items: [
    { id: "shy", hu: "félénk, zárkózott", en: "shy, reserved" },
    { id: "socially_awkward", hu: "szociálisan ügyetlen", en: "socially awkward" },
    { id: "conflict_avoidant", hu: "konfliktuskerülő", en: "conflict-avoidant" },
    { id: "stage_fright", hu: "lámpaláz", en: "stage fright / performance anxiety" },
    { id: "quick_tempered", hu: "hirtelenharagú", en: "quick-tempered" },
  ] },
  { id: "style", label: { hu: "Működés", en: "Working style" }, items: [
    { id: "perfectionist", hu: "maximalista", en: "perfectionist" },
    { id: "noise_sensitive", hu: "érzékeny a zajokra", en: "sensitive to noise" },
  ] },
];

export const SITUATION_GROUPS = [
  { id: "work", label: { hu: "Munka", en: "Work" }, items: [
    { id: "first_day", hu: "első nap új helyen", en: "first day at a new place" },
    { id: "raise", hu: "fizetésemelés", en: "asking for a raise" },
    { id: "deadline", hu: "szoros határidő", en: "tight deadline" },
    { id: "team_building", hu: "csapatépítő", en: "team-building event" },
    { id: "difficult_client", hu: "nehéz ügyfél a munkahelyemen", en: "difficult client at work" },
  ] },
  { id: "official", label: { hu: "Hivatalos", en: "Official" }, items: [
    { id: "paperwork", hu: "ügyintézés", en: "dealing with an office / paperwork" },
  ] },
  { id: "relationships", label: { hu: "Kapcsolatok", en: "Relationships" }, items: [
    { id: "date", hu: "randi", en: "date" },
    { id: "breakup", hu: "szakítás", en: "breakup", sensitive: true },
    { id: "coming_out", hu: "coming out", en: "coming out", sensitive: true },
    { id: "becoming_parent", hu: "szülővé válás", en: "becoming a parent", sensitive: true },
  ] },
  { id: "events", label: { hu: "Társas események", en: "Social events" }, items: [
    { id: "party", hu: "buli", en: "party" },
    { id: "ribbon_ball", hu: "szalagavató", en: "ribbon-pinning ball (szalagavató)" },
  ] },
  { id: "life", label: { hu: "Élet", en: "Life" }, items: [
    { id: "holiday", hu: "nyaralás", en: "holiday trip" },
    { id: "renovation", hu: "lakásfelújítás", en: "home renovation" },
    { id: "chronic_illness", hu: "tartós betegség", en: "long-term illness", sensitive: true },
  ] },
];

export const RELATIONS = [
  { id: "boss", hu: "főnök", en: "boss" },
  { id: "colleague", hu: "kolléga", en: "colleague" },
  { id: "client", hu: "ügyfél", en: "client" },
  { id: "partner", hu: "partner", en: "partner" },
  { id: "family", hu: "családtag", en: "family member" },
  { id: "friend", hu: "barát", en: "friend" },
  { id: "stranger", hu: "ismeretlen / hivatalnok", en: "stranger / official" },
];

export const TONES = [
  { id: "empathetic", hu: "empatikus", en: "empathetic" },
  { id: "concise", hu: "tömör", en: "concise" },
  { id: "diplomatic", hu: "diplomatikus", en: "diplomatic" },
  { id: "firm", hu: "határozott", en: "firm" },
];

export const flat = (groups) => groups.flatMap((g) => g.items);
export const byId = (groups, id) => flat(groups).find((i) => i.id === id);

// Items the user typed with the "+" button.
export const CUSTOM_MAX_LEN = 40;
export const CUSTOM_MAX_ITEMS = 10;

/** Cleans one custom label; returns "" when nothing usable is left. */
export function cleanCustom(raw) {
  return String(raw ?? "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, CUSTOM_MAX_LEN)
    .trim();
}

/** Adds a custom label to a list (case-insensitive de-duplication, size limit). Returns the new list. */
export function addCustom(list, raw) {
  const label = cleanCustom(raw);
  if (label.length < 2) return list;
  if (list.some((x) => x.toLowerCase() === label.toLowerCase())) return list;
  if (list.length >= CUSTOM_MAX_ITEMS) return list;
  return [...list, label];
}
