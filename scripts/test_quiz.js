#!/usr/bin/env node
// Pruebas del test «¿Cuál me conviene?» (web/quiz-engine.js + web/planes.js).
//   node scripts/test_quiz.js            comprobaciones de datos y barrido de respuestas
//   node scripts/test_quiz.js perfiles   además, imprime lo que se recomienda a unos cuantos perfiles
// N=300 SEED=5 cambian el tamaño y la semilla del barrido: así se reparte en varios procesos a la vez
"use strict";
const path = require("path"), W = path.join(__dirname, "..", "web");
global.window = {};
for (const f of ["config.js", "data.js", "planes.js"]) require(path.join(W, f));
const E = require(path.join(W, "quiz-engine.js"));
const { AA_CONFIG: C, AA_DATA: D, AA_PLANS: P } = window;

/* ---- Notas por grupo, como las calcula app.js ---- */
const MET = new Map(D.metrics.map((m) => [m.id, m])), N = D.models.length, st = {};
const stat = (id) => (st[id] ||= (() => { const m = MET.get(id), v = D.models.map((x) => x.v[id]).filter((x) => x != null), log = m.log && v.every((x) => x > 0), t = v.map((x) => (log ? Math.log10(x) : x)); return { a: Math.min(...t), b: Math.max(...t), log }; })());
const norm = (id, v) => { const s = stat(id), t = Math.max(0, Math.min(1, ((s.log ? Math.log10(v) : v) - s.a) / (s.b - s.a || 1))); return 100 * (MET.get(id).hib ? t : 1 - t); };
const group = (v, gid) => {
  let sw = 0, acc = 0, cw = 0;
  for (const [id, w] of C.groups.find((g) => g.id === gid).metrics) { const m = MET.get(id); if (!m || m.n < Math.ceil(N * C.coverageThreshold)) continue; cw += w; if (v[id] != null) { sw += w; acc += w * norm(id, v[id]); } }
  return sw && sw >= cw * C.minGroupWeight ? acc / sw : null;
};
const cache = new Map();
const ctx = {
  models: [...D.models, ...P.extraModels].map((m) => ({ name: m.name, family: m.family, effort: m.effort, v: m.v })),
  groupScore: (m, g) => { const k = m.name + m.effort + g; if (!cache.has(k)) cache.set(k, group(m.v, g)); return cache.get(k); },
  generalScore: (m) => (m.v.intelligence_index == null ? null : norm("intelligence_index", m.v.intelligence_index)),
  modelMult: (f) => C.pricing.modelMult[f] ?? 1,
};
const TODAY = P.checked;
const run = (a, lite, today = TODAY) => E.recommend({ ...P, today, plans: P.plans.filter((p) => !(p.cliOnly && a.terminal !== "yes") && !(p.requires && !p.requires.includes(a.student))) }, ctx, a, lite);

let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; if (fails <= 25) console.log("FALLA:", msg); } };

/* ---- Datos ---- */
const ids = new Set(P.plans.map((p) => p.id)), feats = new Set(P.featureList.map((f) => f.id)), sits = new Set([...P.situations.map((s) => s.id), "student", "teacher", "school"]);
const fams = new Set(ctx.models.map((m) => m.family));
ok(ids.size === P.plans.length, "ids de plan repetidos");
for (const p of P.plans) {
  ok(Number.isFinite(p.eur) && p.eur >= 0, `${p.id}: precio ${p.eur}`);
  ok(p.cap && (p.cap.usd > 0 || p.cap.chats >= 0 || p.cap.tasks >= 0), `${p.id}: sin capacidad`);
  ok(p.limits && p.modelsText && p.url && p.sources.length, `${p.id}: faltan textos o fuentes`);
  for (const f of Object.keys(p.models)) ok(fams.has(f), `${p.id}: familia desconocida ${f}`);
  for (const [k, v] of Object.entries(p.feats)) { ok(feats.has(k), `${p.id}: función desconocida ${k}`); const x = E.featVal(p, k); ok(x === null || [0, 0.5, 1].includes(x), `${p.id}: valor raro en ${k}`); }
  for (const k of feats) ok(k in p.feats, `${p.id}: no dice nada de ${k}`);
  ok([0, 1, 2, 3].includes(p.privacy.level) && p.privacy.train && p.privacy.keep && p.privacy.where, `${p.id}: privacidad incompleta`);
}
for (const d of P.discounts) { for (const x of d.plans) ok(ids.has(x), `${d.id}: plan ${x} no existe`); for (const n of d.needs) ok(sits.has(n), `${d.id}: situación ${n} no existe`); ok(/^https:/.test(d.url), `${d.id}: sin enlace`); ok(d.eur <= Math.max(...d.plans.map((x) => { const p = P.plans.find((q) => q.id === x); return p ? p.eur * (p.minSeats || 1) : 0; })) , `${d.id}: el descuento no abarata`); }
for (const s of P.situations) ok(P.discounts.some((d) => d.needs.includes(s.id) && d.open && d.spain), `situación ${s.id}: no sirve para ningún descuento`);
for (const t of P.tips) for (const x of t.plans || []) ok(ids.has(x), `truco «${t.t}»: plan ${x} no existe`);

// Avisos: ofertas a punto de caducar y datos de planes viejos (no son fallos)
const now = new Date().toISOString().slice(0, 10), days = (d) => Math.round((new Date(d) - new Date(now)) / 864e5);
for (const d of P.discounts) if (d.until && days(d.until) < 30) console.log(`AVISO: «${d.t}» (${d.id}) ${days(d.until) < 0 ? "caducó" : "caduca"} el ${d.until}`);
if (days(P.checked) < -45) console.log(`AVISO: planes.js se revisó el ${P.checked}; toca comprobar precios, límites y descuentos`);

/* ---- Descuentos ---- */
const base = { uses: ["study"], volume: "mid", budget: 25, student: "no", situations: [], privacy: 0, features: [], terminal: "no", apps: "two", priority: "quality" };
const price = (id, a, today = TODAY) => E.priceFor(P.plans.find((p) => p.id === id), { ...P, today }, { ...base, ...a });
ok(price("google-ai-pro", { student: "uni" }).now === 5.49, "AI Pro de estudiante");
ok(price("google-ai-plus", { student: "uni" }).now === 0, "AI Plus gratis de estudiante");
ok(price("google-ai-plus", { student: "uni" }, "2027-01-01").now === 4.99, "AI Plus de estudiante debe caducar solo");
ok(price("google-ai-plus", { student: "uni" }).after === 4.99, "AI Plus: precio después del año gratis");
ok(price("chatgpt-plus", { student: "uni" }).now === 23, "ChatGPT Plus no tiene descuento de estudiante en España");
ok(price("google-ai-pro", { student: "school" }).discount === null, "instituto: sin tarifa universitaria");
ok(Math.abs(price("claude-ultra", { situations: ["oss"] }).avg - 217.8 / 2) < 0.01, "Ultra: 6 meses gratis son media cuota de media al año");
ok(price("google-ai-pro", { situations: ["family", "annual"] }).now === 9.17, "familia y anual");

/* ---- Barrido: respuestas al azar, siempre las mismas ---- */
let seed = +(process.env.SEED || 7); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)], some = (a, n) => a.slice().sort(() => rnd() - 0.5).slice(0, n);
const USES = Object.keys(E.USES), ASK = P.featureList.filter((f) => f.ask).map((f) => f.id), wins = new Map(), nCards = { 1: 0, 2: 0, 3: 0 }, nSteps = [], nWorth = []; let slow = 0;
const T0 = Date.now(), total = +(process.env.N || 600); let worst = 0;
for (let i = 0; i < total; i++) {
  const a = { uses: some(USES, 1 + Math.floor(rnd() * 4)), volume: pick(["low", "mid", "high", "max"]), budget: pick([0, 10, 25, 50, 120, 250, Infinity]), student: pick(["uni", "school", "teacher", "no"]), situations: some(P.situations.map((s) => s.id), Math.floor(rnd() * 3)), privacy: pick([0, 1, 2, 3]), features: some(ASK, Math.floor(rnd() * 5)), terminal: pick(["yes", "no"]), apps: pick(["one", "two", "any"]), priority: pick(["quality", "usage", "price", "features", "privacy"]) };
  const t = Date.now(), r = run(a), tag = JSON.stringify({ ...a, budget: String(a.budget) }), all = [r.main, ...r.alts.map((x) => x.b)]; worst = Math.max(worst, Date.now() - t);
  ok(r.main, `sin recomendación: ${tag}`); if (!r.main) continue;
  for (const b of all) {
    ok(Number.isFinite(b.total) && E.DIMS.every((k) => Number.isFinite(b.s[k]) && b.s[k] >= -5 && b.s[k] <= 101), `nota rara ${b.ids} ${JSON.stringify(b.s)}: ${tag}`);
    ok(b.ids.length <= { one: 1, two: 2, any: 3 }[a.apps], `demasiadas apps ${b.ids}: ${tag}`);
    ok(new Set(b.cards.map((c) => c.plan.co)).size === b.cards.length, `dos planes de la misma empresa ${b.ids}`);
    ok(a.terminal === "yes" || !b.cards.some((c) => c.plan.cliOnly), `plan de terminal sin terminal: ${tag}`);
    ok(b.cards.every((c) => !c.price.discount || E.discountApplies(c.price.discount, a, TODAY)), `descuento que no toca ${b.ids}: ${tag}`);
    if (r.inBudget) ok(b.avg <= a.budget + 0.51, `se pasa del presupuesto (${b.avg}) ${b.ids}: ${tag}`);
  }
  ok(new Set(all.map((b) => b.ids.slice().sort().join())).size === all.length, `opciones repetidas: ${tag}`);
  ok(r.inBudget, `nada entra en el presupuesto (siempre hay planes gratis): ${tag}`);
  ok(r.main.privGap === 0 || r.unmet.some((u) => u.k === "privacy"), `privacidad incumplida sin avisar: ${tag}`);
  ok(r.main.covered >= 0.9 || r.unmet.some((u) => u.k === "usage"), `uso que no cabe sin avisar: ${tag}`);
  // «¿Y si…?»: se comprueba en una de cada tres respuestas
  if (i % 3 === 0) {
    const t1 = Date.now(); const cedible = E.explore(run, a, { cede: [], budget: null }).rows.map((q) => q.id); slow = Math.max(slow, Date.now() - t1); const st = { cede: some(cedible, Math.floor(rnd() * 3)), budget: pick([null, ...E.TIERS]) };
    const x = E.explore(run, a, st), at = (b) => x.steps.find((q) => q.budgets.includes(b)), tg = tag + JSON.stringify(st), want = st.budget === null ? a.budget : st.budget;
    ok(E.explore(run, a, { cede: [], budget: null }).cur.main.ids.join() === r.main.ids.join(), `sin tocar nada cambia la recomendación: ${tag}`);
    ok(at(want) && at(want).b.ids.join() === x.cur.main.ids.join(), `el escalón ${want} no coincide con lo recomendado: ${tg}`);
    ok(at(a.budget), `falta el escalón de su presupuesto: ${tg}`);
    ok(x.steps.every((q, n) => q.b.avg <= q.from + 0.51 && (!n || x.steps[n - 1].from < q.from)), `escalones mal ordenados: ${tg}`);
    ok(x.steps.every((q, n) => !n || q.from <= a.budget || ["quality", "usage", "features", "privacy"].every((k) => q.b.s[k] >= x.steps[n - 1].b.s[k] - 3.01)), `gastar más empeora algo: ${tg}`);
    ok(x.steps.every((q) => Number.isFinite(q.b.avg)) && x.rows.every((q) => Number.isFinite(q.d.money) && Number.isFinite(q.d.usage)), `número raro al explorar: ${tg}`);
    ok(st.cede.every((id) => x.rows.some((q) => q.id === id && q.on)), `una concesión activa no sale en la lista: ${tg}`);
    ok(x.cur.main.avg <= Math.max(want, 0) + 0.51 || !x.cur.inBudget, `la prueba se pasa del presupuesto: ${tg}`);
    nSteps.push(x.steps.length); nWorth.push(x.rows.filter((q) => q.worth).length);
  }
  const k = r.main.ids.join(" + "); wins.set(k, (wins.get(k) || 0) + 1); nCards[r.main.ids.length]++;
}
console.log(`${total} respuestas en ${((Date.now() - T0) / 1000).toFixed(1)} s (la más lenta, ${worst} ms) · planes ${P.plans.length} · descuentos ${P.discounts.length}`);
console.log("Recomendaciones de 1, 2 y 3 apps:", nCards, "· distintas:", wins.size);
const mean = (v) => (v.reduce((x, y) => x + y, 0) / v.length).toFixed(1);
console.log(`«¿Y si…?»: ${mean(nSteps)} escalones de precio y ${mean(nWorth)} concesiones útiles de media; ${Math.round((100 * nWorth.filter((n, j) => n || nSteps[j] > 1).length) / nWorth.length)} % de respuestas con algo que probar (el cálculo más lento, ${slow} ms)`);
console.log("Más repetidas:", [...wins].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, n]) => `${k} (${n})`).join(", "));

if (process.argv[2] === "perfiles") {
  const PF = {
    "Universitario, estudia, 10 €": { uses: ["study", "daily"], volume: "mid", budget: 10, student: "uni", privacy: 1, features: ["study_mode"], priority: "price" },
    "Universitaria de informática, 25 €, terminal": { uses: ["code", "study"], volume: "high", budget: 25, student: "uni", privacy: 2, terminal: "yes", priority: "usage" },
    "Programador, 50 €, dos apps": { uses: ["code", "daily"], volume: "high", budget: 50, privacy: 2, terminal: "yes", priority: "quality" },
    "Programador intenso, 120 €": { uses: ["code", "agents"], volume: "max", budget: 120, privacy: 2, terminal: "yes", priority: "usage" },
    "Oficina, 25 €, una app": { uses: ["office", "data"], volume: "mid", budget: 25, privacy: 1, features: ["office_files", "office_integration"], apps: "one", priority: "quality" },
    "Datos sensibles de clientes, 50 €": { uses: ["office", "pro"], volume: "mid", budget: 50, privacy: 3, priority: "privacy" },
    "Imágenes y vídeo, 25 €": { uses: ["media", "daily"], volume: "mid", budget: 25, features: ["image_gen", "video_gen"], priority: "features" },
    "Dudas, gratis": { uses: ["daily"], volume: "low", budget: 0, apps: "one", priority: "price" },
    "Gratis, todas las apps, estudiante de instituto": { uses: ["study", "code"], volume: "mid", budget: 0, student: "school", apps: "any", priority: "quality" },
    "Investigación, 50 €, familia y anual": { uses: ["research", "office", "media"], volume: "high", budget: 50, situations: ["family", "annual"], privacy: 1, features: ["deep_research"], apps: "any", priority: "quality" },
    "Sin tope": { uses: ["code", "agents", "research"], volume: "max", budget: Infinity, terminal: "yes", apps: "any", priority: "quality" },
  };
  const show = (b) => `${b.cards.map((c) => c.plan.name).join(" + ")} · ${b.avg.toFixed(2)} €/mes · total ${b.total.toFixed(0)} · ` + E.DIMS.map((k) => `${k.slice(0, 4)} ${b.s[k].toFixed(0)}`).join(" ") + ` · cubre ${(b.covered * 100).toFixed(0)} %`;
  for (const [n, x] of Object.entries(PF)) {
    const r = run({ ...base, situations: [], ...x });
    console.log(`\n## ${n}\n  → ${show(r.main)}\n     ${r.main.roles.map((q) => `${q.use}: ${q.model ? q.model.name + " " + q.model.effort : "función"} en ${r.main.cards[q.i].plan.name} (${(q.part * 100).toFixed(0)} %, nota ${q.q.toFixed(0)})`).join("; ")}`);
    if (r.unmet.length) console.log("     OJO:", JSON.stringify(r.unmet));
    for (const a of r.alts) console.log(`  ${a.kind}: ${show(a.b)}`);
    if (r.extra) console.log(`  + de apoyo: ${r.extra.card.plan.name} (${r.extra.adds.join(", ")})`);
     
    const A = { ...base, situations: [], ...x };
    const x2 = E.explore(run, A, { cede: [], budget: null });
    for (const st of x2.steps) console.log(`    ${st.budgets.includes(A.budget) ? "*" : " "} hasta ${st.from}${st.to !== st.from ? " a " + st.to : ""} €: ${st.b.ids.join(" + ")} · ${st.b.avg.toFixed(2)} € · cal ${st.b.s.quality.toFixed(0)} uso ${st.b.s.usage.toFixed(0)}`);
    for (const q of x2.rows) if (q.worth) console.log(`      ceder ${q.id}: ${show(q.b)}`);
    console.log(`      sin efecto: ${x2.rows.filter((q) => !q.worth).map((q) => q.id).join(", ")}`);
  }
}
console.log(fails ? `\n${fails} FALLOS` : "\nTodo correcto.");
process.exit(fails ? 1 : 0);
