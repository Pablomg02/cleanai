// Motor del test «¿Cuál me conviene?». Lógica pura: ni DOM ni estado global, para poder probarlo
// con node (scripts/test_quiz.js). Entrada: datos de los planes (web/planes.js), modelos y notas
// por tarea (web/data.js + web/config.js) y las respuestas. Salida: lotes de 1 a 3 suscripciones.
//
// Cómo decide, en corto:
//  1. Precio real de cada plan: el más bajo de los descuentos que te corresponden, en media del primer año.
//  2. Para cada uso y plan, el modelo y el effort que mejor combinan nota y límite de uso.
//  3. Junta planes en lotes, reparte tu uso entre ellos (cada uso va al que mejor lo hace mientras
//     le quede límite) y puntúa cinco cosas: calidad, uso, precio, funciones y privacidad.
//  4. Ordena por la media ponderada según tus prioridades y busca alternativas que ganen claramente en algo.
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.AA_QUIZ_ENGINE = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DIMS = ["quality", "usage", "price", "features", "privacy"];

  // Usos. groups: grupos de tareas de config.js y su peso en la nota. agent: consume tareas de agente
  // (largas); si no, consultas. tok: miles de tokens de entrada y salida de una consulta típica.
  // need: funciones sin las que ese uso no tiene sentido. noModel: depende de funciones, no del modelo de texto.
  const USES = {
    study: { groups: { qa: 0.4, reasoning: 0.35, docs: 0.25 }, tok: [12, 2] },
    code: { groups: { software: 1 }, agent: true, need: ["coding_agent"] },
    agents: { groups: { agents: 1 }, agent: true, needAny: ["coding_agent", "browser_agent"] },
    office: { groups: { consulting: 0.7, docs: 0.3 }, tok: [15, 3] },
    daily: { groups: { qa: 1 }, tok: [3, 1.5] },
    research: { groups: { science: 0.45, reasoning: 0.3, docs: 0.25 }, tok: [25, 4] },
    data: { groups: { finance: 0.7, consulting: 0.3 }, tok: [20, 4] },
    pro: { groups: { legal: 0.5, health: 0.5 }, tok: [20, 3] },
    media: { groups: {}, noModel: true, needAny: ["image_gen", "video_gen"] },
  };

  // Uso total al mes por nivel: consultas de chat y tareas de agente (una tarea = la media del Intelligence Index)
  const LEVELS = {
    low: { chats: 40, tasks: 8 },
    mid: { chats: 300, tasks: 60 },
    high: { chats: 900, tasks: 250 },
    max: { chats: 1800, tasks: 900 },
  };

  // Peso de cada dimensión según lo que más le importa a la persona
  const BASE_W = { quality: 36, usage: 24, price: 16, features: 14, privacy: 0 };
  const PRIORITY_BOOST = 2;
  const PRIVACY_W = [0, 6, 16, 30];
  // Ceder en un uso (ans.ease): su nota cuenta menos y se le asigna un modelo más ligero
  const EASE_W = 0.15, EASE_ALL = 0.35;
  // Estirarse más allá del presupuesto (ans.spend): el precio deja de frenar tanto
  const SPEND_W = 0.35;
  // Tras tocar algo, la recomendación de partida (ans.keep) solo cambia si otra la supera con claridad
  const KEEP = 1;
  // Escalones de gasto, en € al mes. Los planes «de 100» y «de 200» salen con IVA por 103-109 y 218-229 €
  const TIERS = [0, 10, 25, 50, 120, 250];
  const useW = (ans, id) => ((ans.ease || []).includes(id) ? EASE_W : 1);

  /* ---------------- Precio con descuentos ---------------- */
  // ans.situations: conjunto de situaciones marcadas (annual, oss, family…); ans.student: "uni" | "school" | "teacher" | "no"
  // today: "AAAA-MM-DD"; las ofertas con fecha límite caducan solas
  function discountApplies(d, ans, today) {
    if (!d.spain || !d.open || (d.until && today && today > d.until)) return false;
    const who = { student: "uni", teacher: "teacher", school: "school" };
    return (d.needs || []).every((n) => (who[n] ? ans.student === who[n] : ans.situations.includes(n)));
  }
  // Precio del plan para esta persona: hoy, después y media de los 12 primeros meses
  function priceFor(plan, data, ans) {
    const list = plan.eur * (plan.minSeats || 1);
    let best = { now: list, after: list, avg: list, list, discount: null, months: 0 };
    for (const d of data.discounts) {
      if (!d.plans.includes(plan.id) || !discountApplies(d, ans, data.today)) continue;
      const months = Math.min(d.months ?? 12, 12), after = d.months ? list : d.eur, avg = (d.eur * months + after * (12 - months)) / 12;
      if (avg < best.avg - 0.005) best = { now: d.eur, after, avg, list, discount: d, months: d.months || 0 };
    }
    return best;
  }

  /* ---------------- Modelos ---------------- */
  function useScore(model, use, ctx) {
    let sw = 0, acc = 0;
    for (const [g, w] of Object.entries(use.groups)) {
      // Sin nota en ese grupo se usa el índice general, para no premiar a quien tiene menos datos
      const s = ctx.groupScore(model, g) ?? ctx.generalScore(model);
      if (s === null) continue;
      sw += w; acc += w * s;
    }
    return sw ? acc / sw : null;
  }
  // USD de API que cuesta al mes un uso con un modelo
  function demandUsd(model, use, ans, share) {
    const L = LEVELS[ans.volume];
    if (use.agent) {
      const c = model.v.cost_per_task_usd;
      return c > 0 ? L.tasks * share * c : null;
    }
    const pin = model.v.price_input_1m, pout = model.v.price_output_1m;
    // Lo que piensa antes de contestar también gasta: en la proporción medida para ese modelo y effort
    const think = clamp((model.v.output_tokens_per_task || 2) / (model.v.answer_tokens_per_task || 1), 1, 3);
    return pin > 0 ? L.chats * share * (use.tok[0] * pin + use.tok[1] * think * pout) / 1000 : null;
  }
  // Uso mensual que cubre el plan con un modelo: en USD de API o en consultas
  function capacity(plan, model, ctx) {
    const c = plan.cap || {};
    if (c.usd) return { usd: c.usd * (c.mult ? c.mult[model.family] ?? 1 : ctx.modelMult(model.family)) };
    if (c.chats || c.tasks) return { chats: c.chats || 0, tasks: c.tasks || 0 };
    return null;
  }
  // Parte del límite del plan que se lleva un uso (1 = todo). null si no se puede calcular
  function loadOf(plan, model, use, ans, share, ctx) {
    const cap = capacity(plan, model, ctx);
    if (!cap) return null;
    if (cap.usd) { const d = demandUsd(model, use, ans, share); return d === null ? null : d / cap.usd; }
    const L = LEVELS[ans.volume], want = (use.agent ? L.tasks : L.chats) * share, have = use.agent ? cap.tasks : cap.chats;
    return have > 0 ? want / have : Infinity;
  }
  const hasHigh = (ctx, fam) => { ctx.high ||= new Set(ctx.models.filter((m) => m.effort === "high").map((m) => m.family)); return ctx.high.has(fam); };
  // La mejor opción de un plan para un uso: el modelo y effort que más nota dan sin fundirse el límite
  function bestModel(plan, use, ans, share, ctx) {
    let best = null;
    for (const m of ctx.models) {
      const acc = plan.models[m.family];
      if (!acc || (acc.efforts && !acc.efforts.includes(m.effort))) continue;
      // Para charlar nadie pone el effort al máximo: se cuenta hasta «high», si el modelo lo tiene
      if (!use.agent && (m.effort === "max" || m.effort === "xhigh") && hasHigh(ctx, m.family)) continue;
      const q = useScore(m, use, ctx);
      if (q === null) continue;
      const load = loadOf(plan, m, use, ans, share, ctx);
      const l = load === null ? 0.7 : load;
      // Con el límite justo pesa el uso; con holgura, solo la nota (y, a igualdad, el que menos gasta)
      const util = q * Math.pow(Math.min(1, 1 / Math.max(l, 1e-6)), 0.75) - Math.min(l, 1) * (ans.easeAll || useW(ans, use.id) < 1 ? 30 : 2);
      if (!best || util > best.util) best = { model: m, q, load: l, known: load !== null && !plan.cap.guess, util };
    }
    return best;
  }

  /* ---------------- Ficha de cada plan para esta persona ---------------- */
  const featVal = (plan, k) => { const f = plan.feats[k]; return f === undefined || f === null ? null : typeof f === "object" ? f.v : f; };
  function planCard(plan, data, ans, ctx) {
    const uses = ans.uses.map((id) => ({ id, ...USES[id] }));
    const share = 1 / Math.max(1, uses.filter((u) => !u.noModel).length);
    const by = {};
    for (const u of uses) {
      if (plan.only && !plan.only.includes(u.id) && !(u.noModel && u.needAny.some((k) => featVal(plan, k)))) { by[u.id] = null; continue; }
      const okNeed = (u.need || []).every((k) => featVal(plan, k)) && (!u.needAny || u.needAny.some((k) => featVal(plan, k)));
      if (!okNeed) { by[u.id] = null; continue; }
      if (u.noModel) { by[u.id] = { q: 100 * Math.max(...u.needAny.map((k) => featVal(plan, k) || 0)), load: 0, known: true, model: null }; continue; }
      by[u.id] = bestModel(plan, u, ans, share, ctx);
    }
    return { plan, price: priceFor(plan, data, ans), by };
  }

  /* ---------------- Lotes ---------------- */
  function scoreBundle(cards, ans, ctx) {
    // Lo cedido se reparte al final, con el límite que sobre
    const uses = ans.uses.slice().sort((x, y) => useW(ans, y) - useW(ans, x)), sumW = uses.reduce((t, id) => t + useW(ans, id), 0);
    // Reparto: cada uso va al plan que mejor lo hace mientras le quede límite; lo que no cabe pasa al siguiente
    const left = cards.map(() => 1), roles = [];
    let qual = 0, covered = 0;
    for (const id of uses) {
      let rem = 1, q = 0;
      const order = cards.map((c, i) => ({ i, o: c.by[id] })).filter((x) => x.o).sort((a, b) => b.o.q - a.o.q || a.o.load - b.o.load);
      for (const { i, o } of order) {
        if (rem <= 0.02) break;
        const t = o.load <= 0 ? rem : Math.min(rem, left[i] / o.load);
        if (t <= 0.02) continue;
        q += t * o.q; rem -= t; left[i] -= t * o.load;
        roles.push({ use: id, i, part: t, q: o.q, model: o.model, known: o.known });
      }
      // Lo que no cabe: puedes seguir con menos, así que vale algo, pero poco
      qual += (q + Math.max(0, rem) * 15) * useW(ans, id) / sumW;
      covered += (1 - Math.max(0, rem)) / uses.length;
    }
    // Margen: cuántas veces más podrías hacer lo mismo con lo que queda libre en cada plan
    const spare = cards.reduce((t, c, i) => {
      const ls = uses.map((id) => c.by[id]).filter((o) => o && o.model).map((o) => o.load);
      // El margen de un plan que no publica límites es una suposición: cuenta poco
      return t + (c.plan.cap.guess ? 0.3 : 1) * (ls.length ? Math.min(3, clamp(left[i], 0, 1) / Math.max(0.05, ls.reduce((x, y) => x + y, 0))) * (ls.length / Math.max(1, uses.filter((id) => !USES[id].noModel).length)) : 0);
    }, 0);
    const usage = covered < 0.98 ? 78 * Math.pow(covered, 1.3) : 78 + 22 * (1 - Math.exp(-spare));

    const avg = cards.reduce((s, c) => s + c.price.avg, 0), now = cards.reduce((s, c) => s + c.price.now, 0), after = cards.reduce((s, c) => s + c.price.after, 0);
    const price = priceScore(avg, ans.budget);

    // Funciones: la unión del lote. Sin confirmar cuenta un cuarto
    const feats = {};
    for (const k of ans.features) {
      const vs = cards.map((c) => featVal(c.plan, k)).filter((v) => v !== null);
      feats[k] = vs.length ? Math.max(...vs) : null;
    }
    const fk = Object.values(feats);
    const features = fk.length ? 100 * fk.reduce((s, v) => s + (v === null ? 0.25 : v), 0) / fk.length : 100;

    // Privacidad: lo delicado se hace en el plan más privado del lote. Si es de verdad sensible, tener
    // otras apps por medio resta un poco, porque hay que acordarse de no usarlas para eso
    const lv = cards.map((c) => c.plan.privacy.level), top = Math.max(...lv), low = Math.min(...lv);
    const gap = Math.max(0, ans.privacy - top);
    let privacy = ans.privacy === 0 ? 100 : [100, 55, 25, 5][gap];
    if (ans.privacy >= 2 && low < ans.privacy && gap === 0) privacy -= 12;
    if (ans.privacy >= 2 && gap === 0 && cards.some((c) => c.plan.privacy.eu && c.plan.privacy.level === top)) privacy = Math.min(100, privacy + 6);

    // Cada app de más es una molestia: cuánto, lo dice la persona
    const nPaid = cards.filter((c) => c.price.avg > 0).length;
    const hassle = (cards.length - 1) * ({ one: 40, two: 4, any: 1.5 }[ans.apps] ?? 4);
    const s = { quality: qual, usage, price, features, privacy };
    return { ids: cards.map((c) => c.plan.id), cards, s, hassle, total: totalOf(s, weights(ans)) - hassle, roles, covered, left, feats, avg, now, after, nPaid, privGap: gap };
  }
  // Lo mismo cuesta «menos» cuanto más se está dispuesto a gastar
  const priceScore = (avg, budget) => 100 - 55 * Math.pow(clamp(avg / Math.max(20, budget === Infinity ? 230 : budget), 0, 1.7), 0.9);
  const totalOf = (s, w) => DIMS.reduce((t, k) => t + w[k] * s[k], 0) / DIMS.reduce((t, k) => t + w[k], 0);
  function weights(ans) {
    const w = { ...BASE_W, privacy: PRIVACY_W[ans.privacy] };
    if (!ans.features.length) w.features = 0;
    if (ans.priority && w[ans.priority] !== undefined) w[ans.priority] = Math.max(w[ans.priority], 12) * PRIORITY_BOOST;
    if (ans.spend) w.price *= SPEND_W;
    if (ans.easeAll) w.quality *= EASE_ALL;
    // Si se cede en casi todo, la calidad entera pesa menos
    w.quality *= ans.uses.reduce((t, id) => t + useW(ans, id), 0) / Math.max(1, ans.uses.length);
    return w;
  }

  // Todos los lotes con sentido: hasta 3 apps, una por empresa y sin planes que no aportan nada
  function bundles(cards, ans, ctx) {
    const maxN = { one: 1, two: 2, any: 3 }[ans.apps] ?? 2, out = [];
    const useful = cards.filter((c) => Object.values(c.by).some(Boolean) || ans.features.some((k) => featVal(c.plan, k)));
    const alone = new Map(); // nota de uso de cada plan por separado
    const add = (cs) => {
      const b = scoreBundle(cs, ans, ctx);
      if (cs.length === 1) alone.set(cs[0], b);
      // En un lote, cada plan tiene que ganarse el sitio: hacer algún uso o traer una función que falta
      if (cs.length > 1) {
        const roomy = cs.length === 2 && cs.every((c) => b.s.usage - alone.get(cs.find((x) => x !== c)).s.usage >= 5);
        const idle = !roomy && cs.some((c, i) => !b.roles.some((r) => r.i === i && r.part >= 0.15) &&
          !ans.features.some((k) => (featVal(c.plan, k) || 0) > Math.max(0, ...cs.filter((x) => x !== c).map((x) => featVal(x.plan, k) || 0))) &&
          !(ans.privacy >= 2 && c.plan.privacy.level >= ans.privacy && cs.every((x) => x === c || x.plan.privacy.level < ans.privacy)));
        if (idle) return;
      }
      out.push(b);
    };
    const n = useful.length;
    for (const c of useful) add([c]);
    for (let i = 0; i < n && maxN > 1; i++) {
      for (let j = i + 1; j < n; j++) {
        if (useful[j].plan.co === useful[i].plan.co) continue;
        add([useful[i], useful[j]]);
        if (maxN < 3) continue;
        for (let k = j + 1; k < n; k++) {
          if (useful[k].plan.co === useful[i].plan.co || useful[k].plan.co === useful[j].plan.co) continue;
          // Tres de pago es rebuscado de más: al menos una tiene que salir gratis
          if ([i, j, k].filter((x) => useful[x].price.avg > 0).length > 2) continue;
          add([useful[i], useful[j], useful[k]]);
        }
      }
    }
    return out;
  }

  /* ---------------- Recomendación ---------------- */
  // Alternativas: qué dimensión mejora, cuánto hay que ganar y cuánto se puede perder en total
  const ALTS = [
    { id: "cheaper", gain: (b, m) => m.avg - b.avg, min: (m) => Math.max(4, m.avg * 0.25), dim: "price" },
    { id: "private", gain: (b, m) => privOf(b) - privOf(m), min: () => 1, dim: "privacy" },
    { id: "usage", gain: (b, m) => b.s.usage - m.s.usage, min: () => 6, dim: "usage" },
    { id: "quality", gain: (b, m) => b.s.quality - m.s.quality, min: () => 4, dim: "quality" },
    { id: "features", gain: (b, m) => b.s.features - m.s.features, min: () => 12, dim: "features" },
  ];
  // Un lote es tan privado como la menos privada de sus apps
  const privOf = (b) => Math.min(...b.cards.map((c) => c.plan.privacy.level + (c.plan.privacy.eu ? 0.5 : 0)));

  function candidates(data, ctx, ans) {
    // Los planes de empresa (minPrivacy) solo entran si se piden garantías o hay un descuento que los abarata
    const all = data.plans.filter((p) => !p.minPrivacy || ans.privacy >= p.minPrivacy || data.discounts.some((d) => d.plans.includes(p.id) && d.opensPlan && discountApplies(d, ans, data.today))).map((p) => planCard(p, data, ans, ctx));
    return { all, every: bundles(all, ans, ctx).sort(byTotal) };
  }
  const byTotal = (a, b) => b.total - a.total || a.avg - b.avg;
  // El presupuesto manda: ni la media del año ni lo que se paga ahora pueden pasarse
  const fits = (b, budget) => b.avg <= budget + 0.5 && Math.min(b.now, b.after) <= budget + 0.5;

  // El mejor lote para un presupuesto. Por encima del que dijo la persona (ans.own) el precio pesa menos, pero
  // tiene que mejorar algo de verdad frente al escalón anterior y no empeorar en nada: para eso no se paga más
  function pick(every, ans, budget) {
    const own = ans.own ?? budget, up = budget > own, w = weights({ ...ans, spend: up }), keep = ans.keep ? ans.keep.slice().sort().join() : null;
    const prev = up ? pick(every, ans, Math.max(own, ...TIERS.filter((t) => t < budget))) : null;
    const worse = (b) => ["quality", "usage", "features", "privacy"].some((k) => b.s[k] < prev.b.s[k] - 3);
    let best = null, kept = null;
    for (const b of every) {
      if (!fits(b, budget) || (prev && worse(b))) continue;
      const total = totalOf({ ...b.s, price: priceScore(b.avg, budget) }, w) - b.hassle;
      if (!best || total > best.total + 1e-9 || (total > best.total - 1e-9 && b.avg < best.b.avg)) best = { total, b };
      if (keep && b.ids.length === ans.keep.length && b.ids.slice().sort().join() === keep) kept = { total, b };
    }
    if (!up) return kept && kept.total >= best.total - KEEP ? kept : best;
    const free = { ...w, price: 0 }, merit = (b) => totalOf(b.s, free) - b.hassle;
    return best && (!prev || merit(best.b) >= merit(prev.b) + 1) ? best : prev;
  }

  // lite: solo la opción principal, para probar muchas variantes seguidas
  function recommend(data, ctx, ans, lite) {
    const { all, every } = candidates(data, ctx, ans), ok = every.filter((b) => fits(b, ans.budget));
    const main = pick(every, ans, ans.budget)?.b || every.slice().sort((a, b) => a.avg - b.avg || b.total - a.total)[0];
    if (lite) return { main, every, inBudget: ok.length > 0 };
    const w = weights(ans), same = (a, b) => a.ids.slice().sort().join() === b.ids.slice().sort().join();
    // «La recomendada + algo gratis» no es una alternativa: ya se propone como complemento
    const extra = complement(main, all, data, ans), plusFree = (b) => main.ids.every((x) => b.ids.includes(x)) && b.ids.length > main.ids.length && b.avg - main.avg < 0.5;
    const near = (b, m) => overlap(b, m) < 1 && !plusFree(b);
    const alts = [], taken = () => [main, ...alts.map((a) => a.b)];
    const order = ALTS.map((a) => ({ a, k: (w[a.dim] || 0) + (ans.priority === a.dim ? 50 : 0) })).sort((x, y) => y.k - x.k).map((x) => x.a);
    for (const a of order) {
      if (alts.length >= 3) break;
      if (a.id === "private" && !ans.privacy) continue;
      let best = null;
      for (const b of ok) {
        if (main.total - b.total > 16) break;
        if (taken().some((t) => same(t, b) || !near(b, t))) continue;
        const g = a.gain(b, main);
        if (g < a.min(main)) continue;
        // Entre las que ganan lo suficiente, la de mejor nota global, con un empujón a la que más gana
        const v = b.total + Math.min(4, g / a.min(main));
        if (!best || v > best.v) best = { v, b, g };
      }
      if (best) alts.push({ kind: a.id, gain: best.g, b: best.b });
    }
    // Si no hay bastantes ventajas claras, las siguientes mejores que sean distintas de verdad
    for (const b of ok) {
      if (alts.length >= 2) break;
      if (main.total - b.total > 16) break;
      if (plusFree(b) || taken().some((t) => overlap(b, t) >= 0.5)) continue;
      alts.push({ kind: "other", gain: 0, b });
    }
    return { main, alts, every, extra, inBudget: ok.length > 0, unmet: unmet(main, ans), all: ok, cards: all, weights: w };
  }

  /* ---------------- ¿Y si…? ---------------- */
  // Lo mejor a cada precio, con el resto de respuestas igual. every: todos los lotes, ya puntuados
  function ladder(every, ans) {
    const steps = [];
    for (const budget of [...new Set([...TIERS, ans.own])].sort((a, b) => a - b)) {
      const best = pick(every, ans, budget);
      if (!best) continue;
      // Si con más dinero sale lo mismo, es el mismo escalón
      const last = steps[steps.length - 1];
      if (last && last.b === best.b) { last.to = budget; last.budgets.push(budget); } else steps.push({ from: budget, to: budget, budgets: [budget], b: best.b });
    }
    return steps;
  }
  // En qué puede ceder esta persona. Cada cosa es un cambio pequeño en sus respuestas
  function concessions(ans) {
    const VOL = ["low", "mid", "high", "max"], out = [];
    const us = ans.uses.filter((u) => !USES[u].noModel);
    if (us.length) out.push("quality");
    if (us.length > 1) for (const u of us) out.push("use:" + u);
    if (ans.privacy > 0) out.push("privacy");
    for (const k of ans.features) out.push("feat:" + k);
    if (ans.apps !== "any") out.push("apps");
    if (!ans.situations.includes("annual")) out.push("annual");
    if (ans.uses.some((u) => USES[u].agent) && ans.terminal !== "yes") out.push("terminal");
    if (VOL.indexOf(ans.volume) > 0) out.push("volume");
    return out;
  }
  // Respuestas tras ceder en una lista de cosas y, si se quiere, con otro presupuesto
  // keep: los planes de la recomendación de partida
  function concede(ans, ids, budget, keep) {
    const VOL = ["low", "mid", "high", "max"], a = { ...ans, ease: [], keep: keep || null, own: ans.budget };
    if (budget !== undefined && budget !== null) { a.budget = budget; a.spend = budget > ans.budget; }
    for (const id of ids) {
      const [k, v] = id.split(":");
      if (k === "quality") a.easeAll = true;
      if (k === "use") a.ease = [...a.ease, v];
      if (k === "feat") a.features = a.features.filter((x) => x !== v);
      if (k === "privacy") a.privacy = Math.max(0, ans.privacy - 1);
      if (k === "apps") a.apps = ans.apps === "one" ? "two" : "any";
      if (k === "annual") a.situations = [...a.situations, "annual"];
      if (k === "terminal") a.terminal = "yes";
      if (k === "volume") a.volume = VOL[Math.max(0, VOL.indexOf(ans.volume) - 1)];
    }
    return a;
  }
  // Diferencia de tener el lote b en vez del m, en lo que nota una persona
  const useQ = (b, u) => { let q = 0, part = 0; for (const r of b.roles) if (r.use === u) { q += r.part * r.q; part += r.part; } return q + Math.max(0, 1 - part) * 15; };
  const spent = (b) => b.left.reduce((t, x) => t + 1 - x, 0);
  function diff(b, m, ans) {
    return {
      same: b.ids.slice().sort().join() === m.ids.slice().sort().join(),
      money: b.avg - m.avg,
      uses: ans.uses.map((u) => ({ u, d: useQ(b, u) - useQ(m, u) })),
      usage: b.s.usage - m.s.usage,
      privacy: Math.min(...b.cards.map((c) => c.plan.privacy.level)) - Math.min(...m.cards.map((c) => c.plan.privacy.level)),
      feats: ans.features.map((k) => { const v = (x) => Math.max(0, ...x.cards.map((c) => featVal(c.plan, k) || 0)); return { k, d: v(b) - v(m) }; }).filter((x) => x.d),
      apps: b.cards.length - m.cards.length,
      // Con los mismos planes, cuántas veces más dura el límite
      lasts: spent(m) / Math.max(0.01, spent(b)),
    };
  }
  // ¿Compensa? Tiene que ahorrar algo o mejorar algo que se note
  const worth = (d) => d.money <= -1 || d.uses.some((x) => x.d >= 4) || d.usage >= 6 || d.feats.some((x) => x.d > 0);
  // Estado de la prueba: cede (lista de concesiones) y budget (null = el suyo).
  // run(respuestas, lite) debe devolver recommend(...) con los planes que tocan
  function explore(run, ans, state) {
    const base = run(ans, true).main, keep = base.ids, at = (ids, lite) => run(concede(ans, ids, state.budget, keep), lite);
    const cur = at(state.cede), rows = concessions(ans).map((id) => {
      const on = state.cede.includes(id), other = at(on ? state.cede.filter((x) => x !== id) : [...state.cede, id], true).main;
      const w = on ? cur.main : other, wo = on ? other : cur.main, d = diff(w, wo, ans);
      // Usarla menos hace que cunda más: eso ya se sabe, y no cuenta como ventaja
      return { id, on, b: w, d, worth: worth(id === "volume" ? { ...d, usage: 0 } : d) };
    });
    return { base, cur, rows, steps: ladder(cur.every, concede(ans, state.cede, null, keep)) };
  }
  // Algo gratis (o que te sale gratis) para tener a mano junto a la opción principal: lo que más añade
  function complement(main, all, data, ans) {
    if (ans.apps === "one" || ans.privacy === 3 || main.cards.length >= 3) return null;
    let best = null;
    for (const c of all) {
      if (c.price.avg > 0 || c.plan.cliOnly || main.cards.some((x) => x.plan.co === c.plan.co) || !Object.values(c.by).some(Boolean)) continue;
      const adds = data.featureList.filter((f) => f.ask && (featVal(c.plan, f.id) || 0) > Math.max(0, ...main.cards.map((x) => featVal(x.plan, f.id) || 0))).map((f) => f.id);
      if (!adds.length) continue;
      const q = Object.values(c.by).filter(Boolean).reduce((s, o) => Math.max(s, o.q), 0), v = adds.length * 12 + adds.filter((k) => ans.features.includes(k)).length * 20 + q * 0.5 + (c.price.discount ? 8 : 0);
      if (!best || v > best.v) best = { v, card: c, adds };
    }
    return best;
  }
  // Parecido entre dos lotes por los planes que comparten (1 = iguales)
  function overlap(a, b) { const s = a.ids.filter((x) => b.ids.includes(x)).length; return s / new Set([...a.ids, ...b.ids]).size; }

  // Lo que ni la mejor opción cumple del todo: se dice, sin dejar de recomendar
  function unmet(b, ans) {
    const out = [];
    if (b.avg > ans.budget + 0.5) out.push({ k: "budget" });
    if (b.privGap > 0) out.push({ k: "privacy", gap: b.privGap });
    if (b.covered < 0.9) out.push({ k: "usage", covered: b.covered });
    const miss = Object.entries(b.feats).filter(([, v]) => v === 0).map(([k]) => k), unk = Object.entries(b.feats).filter(([, v]) => v === null).map(([k]) => k);
    if (miss.length) out.push({ k: "features", list: miss });
    if (unk.length) out.push({ k: "unknown", list: unk });
    const lost = ans.uses.filter((u) => !b.roles.some((r) => r.use === u));
    if (lost.length) out.push({ k: "uses", list: lost });
    return out;
  }

  return { USES, LEVELS, DIMS, TIERS, recommend, explore, concessions, diff, useQ, concede, priceFor, discountApplies, weights, featVal, overlap };
});
