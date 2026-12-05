// Run: deno test tests/   (plain ES modules, no build step)
import { assert, assertEquals } from "jsr:@std/assert@1";
import { addCustom, cleanCustom, flat, RELATIONS, SITUATION_GROUPS, TONES, TRAIT_GROUPS, CUSTOM_MAX_ITEMS, CUSTOM_MAX_LEN } from "../src/js/data.js";
import { STRINGS } from "../src/js/i18n.js";
import { respond, MAX_ROUNDS } from "../src/js/mock.js";
import { generate, ApiError } from "../src/js/api.js";


Deno.test("every item has a unique id and both languages", () => {
  for (const groups of [TRAIT_GROUPS, SITUATION_GROUPS]) {
    const ids = flat(groups).map((i) => i.id);
    assertEquals(new Set(ids).size, ids.length);
    for (const g of groups) { assert(g.label.hu && g.label.en); for (const i of g.items) assert(i.hu && i.en, i.id); }
  }
  for (const list of [RELATIONS, TONES]) for (const i of list) assert(i.hu && i.en, i.id);
});

Deno.test("HU and EN UI strings have the same keys and types", () => {
  assertEquals(Object.keys(STRINGS.hu).sort(), Object.keys(STRINGS.en).sort());
  for (const k of Object.keys(STRINGS.hu)) {
    assertEquals(typeof STRINGS.hu[k], typeof STRINGS.en[k], k);
    if (Array.isArray(STRINGS.hu[k])) assertEquals(STRINGS.hu[k].length, STRINGS.en[k].length, k);
  }
});

Deno.test("the lists contain what the user asked for", () => {
  const trait = flat(TRAIT_GROUPS).map((i) => i.hu);
  for (const x of ["szétszórt", "félénk, zárkózott", "imposztor szindróma", "lámpaláz", "hirtelenharagú"]) assert(trait.includes(x), x);
  assertEquals(flat(TRAIT_GROUPS).length, 18);
  assertEquals(flat(SITUATION_GROUPS).length, 15);
});

Deno.test("custom items are cleaned, limited and de-duplicated", () => {
  assertEquals(cleanCustom("  a\u200b  b\n\tc  "), "a b c");
  assertEquals(cleanCustom("x".repeat(100)).length, CUSTOM_MAX_LEN);
  assertEquals(addCustom([], "a"), []); // too short
  assertEquals(addCustom(["Szorongás"], "szorongás"), ["Szorongás"]); // case-insensitive duplicate
  let list = [];
  for (let i = 0; i < 20; i++) list = addCustom(list, `tétel ${i}`);
  assertEquals(list.length, CUSTOM_MAX_ITEMS);
});

const base = (over = {}) => ({ lang: "hu", situations: ["raise"], customSituations: [], me: [], customMe: [], meLabels: [], other: [], customOther: [], relation: "", tone: "empathetic", steps: false, description: "", goal: "", answers: [], skip: false, ...over });

Deno.test("thin input first yields questions, rich input answers directly", async () => {
  const q = await respond(base(), 0);
  assertEquals(q.status, "needs_info");
  assert(q.questions.length >= 2 && q.questions.every((x) => x.id && x.text && x.quick.length));
  const r = await respond(base({ description: "Holnap megbeszélésem van a főnökömmel, fizetésemelést szeretnék kérni." }), 0);
  assertEquals(r.status, "ready");
  assert(r.points.length >= 10 && r.points.length <= 15);
  assert(r.points.every((x) => x.title && x.action && ["prepare", "do", "after"].includes(x.phase)));
});

Deno.test("skipping or reaching the round limit always ends with advice + assumptions", async () => {
  const skipped = await respond(base({ skip: true }), 1);
  assertEquals(skipped.status, "ready");
  assert(skipped.assumptions.length > 0);
  assertEquals((await respond(base(), MAX_ROUNDS)).status, "ready");
});

Deno.test("sensitive situations get a safety note; steps mode gives more steps", async () => {
  const r = await respond(base({ situations: ["coming_out", "chronic_illness"], description: "x".repeat(50) }), 0);
  assert(r.safety_note.length > 20);
  const plain = await respond(base({ description: "x".repeat(50), steps: false }), 0);
  const stepped = await respond(base({ description: "x".repeat(50), steps: true }), 0);
  assert(stepped.points.length > plain.points.length);
  assert(plain.points.length >= 10 && stepped.points.length <= 15);
  const en = await respond(base({ lang: "en", description: "x".repeat(50) }), 0);
  assert(/Demo/.test(en.summary));
});

Deno.test("api client: maps success and failures", async () => {
  const resp = (status, body) => () => Promise.resolve(new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
  const input = base({ meLabels: ["x"] });
  assertEquals((await generate(input, 0, { demo: false, fetchImpl: resp(200, { status: "ready", points: [] }) })).status, "ready");
  assertEquals((await generate(input, 0, { demo: false, fetchImpl: resp(200, { status: "crisis", message: "m" }) })).status, "crisis");
  const code = async (f) => { try { await generate(input, 0, { demo: false, fetchImpl: f }); } catch (e) { assert(e instanceof ApiError); return e.code; } };
  assertEquals(await code(resp(404, "<html>")), "unavailable"); // no AI service behind the URL (e.g. not deployed yet)
  assertEquals(await code(resp(429, { error: "x", code: "rate_limited" })), "rate_limited");
  assertEquals(await code(resp(503, { error: "x", code: "not_configured" })), "not_configured");
  assertEquals(await code(() => Promise.reject(new Error("offline"))), "network");
});

Deno.test("api client sends the selection but never prompts", async () => {
  let sent;
  await generate(base({ meLabels: ["secret label"] }), 1, { demo: false, fetchImpl: (_u, init) => { sent = JSON.parse(init.body); return Promise.resolve(new Response("{\"status\":\"ready\"}")); } });
  assertEquals(sent.round, 1);
  assertEquals(sent.situations, ["raise"]);
  assert(!("systemPrompt" in sent) && !("meLabels" in sent));
});

