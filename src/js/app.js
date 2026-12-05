import { TRAIT_GROUPS, SITUATION_GROUPS, RELATIONS, TONES, byId, flat, addCustom, cleanCustom, CUSTOM_MAX_LEN } from "./data.js";
import { STRINGS, detectLang, SUPPORTED } from "./i18n.js";
import { describeSelection } from "./mock.js";
import { generate, isDemo, ApiError } from "./api.js";

// ---------------------------------------------------------------- small DOM helpers (text only, never innerHTML)
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return n;
}

// ---------------------------------------------------------------- state
const LIB_KEY = "szitu_custom_v1";
const loadLib = () => {
  try {
    const l = JSON.parse(localStorage.getItem(LIB_KEY) || "{}");
    const clean = (a) => (Array.isArray(a) ? a.reduce((acc, x) => addCustom(acc, x), []) : []);
    return { situations: clean(l.situations), traits: clean(l.traits) };
  } catch { return { situations: [], traits: [] }; }
};
const saveLib = () => { try { localStorage.setItem(LIB_KEY, JSON.stringify(state.lib)); } catch { /* private mode */ } };

const state = {
  lang: detectLang(),
  answerLang: "",            // "" = same as the interface language
  step: 0,
  phase: "form",             // form | loading | questions | result | error
  lib: loadLib(),            // the user's own items, remembered between visits
  sel: { situations: new Set(), me: new Set(), other: new Set() },       // selected built-in ids
  selCustom: { situations: new Set(), me: new Set(), other: new Set() }, // selected own labels
  adding: "",                // which picker has its "+" input open
  relation: "", tone: "empathetic", steps: false, stepsTouched: false,
  description: "", goal: "", error: "",
  round: 0, answers: [], questions: [], result: null, skip: false, demo: isDemo(), errorCode: "",
};

const t = () => STRINGS[state.lang];
const lbl = (item) => item[state.lang] || item.hu;
const TOTAL_STEPS = 4;
let focusKey = null; // element to focus after the next render

// ---------------------------------------------------------------- derived data
function autoSteps() {
  const withSteps = new Set(flat(TRAIT_GROUPS).filter((i) => i.steps).map((i) => i.id));
  return [...state.sel.me].some((id) => withSteps.has(id));
}
const stepsOn = () => (state.stepsTouched ? state.steps : autoSteps());

function collectInput() {
  const labels = (set, groups) => [...set].map((id) => byId(groups, id)).filter(Boolean).map(lbl);
  return {
    lang: state.answerLang || state.lang,
    situations: [...state.sel.situations], customSituations: [...state.selCustom.situations],
    me: [...state.sel.me], customMe: [...state.selCustom.me],
    meLabels: [...labels(state.sel.me, TRAIT_GROUPS), ...state.selCustom.me],
    other: [...state.sel.other], customOther: [...state.selCustom.other],
    relation: state.relation, tone: state.tone, steps: stepsOn(),
    description: state.description.trim(), goal: state.goal.trim(),
    answers: state.answers, skip: state.skip,
  };
}

// ---------------------------------------------------------------- components
function chip(text, pressed, onClick, key, extra) {
  return el("button", { type: "button", class: "chip" + (pressed ? " is-on" : ""), "aria-pressed": String(pressed), "data-fk": key, onclick: onClick, ...extra }, text);
}

/** Multi-select picker: built-in groups + the user's own items + a "+" button. */
function picker({ id, groups, builtIn, own, ownSel, libKey }) {
  const root = el("div", { class: "space-y-4" });
  for (const g of groups) {
    root.append(el("fieldset", { class: "space-y-2" },
      el("legend", { class: "group-title", text: g.label[state.lang] }),
      el("div", { class: "flex flex-wrap gap-2" }, g.items.map((it) => chip(lbl(it), builtIn.has(it.id), () => {
        builtIn.has(it.id) ? builtIn.delete(it.id) : builtIn.add(it.id);
        focusKey = `${id}:${it.id}`; render();
      }, `${id}:${it.id}`)))));
  }
  const ownChips = state.lib[libKey].map((name) => el("span", { class: "inline-flex items-center gap-1" },
    chip(name, ownSel.has(name), () => { ownSel.has(name) ? ownSel.delete(name) : ownSel.add(name); focusKey = `${id}:own:${name}`; render(); }, `${id}:own:${name}`),
    el("button", { type: "button", class: "chip-x", "aria-label": t().remove(name), onclick: () => {
      state.lib[libKey] = state.lib[libKey].filter((x) => x !== name);
      for (const s of Object.values(state.selCustom)) s.delete(name);
      saveLib(); focusKey = `${id}:add`; render();
    } }, "✕")));

  const adder = state.adding === id
    ? el("form", { class: "flex flex-wrap items-center gap-2", onsubmit: (e) => {
        e.preventDefault();
        const input = e.target.elements.own;
        const label = cleanCustom(input.value);
        if (label.length >= 2) {
          const before = state.lib[libKey];
          const next = addCustom(before, label);
          state.lib[libKey] = next;
          const stored = next.find((x) => x.toLowerCase() === label.toLowerCase()); // existing or new spelling
          ownSel.add(stored);
          saveLib();
        }
        state.adding = ""; focusKey = `${id}:add`; render();
      } },
      el("input", { name: "own", class: "field flex-1 min-w-[10rem]", maxlength: String(CUSTOM_MAX_LEN), placeholder: t().addPlaceholder, "aria-label": t().add, required: true, "data-fk": `${id}:input` }),
      el("button", { type: "submit", class: "btn btn-primary", text: t().addOk }),
      el("button", { type: "button", class: "btn", text: t().cancel, onclick: () => { state.adding = ""; focusKey = `${id}:add`; render(); } }))
    : el("button", { type: "button", class: "chip chip-plus", "data-fk": `${id}:add`, "aria-label": t().add, title: t().add, onclick: () => { state.adding = id; focusKey = `${id}:input`; render(); } }, "+");
  if (state.adding === id) focusKey = `${id}:input`;

  root.append(el("div", { class: "flex flex-wrap items-center gap-2" }, ownChips, adder));
  return root;
}

function section(title, hint, ...body) {
  return el("section", { class: "space-y-4" },
    el("h2", { class: "text-xl font-bold", tabindex: "-1", id: "step-heading", text: title }),
    hint ? el("p", { class: "muted text-sm", text: hint }) : null, body);
}

const textField = (id, label, value, placeholder, onInput, rows) => el("div", { class: "space-y-1" },
  el("label", { for: id, class: "block text-sm font-semibold", text: label }),
  el("textarea", { id, rows: String(rows), class: "field w-full", maxlength: "1500", placeholder, oninput: (e) => onInput(e.target.value) }, value));

// ---------------------------------------------------------------- form steps
function stepSituation() {
  return section(t().sitTitle, t().sitHint,
    picker({ id: "sit", groups: SITUATION_GROUPS, builtIn: state.sel.situations, own: state.lib.situations, ownSel: state.selCustom.situations, libKey: "situations" }),
    textField("desc", t().descLabel, state.description, t().descPlaceholder, (v) => { state.description = v; }, 4),
    textField("goal", t().goalLabel, state.goal, t().goalPlaceholder, (v) => { state.goal = v; }, 2),
    state.error ? el("p", { class: "error", role: "alert", text: state.error }) : null);
}

const stepMe = () => section(t().meTitle, t().meHint,
  picker({ id: "me", groups: TRAIT_GROUPS, builtIn: state.sel.me, own: state.lib.traits, ownSel: state.selCustom.me, libKey: "traits" }));

function stepOther() {
  const sel = el("select", { id: "relation", class: "field", onchange: (e) => { state.relation = e.target.value; } },
    el("option", { value: "", text: t().relationNone }),
    RELATIONS.map((r) => el("option", { value: r.id, selected: state.relation === r.id }, lbl(r))));
  return section(t().otherTitle, t().otherHint,
    el("div", { class: "space-y-1" }, el("label", { for: "relation", class: "block text-sm font-semibold", text: t().relationLabel }), sel),
    picker({ id: "other", groups: TRAIT_GROUPS, builtIn: state.sel.other, own: state.lib.traits, ownSel: state.selCustom.other, libKey: "traits" }));
}

function stepStyle() {
  const auto = autoSteps() && !state.stepsTouched;
  const on = stepsOn();
  const langSel = el("select", { id: "alang", class: "field", onchange: (e) => { state.answerLang = e.target.value === state.lang ? "" : e.target.value; } },
    SUPPORTED.map((l) => el("option", { value: l, selected: (state.answerLang || state.lang) === l }, l.toUpperCase())));
  const sit = describeSelection([...state.sel.situations], [...state.selCustom.situations], SITUATION_GROUPS, state.lang);
  const me = collectInput().meLabels.join(", ");
  const other = describeSelection([...state.sel.other], [...state.selCustom.other], TRAIT_GROUPS, state.lang);
  return section(t().styleTitle, null,
    el("fieldset", { class: "space-y-2" }, el("legend", { class: "group-title", text: t().toneLabel }),
      el("div", { class: "flex flex-wrap gap-2", role: "radiogroup" }, TONES.map((tone) =>
        el("button", { type: "button", role: "radio", "aria-checked": String(state.tone === tone.id), "data-fk": `tone:${tone.id}`,
          class: "chip" + (state.tone === tone.id ? " is-on" : ""), onclick: () => { state.tone = tone.id; focusKey = `tone:${tone.id}`; render(); } }, lbl(tone))))),
    el("div", { class: "space-y-1" },
      chip(t().stepsToggle, on, () => { state.stepsTouched = true; state.steps = !on; focusKey = "steps"; render(); }, "steps"),
      el("p", { class: "muted text-xs", text: t().stepsHint + (auto ? " " + t().stepsAuto : "") })),
    el("div", { class: "space-y-1" }, el("label", { for: "alang", class: "block text-sm font-semibold", text: t().answerLang }), langSel),
    el("div", { class: "card space-y-1 text-sm" }, el("h3", { class: "font-bold", text: t().summary }),
      sit ? el("p", {}, el("strong", { text: t().summarySituations + ": " }), sit) : null,
      me ? el("p", {}, el("strong", { text: t().summaryMe + ": " }), me) : null,
      other ? el("p", {}, el("strong", { text: t().summaryOther + ": " }), other) : null));
}

function form() {
  const steps = [stepSituation, stepMe, stepOther, stepStyle];
  const last = state.step === TOTAL_STEPS - 1;
  const nav = el("div", { class: "flex items-center justify-between gap-3 pt-2" },
    state.step > 0 ? el("button", { type: "button", class: "btn", text: t().back, onclick: () => go(state.step - 1) }) : el("span"),
    el("button", { type: "button", class: "btn btn-primary", text: last ? t().submit : t().next, onclick: last ? submit : () => go(state.step + 1) }));
  const dots = el("ol", { class: "flex gap-2", "aria-label": t().stepOf(state.step + 1, TOTAL_STEPS) },
    t().steps.map((name, i) => el("li", { class: "step-dot" + (i === state.step ? " is-on" : i < state.step ? " is-done" : ""), "aria-current": i === state.step ? "step" : false, text: name })));
  return el("div", { class: "space-y-5" }, el("p", { class: "muted text-sm", text: t().stepOf(state.step + 1, TOTAL_STEPS) }), dots, steps[state.step](), nav);
}

function go(step) {
  if (state.step === 0 && step > 0) {
    const ok = state.sel.situations.size + state.selCustom.situations.size > 0 || state.description.trim().length >= 10;
    state.error = ok ? "" : t().needSomething;
    if (!ok) { render(); return; }
  }
  state.step = step; state.focusHeading = true; render();
  window.scrollTo({ top: 0 });
}

// ---------------------------------------------------------------- request flow
async function submit() {
  state.round = 0; state.answers = []; state.skip = false;
  await ask();
}
async function ask() {
  state.phase = "loading"; state.focusHeading = true; render();
  try {
    const res = await generate(collectInput(), state.round, { demo: state.demo });
    if (res.status === "needs_info") { state.questions = res.questions; state.phase = "questions"; }
    else if (res.status === "ready") { state.result = res; state.phase = "result"; }
    else { state.result = res; state.phase = res.status === "crisis" ? "crisis" : "blocked"; }
  } catch (e) {
    console.error(e); state.errorCode = e instanceof ApiError ? e.code : "error"; state.phase = "error";
  }
  state.focusHeading = true; render(); window.scrollTo({ top: 0 });
}

function questionsView() {
  const answers = {};
  const blocks = state.questions.map((q) => {
    const input = el("input", { class: "field w-full", placeholder: t().answerPlaceholder, "aria-label": q.text, maxlength: "300", oninput: (e) => { answers[q.id] = e.target.value; } });
    return el("div", { class: "card space-y-2" }, el("p", { class: "font-semibold", text: q.text }),
      el("div", { class: "flex flex-wrap gap-2" }, q.quick.map((qa) => el("button", { type: "button", class: "chip", onclick: () => { input.value = qa; answers[q.id] = qa; } }, qa))),
      input);
  });
  return el("div", { class: "space-y-4" },
    el("h2", { class: "text-xl font-bold", tabindex: "-1", id: "step-heading", text: t().questionsTitle }),
    el("p", { class: "muted text-sm", text: t().questionsHint }), blocks,
    el("div", { class: "flex flex-wrap gap-3" },
      el("button", { type: "button", class: "btn btn-primary", text: t().sendAnswers, onclick: () => {
        for (const q of state.questions) { const a = (answers[q.id] || "").trim(); if (a) state.answers.push({ q: q.text, a }); }
        state.round += 1; ask();
      } }),
      el("button", { type: "button", class: "btn", text: t().skipQuestions, onclick: () => { state.skip = true; state.round += 1; ask(); } })));
}

function list(items) { return el("ul", { class: "list-disc pl-5 space-y-1" }, items.map((x) => el("li", { text: x }))); }

function pointCard(p, n) {
  return el("li", { class: "card space-y-1", value: n },
    el("div", { class: "flex flex-wrap items-baseline gap-2" },
      el("span", { class: "num", "aria-hidden": "true", text: String(n) }),
      el("h4", { class: "font-bold", text: p.title }),
      p.minutes ? el("span", { class: "muted text-xs", text: t().minutes(p.minutes) }) : null),
    el("p", { text: p.action }),
    p.say ? el("p", { class: "quote text-sm" }, el("span", { class: "muted not-italic", text: t().say + ": " }), `“${p.say}”`) : null);
}

function resultView() {
  const r = state.result;
  let n = 0;
  const phases = ["prepare", "do", "after"].map((ph) => {
    const items = r.points.filter((p) => p.phase === ph);
    if (!items.length) return null;
    return el("section", { class: "space-y-2" },
      el("h3", { class: "group-title", text: t().phases[ph] }),
      el("ul", { class: "space-y-2" }, items.map((p) => pointCard(p, ++n))));
  });
  return el("div", { class: "space-y-5" },
    el("h2", { class: "text-xl font-bold", tabindex: "-1", id: "step-heading", text: t().resultTitle }),
    r.safety_note ? el("div", { class: "card safety", role: "note" }, el("strong", { text: t().safety + ": " }), r.safety_note) : null,
    el("div", { class: "card space-y-2" }, el("h3", { class: "group-title", text: t().summaryTitle }), el("p", { text: r.summary }),
      r.watch_out_for ? el("p", { class: "text-sm" }, el("strong", { text: t().watchOut + ": " }), r.watch_out_for) : null),
    r.first_step ? el("div", { class: "card is-recommended" }, el("h3", { class: "group-title", text: t().firstStep }), el("p", { class: "font-semibold", text: r.first_step })) : null,
    el("h3", { class: "text-lg font-bold", text: t().pointsTitle(r.points.length) }), phases,
    r.assumptions.length ? el("div", { class: "card" }, el("h3", { class: "group-title", text: t().assumptions }), list(r.assumptions)) : null,
    r.to_clarify.length ? el("div", { class: "card" }, el("h3", { class: "group-title", text: t().toClarify }), list(r.to_clarify)) : null,
    el("div", { class: "flex flex-wrap gap-3" },
      el("button", { type: "button", class: "btn", text: t().editInput, onclick: () => { state.phase = "form"; state.step = 3; state.focusHeading = true; render(); } }),
      el("button", { type: "button", class: "btn btn-primary", text: t().startOver, onclick: reset })));
}

function messageView(title, text, ...actions) {
  return el("div", { class: "space-y-4" },
    el("h2", { class: "text-xl font-bold", tabindex: "-1", id: "step-heading", text: title }),
    el("div", { class: "card " + (state.phase === "crisis" ? "safety" : ""), role: state.phase === "error" ? "alert" : "note" }, el("p", { text })),
    el("div", { class: "flex flex-wrap gap-3" }, actions));
}

function errorText() {
  const m = { unavailable: t().errUnavailable, not_configured: t().errNotConfigured, rate_limited: t().errRate, busy: t().errBusy, network: t().errNetwork };
  return m[state.errorCode] || t().errGeneric;
}

function reset() {
  Object.values(state.sel).forEach((s) => s.clear()); Object.values(state.selCustom).forEach((s) => s.clear());
  Object.assign(state, { step: 0, phase: "form", relation: "", tone: "empathetic", steps: false, stepsTouched: false, description: "", goal: "", error: "", round: 0, answers: [], questions: [], result: null, skip: false, adding: "" });
  state.focusHeading = true; render(); window.scrollTo({ top: 0 });
}

// ---------------------------------------------------------------- shell
function header() {
  return el("header", { class: "flex flex-wrap items-start justify-between gap-3" },
    el("div", {}, el("h1", { class: "text-2xl font-extrabold", text: t().appName }), el("p", { class: "muted text-sm", text: t().tagline })),
    el("div", { class: "flex gap-1", role: "group", "aria-label": t().lang },
      SUPPORTED.map((l) => el("button", { type: "button", class: "chip" + (state.lang === l ? " is-on" : ""), "aria-pressed": String(state.lang === l), lang: l,
        onclick: () => { state.lang = l; document.documentElement.lang = l; focusKey = `lang:${l}`; render(); }, "data-fk": `lang:${l}` }, l.toUpperCase()))));
}

function render() {
  const app = document.getElementById("app");
  const scrollY = window.scrollY;
  document.title = t().appName;
  const body = state.phase === "form" ? form()
    : state.phase === "loading" ? el("p", { class: "muted", role: "status", tabindex: "-1", id: "step-heading", text: t().thinking })
    : state.phase === "questions" ? questionsView()
    : state.phase === "result" ? resultView()
    : state.phase === "crisis" ? messageView(t().crisisTitle, state.result.message, el("button", { type: "button", class: "btn", text: t().editInput, onclick: () => { state.phase = "form"; state.focusHeading = true; render(); } }))
    : state.phase === "blocked" ? messageView(t().errorTitle, t().blocked, el("button", { type: "button", class: "btn", text: t().editInput, onclick: () => { state.phase = "form"; state.focusHeading = true; render(); } }))
    : messageView(t().errorTitle, errorText(),
        el("button", { type: "button", class: "btn btn-primary", text: t().retry, onclick: ask }),
        el("button", { type: "button", class: "btn", text: t().tryDemo, onclick: () => { state.demo = true; state.round = 0; state.answers = []; ask(); } }));
  app.replaceChildren(header(),
    state.demo ? el("p", { class: "banner", text: t().demoOn }) : null, body,
    el("footer", { class: "muted text-xs space-y-1 pt-6" }, el("p", { text: t().disclaimer }), el("p", { text: t().privacy })));
  if (state.focusHeading) { state.focusHeading = false; const h = document.getElementById("step-heading"); if (h) h.focus({ preventScroll: true }); }
  else if (focusKey) { const n = app.querySelector(`[data-fk="${CSS.escape(focusKey)}"]`); if (n) n.focus({ preventScroll: true }); window.scrollTo({ top: scrollY }); }
  focusKey = null;
}

document.documentElement.lang = state.lang;
render();
