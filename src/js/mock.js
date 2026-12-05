// Demo stand-in for the AI (used with ?demo=1 or the "demo" button). Same JSON contract as POST /api/generate:
//   { status: "needs_info", questions: [{ id, text, quick: [string] }] }
//   { status: "ready", summary, watch_out_for, first_step, points: [{ phase, title, action, minutes, say }],
//     assumptions[], to_clarify[], safety_note? }          (10-15 points)
// plus { status: "crisis", message } and { status: "blocked" } from the real service.

import { SITUATION_GROUPS, byId } from "./data.js";

export const MAX_ROUNDS = 2;

const T = {
  hu: {
    qs: [["Mi a legfontosabb dolog, amit el szeretnél érni?", ["Nyugodt maradjak", "Elmondjam a véleményem", "Megegyezzünk"]],
         ["Mennyi időd van felkészülni?", ["Pár perc", "Egy-két nap", "Több hét"]],
         ["Mi a legrosszabb, ami történhet?", ["Kellemetlen helyzet", "Anyagi hátrány", "Kapcsolati sérülés"]]],
    summary: (s, me) => `Demó-összegzés${s ? ` ehhez: ${s}` : ""}${me ? `. Figyelembe vett jegyeid: ${me}` : ""}. A valódi változat itt azt írja le, hogyan hatnak egymásra a jegyeid.`,
    watch: "Demó: a valódi változat a jegyeid kombinációjára jellemző csapdát nevezi meg.",
    first: "Írd le egyetlen mondatban, mit szeretnél elérni.",
    points: [
      ["prepare", "Cél egy mondatban", "Írd le, mit szeretnél elérni.", 2, null],
      ["prepare", "Három tény", "Gyűjts 2-3 konkrét példát vagy érvet.", 5, null],
      ["prepare", "Elég jó minimum", "Döntsd el, mi az a legkevesebb, amivel elégedett lennél.", 3, null],
      ["prepare", "Időpont és hely", "Válassz nyugodt időpontot, ahol nem zavarnak.", 3, null],
      ["prepare", "Mondat-előpróba", "Mondd ki hangosan az első mondatot.", 2, "Szeretnék erről beszélni, mert fontos nekem."],
      ["do", "Nyitás", "Kezdd a célod kimondásával.", 1, "Úgy látom, ez most így nem működik jól, mit gondolsz?"],
      ["do", "Egy érv egyszerre", "Egyszerre egy példát mondj, ne az összeset.", 3, null],
      ["do", "Kérdezz vissza", "Kérdezd meg a másik fél nézőpontját, és hallgasd végig.", 3, "Te hogyan látod ezt?"],
      ["do", "Szünet", "Ha nő a feszültség, kérj rövid szünetet.", 1, "Szeretnék egy percet gondolkodni, utána folytatnám."],
      ["do", "Összegzés", "Mondd ki, miben egyeztetek meg.", 2, "Akkor ezt beszéltük meg: …"],
      ["after", "Jegyzet", "Írd le röviden, mi hangzott el és mi a következő lépés.", 5, null],
      ["after", "Pihenő", "Adj magadnak 10 percet, mielőtt bármi mással folytatod.", 10, null],
    ],
    assumptions: ["Nincs közvetlen veszély vagy erőszak a helyzetben.", "Van lehetőséged időpontot választani."],
    clarify: ["Mi a valódi tét számodra?", "Volt már hasonló beszélgetés a másik féllel?"],
    safetyComingOut: "Coming outnál az első szempont a biztonságod. Ha a reakció veszélyes lehet, nem kell sietni, és mérlegelheted, kinek mondod el először.",
    safetyHealth: "Egészségi kérdésben ez nem orvosi tanács: a kezeléssel kapcsolatos döntésekről kérdezd a kezelőorvosodat.",
  },
  en: {
    qs: [["What is the most important thing you want to achieve?", ["Stay calm", "Say what I think", "Reach an agreement"]],
         ["How much time do you have to prepare?", ["A few minutes", "A day or two", "Several weeks"]],
         ["What is the worst that could happen?", ["An awkward moment", "Financial loss", "Damaged relationship"]]],
    summary: (s, me) => `Demo summary${s ? ` for: ${s}` : ""}${me ? `. Traits taken into account: ${me}` : ""}. The real version describes here how your traits interact.`,
    watch: "Demo: the real version names the trap typical for your combination of traits.",
    first: "Write down in one sentence what you want to achieve.",
    points: [
      ["prepare", "Goal in one sentence", "Write down what you want to achieve.", 2, null],
      ["prepare", "Three facts", "Collect 2-3 concrete examples or arguments.", 5, null],
      ["prepare", "Good-enough minimum", "Decide the least you would be happy with.", 3, null],
      ["prepare", "Time and place", "Pick a calm time and a place where you won't be interrupted.", 3, null],
      ["prepare", "Rehearse the opener", "Say your first sentence out loud.", 2, "I'd like to talk about this because it matters to me."],
      ["do", "Opening", "Start by stating your goal.", 1, "It seems this isn't working well right now, what do you think?"],
      ["do", "One point at a time", "Give one example at a time, not all of them.", 3, null],
      ["do", "Ask back", "Ask for their view and listen to the end.", 3, "How do you see this?"],
      ["do", "Pause", "If tension rises, ask for a short break.", 1, "I'd like a minute to think, then I'll continue."],
      ["do", "Sum up", "Say out loud what you agreed on.", 2, "So this is what we agreed: …"],
      ["after", "Note", "Write down briefly what was said and the next step.", 5, null],
      ["after", "Rest", "Give yourself 10 minutes before moving on to anything else.", 10, null],
    ],
    assumptions: ["There is no immediate danger or violence involved.", "You can choose when to have the conversation."],
    clarify: ["What is really at stake for you?", "Have you had a similar conversation with them before?"],
    safetyComingOut: "With coming out, your safety comes first. If a reaction could be dangerous, there is no rush, and you can choose whom to tell first.",
    safetyHealth: "For health matters this is not medical advice: ask your doctor about treatment decisions.",
  },
};

const label = (item, lang) => item[lang] || item.hu;

/** Short readable summary of a selection, shared by the summary screen and the demo text. */
export function describeSelection(ids, custom, groups, lang) {
  const names = ids.map((id) => byId(groups, id)).filter(Boolean).map((i) => label(i, lang));
  return [...names, ...custom].join(", ");
}

export async function respond(input, round = 0) {
  await new Promise((r) => setTimeout(r, 600));
  const L = T[input.lang] || T.hu;
  const thin = (input.description || "").trim().length < 40 && !(input.goal || "").trim() && !(input.answers || []).length;
  if (round < MAX_ROUNDS && thin && !input.skip) {
    return { status: "needs_info", questions: L.qs.slice(0, round === 0 ? 3 : 2).map(([text, quick], i) => ({ id: `q${i + 1}`, text, quick })) };
  }
  const sit = describeSelection(input.situations, input.customSituations, SITUATION_GROUPS, input.lang);
  const points = (input.steps ? L.points : L.points.slice(0, 10)).map(([phase, title, action, minutes, say]) => ({ phase, title, action, minutes, say }));
  const safety = [];
  if (input.situations.includes("coming_out")) safety.push(L.safetyComingOut);
  if (input.situations.includes("chronic_illness")) safety.push(L.safetyHealth);
  return {
    status: "ready",
    summary: L.summary(sit, (input.meLabels || []).join(", ")),
    watch_out_for: L.watch, first_step: L.first, points,
    assumptions: input.skip ? L.assumptions : [],
    to_clarify: L.clarify,
    ...(safety.length ? { safety_note: safety.join(" ") } : {}),
  };
}
