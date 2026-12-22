// Vista «¿Cuál me conviene?»: un test corto y una recomendación de suscripciones (una o varias a la vez).
// Las cuentas están en quiz-engine.js y los datos de los planes, con sus fuentes, en planes.js.
// app.js la crea con window.AA_QUIZ(api), donde api son sus utilidades (formato, iconos, colores…).
window.AA_QUIZ = (api) => {
  "use strict";
  const { $, esc, nf, icon, coColor, coName, store, bindTip, MODELS, val, norm, PR, go } = api;
  const E = window.AA_QUIZ_ENGINE, DATA = window.AA_PLANS;
  const host = $("#view-elegir");

  /* ---------------- Preguntas ---------------- */
  const isAgent = (a) => a.uses.some((u) => E.USES[u].agent);
  const SITS = DATA.situations;
  const Q = [
    { id: "uses", multi: 4, t: "¿Para qué la vas a usar?", s: "Marca hasta cuatro. Cada uso puede acabar en una app distinta.",
      o: [["study", "book", "Estudiar", "Entender temas, resúmenes, practicar exámenes"], ["code", "code", "Programar", "Escribir, arreglar y revisar código"],
        ["agents", "bolt", "Agentes y tareas largas", "Que haga cosas sola: varios pasos, archivos, navegador"], ["office", "briefcase", "Escribir y trabajo de oficina", "Informes, correos, presentaciones"],
        ["daily", "chat", "Dudas del día a día", "Preguntas sueltas, viajes, compras, recetas"], ["research", "flask", "Investigar", "Artículos, ciencia, trabajos largos con fuentes"],
        ["data", "chart", "Datos y finanzas", "Excel, números, análisis"], ["pro", "scale", "Temas legales o de salud", "Entender contratos, informes o síntomas"],
        ["media", "image", "Imágenes y vídeo", "Crear y retocar"]] },
    { id: "volume", t: "¿Cuánto la usas a la semana?", s: "A ojo. Sirve para saber si un plan se te queda corto o te sobra.",
      o: (a) => { const ag = isAgent(a); return [
        ["low", "gauge", "De vez en cuando", ag ? "Unas 10 preguntas o un par de tareas de agente por semana" : "Unas 10 preguntas por semana"],
        ["mid", "gauge", "Casi todos los días", ag ? "Unas 70 preguntas o 15 tareas de agente por semana" : "Unas 70 preguntas por semana"],
        ["high", "gauge", "Varias horas al día", ag ? "Unas 200 preguntas o 60 tareas de agente por semana" : "Unas 200 preguntas por semana"],
        ["max", "gauge", "Todo el día, es mi herramienta", ag ? "Unas 400 preguntas o 200 tareas de agente por semana" : "Unas 400 preguntas por semana"]]; } },
    { id: "budget", t: "¿Cuánto quieres gastar al mes, como mucho?", s: "En total, aunque sean varias suscripciones. Cuento los descuentos que te correspondan.", cols: 3,
      o: [[0, "coin", "Nada", "Solo planes gratis"], [10, "coin", "10 €", "Un capricho pequeño"], [25, "coin", "25 €", "Una suscripción normal"], [50, "coin", "50 €", "Dos suscripciones normales"],
        [120, "coin", "120 €", "Un plan alto"], [250, "coin", "250 €", "Uso profesional intenso"], ["inf", "coin", "Lo que haga falta", "Que el precio no mande"]] },
    { id: "student", t: "¿Estudias o das clase?", s: "Hay descuentos serios para estudiantes, pero cada empresa pone sus condiciones.",
      o: [["uni", "book", "Universidad o FP superior", "Mayor de 18, con correo o matrícula del centro"], ["school", "book", "Instituto u otros estudios", "ESO, Bachillerato, FP media, cursos"], ["teacher", "briefcase", "Soy docente", "Con cuenta o acreditación del centro"], ["no", "doc", "No", "Ni lo uno ni lo otro"]] },
    { id: "situations", multi: 9, optional: true, t: "¿Te encaja algo de esto?", s: "Son vías reales de pagar menos. Si nada te suena, sigue sin marcar.", o: () => SITS.map((x) => [x.id, x.icon, x.t, x.s]) },
    { id: "privacy", t: "¿Qué le vas a contar?", s: "Si una empresa dice que no entrena con tus datos, lo damos por bueno. Lo que cambia entre planes es si tienes que desactivarlo tú, cuánto los guardan y qué contrato hay detrás.",
      o: [[0, "eye", "Nada especial", "Me da igual si usan mis chats para mejorar el modelo"], [1, "shield", "Cosas mías, normales", "Prefiero que no entrenen con ello. Desactivar una opción me vale"],
        [2, "shield", "Un proyecto privado", "Código propio, un TFG, un negocio: que no entrenen y que no lo guarden mucho tiempo"], [3, "shield", "Información sensible", "Datos de clientes o pacientes, o de mi empresa: necesito garantías por contrato"]] },
    { id: "features", multi: 6, optional: true, t: "¿Qué funciones te interesan?", s: "Marca solo las que usarías de verdad.", cols: 3, o: () => DATA.featureList.filter((f) => f.ask).map((f) => [f.id, f.icon, f.t, f.s]) },
    { id: "terminal", when: isAgent, t: "¿Te apañas con la terminal?", s: "Algunas opciones muy baratas solo funcionan con herramientas de programador.",
      o: [["yes", "code", "Sí, sin problema", "Instalar una herramienta y usarla por comandos me va bien"], ["no", "grid", "Prefiero una app normal", "Web, escritorio o una extensión del editor"]] },
    { id: "apps", t: "¿Te importa usar más de una app?", s: "Dos planes de 20 € a veces dan más que uno de 100 €. A cambio, tienes que acordarte de qué va en cada sitio.",
      o: [["one", "target", "Solo una", "Que sea sencillo"], ["two", "columns", "Dos me va bien", "Si compensa, me organizo"], ["any", "layers", "Las que hagan falta", "Quiero exprimirlo al máximo"]] },
    { id: "priority", t: "Si hay que elegir, ¿qué pesa más?", s: "Para desempatar entre opciones parecidas.",
      o: (a) => [["quality", "trophy", "Que responda lo mejor posible", "Prefiero calidad aunque dé menos uso"], ["usage", "gauge", "No quedarme sin uso", "Odio el mensaje de «has llegado al límite»"], ["price", "coin", "Gastar poco", "Que me salga barato"],
        ...(a.features.length ? [["features", "grid", "Las funciones que he marcado", "Que las tenga todas"]] : []), ...(a.privacy > 0 ? [["privacy", "shield", "La privacidad", "Que lo mío siga siendo mío"]] : [])] },
  ];
  const opts = (q, a) => (typeof q.o === "function" ? q.o(a) : q.o);
  const BLANK = { uses: [], volume: null, budget: null, student: null, situations: [], privacy: null, features: [], terminal: null, apps: null, priority: null };
  const steps = (a) => Q.filter((q) => !q.when || q.when(a));
  const answered = (q, a) => (q.multi ? q.optional || a[q.id].length > 0 : a[q.id] !== null);
  const complete = (a) => steps(a).every((q) => answered(q, a));

  const okVal = (q, a, v) => opts(q, a).some((o) => o[0] === v);
  function clean(raw) {
    const a = { ...BLANK };
    if (raw && typeof raw === "object") for (const k of Object.keys(BLANK)) if (raw[k] !== undefined) a[k] = raw[k];
    for (const q of Q) {
      if (q.multi) a[q.id] = Array.isArray(a[q.id]) ? a[q.id].filter((v) => okVal(q, { ...BLANK, ...a, uses: a.uses || [], features: Array.isArray(a.features) ? a.features : [] }, v)).slice(0, q.multi) : [];
      else if (a[q.id] !== null && !okVal(q, a, a[q.id])) a[q.id] = null;
    }
    return a;
  }

  // Estado: respuestas, pregunta actual y si se ven los resultados. Se guarda en el navegador
  const fromLink = () => { const m = /^#elegir\?(.+)$/.exec(location.hash); if (!m) return null; try { const x = JSON.parse(decodeURIComponent(m[1])), a = clean(x); return { a, t: cleanT(x && x.t, a) }; } catch (e) { return null; } };
  // Lo que se está probando en «¿Y si…?», aparte de las respuestas: cede (concesiones) y budget (null = el suyo)
  const NOT = () => ({ cede: [], budget: null });
  function cleanT(raw, a) {
    if (!raw || typeof raw !== "object" || !complete(a)) return NOT();
    const ids = E.concessions(forEngine(a));
    return { cede: Array.isArray(raw.cede) ? ids.filter((x) => raw.cede.includes(x)) : [], budget: E.TIERS.includes(raw.budget) ? raw.budget : null };
  }
  const forEngine = (a) => ({ ...a, budget: a.budget === "inf" ? Infinity : a.budget });
  const linked = fromLink();
  const Z = { a: linked ? linked.a : clean(store.get("quiz", null)), t: NOT(), i: 0, done: false, back: false, y: store.get("quizY", null) };
  Z.t = linked ? linked.t : cleanT(store.get("quizT", null), Z.a);
  Z.done = complete(Z.a) && (!!linked || store.get("quizDone", false));
  Z.e = Z.a; // respuestas con lo que se esté probando: las usa el resultado
  const save = () => { store.set("quiz", Z.a); store.set("quizT", Z.t); store.set("quizDone", Z.done); };

  /* ---------------- Modelos para el motor ---------------- */
  // Los costes, siempre en USD de API: m.v lleva la escala de precios elegida en la barra
  const ctx = {
    models: [...MODELS.map((m) => ({ name: m.name, family: m.family, effort: m.effort, src: m, v: { ...m.v, ...m.raw } })),
      ...DATA.extraModels.map((m) => ({ ...m, src: { v: m.v } }))],
    groupScore: (m, g) => (m.src.name ? val(m.src, "grp__" + g) : api.scoreGroup(m.v, g)),
    generalScore: (m) => { const v = val(m.src, "intelligence_index"); return v === null ? null : norm("intelligence_index", v); },
    modelMult: (f) => (PR && PR.modelMult && PR.modelMult[f]) ?? 1,
  };
  function result(a, lite) {
    const plans = DATA.plans.filter((p) => !(p.cliOnly && a.terminal !== "yes") && !(p.requires && !p.requires.includes(a.student)));
    return E.recommend({ ...DATA, plans, today: new Date().toISOString().slice(0, 10) }, ctx, a, lite);
  }

  /* ---------------- Formato ---------------- */
  const eur = (v) => (v < 0.005 ? "0 €" : nf(Math.abs(v - Math.round(v)) < 0.005 ? 0 : 2).format(v) + " €");
  const list = (a) => a.join(", ").replace(/, ([^,]*)$/, " y $1");
  const FEAT = new Map(DATA.featureList.map((f) => [f.id, f]));
  const low = (k) => FEAT.get(k).l || FEAT.get(k).t.toLowerCase(); // nombre de la función dentro de una frase
  const USE_T = Object.fromEntries(Q[0].o.map((o) => [o[0], o[2]]));
  const USE_IN = { study: "estudiar", code: "programar", agents: "tareas largas con agentes", office: "trabajo de oficina", daily: "dudas del día a día", research: "investigar", data: "datos y finanzas", pro: "temas legales o de salud", media: "imágenes y vídeo" };
  const LET = ["A", "B", "C", "D"];
  const coDot = (p) => `<i class="codot" style="background:${esc(p.color || coColor(p.co))}"></i>`;
  const bundleName = (b) => b.cards.map((c) => c.plan.name).join(" + ");
  const PRIV_T = ["Entrena con tus chats", "Puedes desactivar el entrenamiento", "Sin entrenar y borrado en 30 días", "Garantías por contrato"];
  const DIM_T = { quality: "Calidad", usage: "Uso", price: "Precio", features: "Funciones", privacy: "Privacidad" };

  /* ---------------- Preguntas: dibujo ---------------- */
  function drawQuestion() {
    const st = steps(Z.a); Z.i = Math.min(Z.i, st.length - 1);
    const q = st[Z.i], a = Z.a, os = opts(q, a), last = Z.i === st.length - 1;
    const on = (v) => (q.multi ? a[q.id].includes(v) : a[q.id] === v);
    host.innerHTML = `<div class="qz">
      <div class="qz-top"><button type="button" class="linkbtn qz-back" ${Z.i ? "" : "hidden"}>← Atrás</button>
        <div class="qz-prog" role="progressbar" aria-valuemin="1" aria-valuemax="${st.length}" aria-valuenow="${Z.i + 1}" aria-label="Pregunta ${Z.i + 1} de ${st.length}"><span style="width:${((Z.i + 1) / st.length) * 100}%"></span></div>
        <span class="qz-n">${Z.i + 1} de ${st.length}</span></div>
      <div class="qz-body ${Z.back ? "from-l" : "from-r"}">
        <h1 id="qzT" tabindex="-1">${esc(q.t)}</h1><p class="lead">${esc(q.s)}</p>
        <div class="qz-opts${q.cols === 3 ? " c3" : ""}" role="${q.multi ? "group" : "radiogroup"}" aria-labelledby="qzT">${os.map((o, i) => `<button type="button" class="qz-o" role="${q.multi ? "checkbox" : "radio"}" aria-checked="${on(o[0])}" data-i="${i}">
          <span class="gicon">${icon(o[1])}</span><span class="qt"><b>${esc(o[2])}</b><span>${esc(o[3])}</span></span><span class="qk" aria-hidden="true"></span></button>`).join("")}</div>
        <div class="qz-foot"><button type="button" class="btn primary qz-next">${last ? "Ver mi recomendación" : q.optional && !a[q.id].length ? "Ninguna, seguir" : "Seguir"}</button>
          ${complete(a) && !last ? `<button type="button" class="linkbtn qz-skip">Ir a mi resultado</button>` : ""}<span class="qz-hint" role="status"></span></div>
      </div></div>`;
    const next = host.querySelector(".qz-next"), hint = host.querySelector(".qz-hint");
    const sync = () => {
      host.querySelectorAll(".qz-o").forEach((b) => b.setAttribute("aria-checked", on(os[+b.dataset.i][0])));
      next.classList.toggle("dim", !answered(q, a));
      if (!last && q.optional) next.textContent = a[q.id].length ? "Seguir" : "Ninguna, seguir";
      hint.textContent = "";
    };
    const step = (d) => { Z.back = d < 0; Z.i += d; save(); drawQuestion(); scrollTo({ top: 0 }); host.querySelector("#qzT").focus({ preventScroll: true }); };
    const advance = () => {
      if (!answered(q, a)) { hint.textContent = "Elige una opción para seguir."; return; }
      const n = steps(a).length;
      if (Z.i >= n - 1) { Z.done = true; save(); scrollTo({ top: 0 }); drawResult(); } else step(1);
    };
    host.querySelectorAll(".qz-o").forEach((b) => b.onclick = () => {
      const v = os[+b.dataset.i][0]; Z.t = NOT();
      if (q.multi) {
        if (a[q.id].includes(v)) a[q.id] = a[q.id].filter((x) => x !== v);
        else if (a[q.id].length >= q.multi) { hint.textContent = `Máximo ${q.multi}: quita una para cambiarla.`; return; }
        else a[q.id] = [...a[q.id], v];
        sync(); save();
      } else {
        a[q.id] = v; Z.a = clean(a); sync(); save();
        setTimeout(() => { if (host.contains(b)) advance(); }, 180);
      }
    });
    host.querySelector(".qz-opts").onkeydown = (e) => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      const bs = [...host.querySelectorAll(".qz-o")], k = bs.indexOf(document.activeElement);
      e.preventDefault(); bs[(k + d + bs.length) % bs.length].focus();
    };
    next.onclick = advance;
    host.querySelector(".qz-back").onclick = () => step(-1);
    const sk = host.querySelector(".qz-skip"); if (sk) sk.onclick = () => { Z.done = true; save(); scrollTo({ top: 0 }); drawResult(); };
    sync();
  }

  /* ---------------- Resultado: textos ---------------- */
  // Qué hace cada plan dentro del lote y con qué modelo
  function rolesOf(b, i) {
    const rs = b.roles.filter((r) => r.i === i && r.part >= 0.12), by = new Map();
    for (const r of rs) { const k = r.model ? r.model.name : ""; if (!by.has(k)) by.set(k, { m: r.model, us: [], known: r.known }); by.get(k).us.push(r); }
    return [...by.values()];
  }
  function roleHtml(b, i) {
    const p = b.cards[i].plan, rs = rolesOf(b, i), out = [];
    for (const g of rs) {
      const us = g.us.map((r) => USE_IN[r.use] + (r.part < 0.85 ? " (parte)" : ""));
      out.push(`<li><b>${esc(cap(list(us)))}</b>${g.m ? `<span>con ${esc(g.m.name)}${effortTip(g)}</span>` : ""}</li>`);
    }
    const only = Z.e.features.filter((k) => (E.featVal(p, k) || 0) > Math.max(0, ...b.cards.filter((_, j) => j !== i).map((c) => E.featVal(c.plan, k) || 0)));
    if (b.cards.length > 1 && only.length) out.push(`<li><b>${esc(cap(list(only.map((k) => low(k)))))}</b><span>solo aquí</span></li>`);
    if (b.cards.length > 1 && Z.e.privacy >= 2 && p.privacy.level === Math.max(...b.cards.map((c) => c.plan.privacy.level)) && b.cards.some((c) => c.plan.privacy.level < p.privacy.level)) out.push(`<li><b>Lo privado</b><span>mejor aquí que en la otra</span></li>`);
    // De reserva: lo que también sabe hacer y ahora lleva otra app del lote
    const by = b.cards[i].by, back = Z.e.uses.filter((u) => by[u] && by[u].model && by[u].q >= 45 && !b.roles.some((r) => r.use === u && r.i === i && r.part >= 0.12) && b.roles.some((r) => r.use === u && r.i !== i));
    if (back.length) {
      const from = b.cards[b.roles.find((r) => r.use === back[0] && r.i !== i).i].plan.name;
      out.push(`<li><b>De reserva</b><span>para ${esc(list(back.map((u) => USE_IN[u])))}, con ${esc(by[back[0]].model.name)}, si agotas ${esc(from)}</span></li>`);
    }
    return out.length ? `<ul class="rz-roles">${out.join("")}</ul>` : `<p class="rz-spare">De apoyo, cuando se te acabe el límite en la otra.</p>`;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const effortTip = (g) => (g.us.some((r) => E.USES[r.use].agent) && g.m.effort ? ` en effort ${esc(g.m.effort)}` : "");
  function priceHtml(c) {
    const p = c.price, seats = c.plan.minSeats > 1 ? ` <small>(mínimo ${c.plan.minSeats} usuarios)</small>` : "";
    if (!p.discount) return `<b>${eur(p.now)}</b>${p.now ? "<small>/mes</small>" : ""}${seats}`;
    return `<b>${eur(p.now)}</b><small>/mes</small> <s>${eur(p.list)}</s>${seats}`;
  }
  function discountLine(c) {
    const d = c.price.discount; if (!d) return "";
    const then = c.price.months && c.price.after > c.price.now ? ` Después, ${eur(c.price.after)} al mes.` : "";
    return `<p class="rz-disc">${icon("tag", 14)}<span><b>${esc(d.t)}.</b> ${esc(d.what)}${then} <a href="${esc(d.url)}" target="_blank" rel="noopener">Condiciones ↗</a></span></p>`;
  }
  function reasons(r) {
    const b = r.main, a = Z.e, out = [];
    const best = Math.max(...r.all.map((x) => x.s.quality), b.s.quality);
    if (b.s.quality >= best - 3) out.push(["trophy", `Da <b>la mejor nota en lo que haces</b> de todo lo que entra en tu presupuesto.`]);
    else out.push(["trophy", `Se queda a <b>${nf(0).format(best - b.s.quality)} puntos</b> de la mejor nota posible con tu presupuesto, y compensa en lo demás.`]);
    const unk = b.roles.some((x) => !x.known);
    if (b.covered >= 0.98) out.push(["gauge", `Tu uso <b>cabe en los límites</b>${Math.max(...b.left) > 0.5 ? ", con margen de sobra" : ""}${unk ? ", según lo poco que publica la empresa" : ""}.`]);
    else out.push(["gauge", `Cubre alrededor del <b>${nf(0).format(b.covered * 100)} %</b> de tu uso. El resto, con un modelo más ligero o esperando a que se renueve el límite.`]);
    const saved = b.cards.reduce((s, c) => s + c.price.list - c.price.avg, 0) * 12;
    if (saved > 5) out.push(["tag", `Con tus descuentos te ahorras unos <b>${nf(0).format(saved)} € el primer año</b>.`]);
    if (b.cards.length > 1) {
      const single = r.all.find((x) => x.cards.length === 1);
      if (single && b.total > single.total) out.push(["layers", `Juntas rinden más que la mejor opción única (${esc(bundleName(single))}, ${eur(single.avg)} al mes).`]);
    }
    if (a.privacy > 0 && !b.privGap) out.push(["shield", `Cumple tu nivel de privacidad${b.cards.some((c) => c.plan.privacy.optOut) ? ": acuérdate de desactivar el entrenamiento en los ajustes" : ""}.`]);
    return out.slice(0, 5);
  }
  function unmetHtml(r) {
    const m = r.unmet, out = [], b = r.main; if (!m.length) return "";
    for (const x of m) {
      if (x.k === "budget") out.push(`Con ese presupuesto no hay nada que encaje; esto es lo más barato que cubre lo tuyo.`);
      if (x.k === "privacy") out.push(Z.e.privacy === 3 ? `Para datos sensibles lo correcto es un plan de empresa con contrato de tratamiento de datos. Ninguno encaja del todo con lo demás que pides; este es el que más se acerca. Quita nombres y datos identificativos antes de pegar nada.` : `Ninguna opción llega del todo a la privacidad que pides con el resto de tus respuestas; esta es la que más se acerca.`);
      if (x.k === "usage") out.push(`Con tu ritmo te vas a topar con los límites algunas semanas.`);
      if (x.k === "features") out.push(`No incluye ${esc(list(x.list.map((k) => low(k))))}.`);
      if (x.k === "unknown") out.push(`No hemos podido confirmar si incluye ${esc(list(x.list.map((k) => low(k))))}.`);
      if (x.k === "uses") out.push(`No sirve para ${esc(list(x.list.map((u) => USE_IN[u])))}.`);
    }
    return `<div class="rz-unmet">${icon("info", 16)}<div><b>${r.inBudget ? "No hay una opción perfecta" : "Tu presupuesto se queda corto"}</b><ul>${out.map((t) => `<li>${t}</li>`).join("")}</ul></div></div>`;
  }
  const ALT_T = { cheaper: ["Más barata", "coin"], private: ["Más privada", "shield"], usage: ["Más uso", "gauge"], quality: ["Más calidad", "trophy"], features: ["Más funciones", "grid"], other: ["Otra buena opción", "layers"] };
  // Qué ganas y qué pierdes frente a la recomendada, en palabras
  function tradeoffs(b, m) {
    const g = [], l = [], put = (d, txtG, txtL, th) => { if (d > th) g.push(txtG); else if (d < -th) l.push(txtL); };
    const dp = m.avg - b.avg;
    if (Math.abs(dp) >= 1) (dp > 0 ? g : l).push(`${eur(Math.abs(dp))} ${dp > 0 ? "menos" : "más"} al mes`);
    const dq = b.s.quality - m.s.quality; put(dq, `mejor nota en lo tuyo (+${nf(0).format(dq)})`, `${dq < -25 ? "bastante peor" : "algo peor"} nota en lo tuyo (−${nf(0).format(-dq)})`, 2);
    put(b.s.usage - m.s.usage, "más margen de uso", "menos margen de uso", 5);
    // Más privada, solo si lo son todas sus apps; si lo es una, se dice cuál
    const lv = (x) => x.cards.map((c) => c.plan.privacy.level), pb = Math.min(...lv(b)), pm = Math.min(...lv(m)), tb = Math.max(...lv(b)), tm = Math.max(...lv(m));
    if (Z.e.privacy > 0 && pb !== pm) (pb > pm ? g : l).push(pb > pm ? `más privacidad (${PRIV_T[pb].toLowerCase()})` : "menos privacidad en parte de lo que uses");
    if (Z.e.privacy >= 2 && tb > tm && pb <= pm) g.push(`un sitio más privado para lo delicado: ${b.cards.find((c) => c.plan.privacy.level === tb).plan.name}`);
    else if (b.cards.some((c) => c.plan.privacy.eu) && !m.cards.some((c) => c.plan.privacy.eu)) g.push("datos alojados en la UE");
    const fb = Z.e.features.filter((k) => (b.feats[k] || 0) > (m.feats[k] || 0)), fm = Z.e.features.filter((k) => (m.feats[k] || 0) > (b.feats[k] || 0));
    if (fb.length) g.push(list(fb.map((k) => low(k)))); if (fm.length) l.push(list(fm.map((k) => low(k))));
    if (b.cards.length < m.cards.length) g.push("menos apps que gestionar"); else if (b.cards.length > m.cards.length) l.push("más apps que gestionar");
    return { g, l };
  }

  /* ---------------- ¿Y si…? ---------------- */
  // Diferencias en pocas palabras: lo que se gana y lo que se pierde
  function deltas(d, id) {
    const up = [], dn = [], n0 = (v) => nf(0).format(Math.abs(v));
    if (Math.abs(d.money) >= 1) (d.money < 0 ? up : dn).push(`${eur(Math.abs(d.money))} ${d.money < 0 ? "menos" : "más"} al mes`);
    for (const s of [1, -1]) {
      const ch = d.uses.filter((x) => x.d * s >= 4), arr = s > 0 ? up : dn, sg = s > 0 ? "+" : "−";
      if (ch.length > 2 || (ch.length > 1 && ch.length === d.uses.length)) arr.push(`calidad ${sg}${n0(ch.reduce((t, x) => t + x.d, 0) / ch.length)}`);
      else for (const x of ch) arr.push(`${USE_IN[x.u]} ${sg}${n0(x.d)}`);
    }
    if (id !== "volume") {
      if (d.same && d.lasts >= 1.3) up.push(d.lasts >= 3 ? "el límite te dura más del triple" : d.lasts >= 1.9 ? "el límite te dura el doble" : `el límite te dura un ${n0((d.lasts - 1) * 100)} % más`);
      else if (Math.abs(d.usage) >= 6) (d.usage > 0 ? up : dn).push(`${d.usage > 0 ? "más" : "menos"} margen de uso`);
    }
    if (d.privacy && Z.a.privacy > 0) (d.privacy > 0 ? up : dn).push(d.privacy > 0 ? "más privada" : "menos privada");
    for (const x of d.feats) (x.d > 0 ? up : dn).push(x.d > 0 ? low(x.k) : `peor en ${low(x.k)}`);
    if (d.apps) (d.apps < 0 ? up : dn).push(`${Math.abs(d.apps) > 1 ? "dos apps" : "una app"} ${d.apps < 0 ? "menos" : "más"}`);
    return `<span class="dls">${up.map((t) => `<span class="dl up">${esc(t)}</span>`).join("")}${dn.map((t) => `<span class="dl dn">${esc(t)}</span>`).join("")}</span>`;
  }
  const VS = ["", "Dejar que entrenen con mis chats", "Desactivar yo el entrenamiento, sin más garantías", "Prescindir del contrato de datos"];
  function cedeText(id) {
    const [k, v] = id.split(":"), a = Z.a;
    if (k === "use") return [`Ceder un poco en ${USE_IN[v]}`, USE_IN[v]];
    if (k === "feat") return [`Renunciar a ${low(v)}`, low(v)];
    return { quality: ["Aceptar respuestas algo peores", "calidad"], privacy: [VS[a.privacy], "privacidad"],
      apps: [a.apps === "one" ? "Usar dos apps en vez de una" : "Usar tres apps en vez de dos", "el número de apps"], annual: ["Pagar el año por adelantado"], terminal: ["Usar la terminal"], volume: ["Usarla algo menos"] }[k];
  }
  // La conclusión de los escalones, en una o dos frases
  function ladderSays(st, i) {
    const me = st[i].b, ups = st.slice(i + 1).map((s) => s.b), dn = i ? st[i - 1].b : null, out = [], q = (b) => b.s.quality, n = (v) => nf(0).format(v);
    if (!ups.length) { if (Z.a.budget !== "inf") out.push("Gastar más no te aporta nada que se note."); }
    else {
      const top = Math.max(...ups.map(q)), jump = ups.find((b) => q(b) >= top - 3);
      if (top - q(me) < 4) out.push(`Por encima de ${eur(me.now)} apenas ganas calidad: ${ups.some((b) => b.s.usage - me.s.usage >= 5) ? "lo que compras es más uso" : "son mejoras pequeñas"}.`);
      else out.push(`El salto de calidad está en ${eur(jump.now)}: pasas de ${n(q(me))} a ${n(q(jump))}.`);
    }
    if (dn) {
      const loss = q(me) - q(dn);
      if (loss < 4 && dn.covered >= 0.98 && me.s.usage - dn.s.usage < 8) out.push(`Con ${eur(dn.now)} te quedas casi igual.`);
      else if (dn.covered < 0.9) out.push(`Bajar a ${eur(dn.now)} se te queda corto: cubre el ${n(dn.covered * 100)} % de tu uso.`);
      else if (loss >= 4) out.push(`Bajar a ${eur(dn.now)} te cuesta ${n(loss)} puntos de calidad.`);
    }
    return out.join(" ");
  }
  function whatIf(x, mine, trying) {
    const st = x.steps, has = (s, b) => s.budgets.includes(b), iMe = st.findIndex((s) => has(s, mine.budget)), sel = Z.t.budget ?? mine.budget;
    const bar = (n, v) => `<span class="if-b"><span>${n}</span><i><i style="width:${Math.max(2, Math.min(100, v)).toFixed(0)}%"></i></i><span>${nf(0).format(v)}</span></span>`;
    const cards = st.map((s, i) => `<button type="button" class="if-s" role="radio" aria-checked="${has(s, sel)}" data-k="b${s.from}" data-b="${has(s, mine.budget) ? "" : s.from}">
      <span class="if-p"><b>${eur(s.b.now)}</b>${s.b.now ? "<small>/mes</small>" : ""}${i === iMe ? `<span class="badge">lo tuyo</span>` : ""}</span>
      <span class="if-n">${esc(bundleName(s.b))}</span>${bar("Calidad", s.b.s.quality)}${bar("Uso", s.b.s.usage)}</button>`).join("");
    // Filas: las que sirven de algo y las que ya están puestas. Como mucho seis, en su orden
    const val = (q) => (q.on ? 1e3 : 0) + Math.max(0, -q.d.money) + Math.max(0, ...q.d.uses.map((u) => u.d)) + Math.max(0, q.d.usage) / 2;
    const good = x.rows.filter((q) => q.on || q.worth), top = new Set(good.slice().sort((p, q) => val(q) - val(p)).slice(0, 6)), rows = good.filter((q) => top.has(q));
    const none = x.rows.filter((q) => !q.on && !q.worth).map((q) => cedeText(q.id)[1]).filter(Boolean);
    const row = (q) => `<button type="button" class="if-r" role="switch" aria-checked="${q.on}" data-k="${q.id}" data-c="${q.id}"><span class="if-tg" aria-hidden="true"></span>
      <span class="if-t"><b>${esc(cedeText(q.id)[0])}</b><span>${q.d.same ? `${q.on ? "Sigues" : "Seguirías"} con ${esc(bundleName(q.b))}` : `${esc(bundleName(q.b))}, ${eur(q.b.now)} al mes`}</span></span>${deltas(q.d, q.id)}</button>`;
    const same = E.diff(x.cur.main, x.base, mine);
    return `<section class="rz-sec rz-if" id="rzIf"><h2>¿Y si…?</h2><p class="if-l">Toca algo y se recalcula todo. Tus respuestas no se pierden.</p>
      <h3 id="ifB">¿Y si gastas más, o menos?</h3>
      ${st.length > 1 ? `<div class="if-steps" role="radiogroup" aria-labelledby="ifB">${cards}</div>` : ""}<p class="if-say">${esc(st.length > 1 ? ladderSays(st, Math.max(0, iMe)) : "Ni gastando más ni gastando menos sale nada mejor para ti.")}</p>
      <h3>¿Y si cedes en algo?</h3>
      ${rows.length ? `<div class="if-rows">${rows.map(row).join("")}</div>` : ""}
      ${none.length ? `<p class="if-say">${rows.length ? "" : "No te hace falta. "}Ceder en ${esc(none.join(", ").replace(/, ([^,]*)$/, " o $1"))} no te aporta nada ahora mismo.</p>` : rows.length ? "" : `<p class="if-say">No hay nada en lo que ceder te salga a cuenta.</p>`}
      ${trying ? `<div class="if-now" role="status"><p><b>${esc(bundleName(x.cur.main))}</b> <span>${eur(x.cur.main.now)} al mes</span></p>${same.same && Math.abs(same.money) < 1 && same.lasts < 1.3 ? `<span class="dls">Sale lo mismo que sin tocar nada</span>` : deltas(same)}<button type="button" class="btn rz-undo">Volver a lo mío</button></div>` : ""}</section>`;
  }
  // Al probar algo, la sección se queda quieta en pantalla aunque cambie de alto lo de arriba
  function retry(t, key) {
    const y = $("#rzIf").getBoundingClientRect().top; Z.t = t; save(); drawResult(true);
    scrollTo({ top: scrollY + $("#rzIf").getBoundingClientRect().top - y, behavior: "instant" });
    const el = key && [...host.querySelectorAll("#rzIf [data-k]")].find((e) => e.dataset.k === key); if (el) el.focus({ preventScroll: true });
  }
  function bindIf() {
    const t = Z.t, sec = $("#rzIf");
    sec.querySelectorAll(".if-s").forEach((b) => b.onclick = () => retry({ ...t, budget: b.dataset.b === "" ? null : +b.dataset.b }, b.dataset.k));
    sec.querySelectorAll(".if-r").forEach((b) => b.onclick = () => { const id = b.dataset.c; retry({ ...t, cede: t.cede.includes(id) ? t.cede.filter((x) => x !== id) : [...t.cede, id] }, id); });
    const g = sec.querySelector(".if-steps"); if (g) g.onkeydown = (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
      const bs = [...g.children]; e.preventDefault(); bs[(bs.indexOf(document.activeElement) + d + bs.length) % bs.length].focus();
    };
    host.querySelectorAll(".rz-undo").forEach((b) => b.onclick = () => retry(NOT()));
  }

  /* ---------------- Resultado: dibujo ---------------- */
  function drawResult(still) {
    const mine = forEngine(Z.a), x = E.explore(result, mine, Z.t), r = x.cur, m = r.main, trying = Z.t.cede.length > 0 || Z.t.budget !== null;
    const a = Z.e = E.concede(mine, Z.t.cede, Z.t.budget);
    const picks = [{ kind: "main", b: m }, ...r.alts].slice(0, 4);
    picks.forEach((p, i) => { p.l = LET[i]; });
    const badge = (p) => `<span class="ltr l${p.l}">${p.l}</span>`;
    const tile = (b, i) => { const c = b.cards[i], p = c.plan; return `<div class="rz-plan"><div class="rz-ph">${coDot(p)}<h3>${esc(p.name)}</h3><span class="rz-pp">${priceHtml(c)}</span></div>
      ${roleHtml(b, i)}${discountLine(c)}<p class="rz-lim">${esc(p.limits)}</p><a class="linkbtn" href="${esc(p.url)}" target="_blank" rel="noopener">Ver el plan ↗</a></div>`; };
    const total = (b) => { const ch = Math.abs(b.after - b.now) > 0.5; return `<span class="rz-tot"><b>${eur(b.now)}</b> al mes${ch ? ` ahora · ${eur(b.after)} cuando acaben los descuentos` : ""}</span>`; };

    host.innerHTML = `<div class="rz">
      <div class="rz-ans"><span class="flabel">Tus respuestas</span>${steps(Z.a).map((q, i) => `<button type="button" class="chip" data-i="${i}" title="Cambiar">${esc(ansText(q, Z.a))}</button>`).join("")}
        <span class="rz-act"><button type="button" class="linkbtn" id="rzCopy">Copiar enlace</button><button type="button" class="linkbtn" id="rzAgain">Empezar de nuevo</button></span></div>

      <section class="rz-main${still ? " still" : ""}"><p class="eyebrow">${trying ? `Con lo que estás probando · <button type="button" class="linkbtn rz-undo">Volver a lo mío</button>` : "Lo que más te conviene"}</p>
        <div class="rz-mh"><h1>${badge(picks[0])}${m.cards.map((c) => esc(c.plan.name)).join(`<span class="plus">+</span>`)}</h1>${total(m)}</div>
        <ul class="rz-why">${reasons(r).map(([ic, t]) => `<li>${icon(ic, 16)}<span>${t}</span></li>`).join("")}</ul>
        ${unmetHtml(r)}
        <div class="rz-plans n${m.cards.length}">${m.cards.map((_, i) => tile(m, i)).join("")}</div>
        ${r.extra ? `<p class="rz-stretch">${icon("tag", 15)}<span>De apoyo y sin pagar más: <b>${esc(r.extra.card.plan.name)}</b>${r.extra.card.price.discount ? " (te sale gratis)" : ""}, para ${esc(list(r.extra.adds.slice(0, 4).map((k) => low(k))))}. <a href="${esc(r.extra.card.plan.url)}" target="_blank" rel="noopener">Ver ↗</a></span></p>` : ""}
      </section>

      ${whatIf(x, mine, trying)}

      ${picks.length > 1 ? `<section class="rz-sec"><h2>Un poco peores en conjunto, mejores en algo</h2>
        <div class="rz-alts">${picks.slice(1).map((p) => { const t = tradeoffs(p.b, m), [n, ic] = ALT_T[p.kind]; return `<article class="rz-alt"><p class="rz-k">${icon(ic, 15)}${esc(n)}</p>
          <h3>${badge(p)}<span>${p.b.cards.map((c) => esc(c.plan.name)).join(" + ")}</span></h3>${total(p.b)}
          <dl>${t.g.length ? `<dt>Ganas</dt><dd>${cap(esc(list(t.g)))}</dd>` : ""}${t.l.length ? `<dt>Pierdes</dt><dd>${cap(esc(list(t.l)))}</dd>` : ""}</dl>
          ${p.b.cards.map((c) => discountLine(c)).join("")}</article>`; }).join("")}</div></section>` : ""}

      <section class="rz-sec"><h2>Comparadas en lo que te importa</h2>
        <div class="rz-key">${picks.map((p) => `<span>${badge(p)}${esc(bundleName(p.b))}</span>`).join("")}</div>
        <div class="rz-charts"><figure class="rz-fig wide"><figcaption><b id="rzMapT"></b><div class="seg" id="rzY"></div></figcaption><div id="rzMap" class="rz-map"></div></figure>
          <figure class="rz-fig"><figcaption><b>Nota en cada uso tuyo</b><small>0 a 100, el mejor modelo que te da cada opción sin pasarte del límite</small></figcaption><div id="rzUses"></div></figure>
          <figure class="rz-fig"><figcaption><b>Perfil de cada opción</b><small>0 a 100. Ordenado por lo que más pesa en tus respuestas</small></figcaption><div id="rzProf"></div></figure></div></section>

      <section class="rz-sec"><h2>Qué incluye cada una</h2><div class="cmp-wrap rz-tw">${table(picks, a, badge)}</div>
        <p class="rz-note"><span class="fm y"></span> incluido <span class="fm h"></span> con límites <span class="fm n"></span> no incluido <span class="fm q">?</span> sin confirmar. En las combinaciones cuenta lo que tenga cualquiera de sus apps.</p></section>

      ${tips(r, a)}
      <section class="rz-sec"><details class="rz-how"><summary>Cómo se ha calculado</summary>${how(r, a)}</details></section></div>`;

    bindIf();
    host.querySelectorAll(".rz-ans .chip").forEach((b) => b.onclick = () => { Z.i = +b.dataset.i; Z.done = false; Z.back = true; drawQuestion(); scrollTo({ top: 0 }); });
    $("#rzAgain").onclick = () => { Z.a = clean(null); Z.t = NOT(); Z.i = 0; Z.done = false; save(); drawQuestion(); scrollTo({ top: 0 }); };
    $("#rzCopy").onclick = async (e) => {
      const u = location.href.split("#")[0] + "#elegir?" + encodeURIComponent(JSON.stringify(trying ? { ...Z.a, t: Z.t } : Z.a));
      try { await navigator.clipboard.writeText(u); e.target.textContent = "Enlace copiado"; } catch (x) { prompt("Copia este enlace:", u); }
    };
    drawUses(picks, a); drawProfile(picks, r.weights); mapTabs(r, picks, a);
  }
  function ansText(q, a) {
    const os = opts(q, a), t = (v) => (os.find((o) => o[0] === v) || [])[2];
    if (q.id === "budget") return a.budget === "inf" ? "Sin tope de precio" : a.budget === 0 ? "Solo gratis" : `Hasta ${a.budget} €`;
    if (q.id === "student") return a.student === "no" ? "No estudio ni doy clase" : t(a.student);
    if (q.id === "terminal") return a.terminal === "yes" ? "Uso la terminal" : "Sin terminal";
    if (q.id === "apps") return { one: "Una sola app", two: "Hasta dos apps", any: "Las apps que hagan falta" }[a.apps];
    if (q.multi) return a[q.id].length ? (a[q.id].length > 2 ? `${t(a[q.id][0])} y ${a[q.id].length - 1} más` : a[q.id].map(t).join(" y ")) : q.id === "features" ? "Sin funciones concretas" : "Sin otros descuentos";
    return t(a[q.id]);
  }

  /* ---------------- Gráficas ---------------- */
  // Nota por uso: una fila por opción dentro de cada uso
  function useOf(b, u) { let q = 0, part = 0, m = null; for (const r of b.roles) if (r.use === u) { q += r.part * r.q; part += r.part; if (!m || r.part > m.part) m = r; } return { q: q + Math.max(0, 1 - part) * 15, part, m }; }
  function drawUses(picks, a) {
    const h = $("#rzUses");
    h.innerHTML = a.uses.map((u) => `<div class="ub"><p>${esc(USE_T[u])}</p>${picks.map((p) => { const x = useOf(p.b, u), v = x.part ? x.q : 0; return `<div class="ubr" data-l="${p.l}" data-u="${u}" tabindex="0"><span class="ltr l${p.l}">${p.l}</span><span class="ubt"><i class="b${p.l}" style="width:${v.toFixed(1)}%"></i></span><span class="ubv">${x.part ? nf(0).format(v) : "—"}</span></div>`; }).join("")}</div>`).join("");
    h.querySelectorAll(".ubr").forEach((el) => { const p = picks.find((x) => x.l === el.dataset.l), x = useOf(p.b, el.dataset.u); bindTip(el, () => `<b>${esc(bundleName(p.b))}</b><div class="tt-n">${x.m ? (x.m.model ? `Con ${esc(x.m.model.name)}${x.m.model.effort ? " " + esc(x.m.model.effort) : ""}, en ${esc(p.b.cards[x.m.i].plan.name)}` : `Con ${esc(p.b.cards[x.m.i].plan.name)}`) + (x.part < 0.98 ? `. Tu uso solo cabe al ${nf(0).format(x.part * 100)} %` : "") : "No sirve para esto"}</div>`); });
  }
  // Perfil: una línea por criterio con un punto por opción
  function drawProfile(picks, w) {
    const ks = E.DIMS.filter((k) => w[k] > 0).sort((x, y) => w[y] - w[x]), h = $("#rzProf");
    h.innerHTML = ks.map((k) => {
      // Puntos casi iguales: se separan en vertical para que ninguno tape a otro
      const pts = picks.map((p) => ({ l: p.l, v: Math.max(0, Math.min(100, p.b.s[k])), n: bundleName(p.b) })).sort((x, y) => x.v - y.v);
      const lanes = []; for (const q of pts) { let i = lanes.findIndex((e) => q.v - e >= 7); if (i < 0) { i = lanes.length; } lanes[i] = q.v; q.y = i; }
      const n = lanes.length; return `<div class="pf"><span class="pfn">${DIM_T[k]}</span><div class="pft" style="height:${Math.max(26, n * 21 + 5)}px"><i class="pfl"></i>${pts.map((q) => `<span class="ltr l${q.l}" data-t="${esc(q.n)}: ${nf(0).format(q.v)}" tabindex="0" style="left:${q.v}%;top:${((q.y + 0.5) / n) * 100}%">${q.l}</span>`).join("")}</div></div>`;
    }).join("") + `<div class="pf ax"><span></span><div class="pft"><span>peor</span><span>mejor</span></div></div>`;
    h.querySelectorAll(".pft .ltr").forEach((el) => bindTip(el, () => esc(el.dataset.t)));
  }
  // Mapa: precio real al mes frente a lo que elija; todas las opciones que entran, y las elegidas con su letra
  const YS = { total: ["Encaje global", (b) => b.total], quality: ["Nota en lo tuyo", (b) => b.s.quality], usage: ["Uso", (b) => b.s.usage], features: ["Funciones", (b) => b.s.features], privacy: ["Privacidad", (b) => b.s.privacy] };
  function mapTabs(r, picks, a) {
    const ks = ["total", ...["quality", "usage", "features", "privacy"].filter((k) => r.weights[k] > 0)];
    if (!ks.includes(Z.y)) Z.y = a.priority && ks.includes(a.priority) ? a.priority : "quality";
    const seg = $("#rzY");
    seg.innerHTML = ks.map((k) => `<button type="button" data-k="${k}">${YS[k][0]}</button>`).join("");
    const paint = () => { seg.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.k === Z.y)); $("#rzMapT").textContent = `${YS[Z.y][0]} frente a lo que pagas`; drawMap(r, picks); };
    seg.querySelectorAll("button").forEach((b) => b.onclick = () => { Z.y = b.dataset.k; store.set("quizY", Z.y); paint(); });
    paint();
    if (!Z.ro) { Z.ro = new ResizeObserver(() => { if (Z.map && host.contains(Z.map[2])) drawMap(Z.map[0], Z.map[1]); }); Z.ro.observe(host); }
  }
  function drawMap(r, picks) {
    const h = $("#rzMap"), W = h.clientWidth, H = h.clientHeight; if (!W || !H) return;
    Z.map = [r, picks, h];
    const f = YS[Z.y][1], pk = new Set(picks.map((p) => p.b));
    // De fondo, la mejor opción de cada precio y tamaño: todas las combinaciones serían miles
    const seen = new Map();
    for (const b of r.all) { const k = Math.round(b.avg) + "|" + Math.round(f(b) / 4); if (!pk.has(b) && !seen.has(k)) seen.set(k, b); }
    const bg = [...seen.values()].slice(0, 90), all = [...bg, ...pk];
    const M = { l: 40, r: 18, t: 14, b: 40 }, x1 = Math.max(10, ...all.map((b) => b.avg)) * 1.05, ys = all.map(f), lo = Math.max(0, Math.floor((Math.min(...ys) - 4) / 10) * 10), hi = Math.min(105, Math.ceil((Math.max(...ys) + 3) / 10) * 10);
    const sx = (v) => M.l + 12 + Math.sqrt(v / x1) * (W - M.l - M.r - 12), sy = (v) => H - M.b - ((v - lo) / Math.max(1, hi - lo)) * (H - M.t - M.b);
    const xt = [0, 5, 10, 20, 50, 100, 200, 400].filter((v) => v <= x1), yt = []; for (let v = lo; v <= hi; v += hi - lo > 50 ? 20 : 10) yt.push(v);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(YS[Z.y][0])} frente a euros al mes; los valores están también en la tabla">`;
    for (const v of yt) s += `<line class="gridline" x1="${M.l}" x2="${W - M.r}" y1="${sy(v)}" y2="${sy(v)}"/><text class="tick" x="${M.l - 8}" y="${sy(v) + 4}" text-anchor="end">${v}</text>`;
    for (const v of xt) s += `<text class="tick" x="${sx(v)}" y="${H - M.b + 18}" text-anchor="middle">${v} €</text>`;
    s += `<text class="axis-title" x="${(M.l + W - M.r) / 2}" y="${H - 4}" text-anchor="middle">€ al mes, media del primer año con tus descuentos</text>`;
    // Lo mejor a cada precio (frontera de Pareto): lo que queda por debajo de la línea cuesta igual o más y da menos
    const front = []; for (const b of r.all.slice().sort((p, q) => p.avg - q.avg || f(q) - f(p))) if (!front.length || f(b) > f(front[front.length - 1]) + 0.01) front.push(b);
    if (front.length > 1) {
      const pt = front.map((b) => [sx(b.avg), sy(f(b))]), last = pt[pt.length - 1];
      s += `<path class="mfr" d="M${pt[0].map((v) => v.toFixed(1))}${pt.slice(1).map(([x, y]) => `H${x.toFixed(1)}V${y.toFixed(1)}`).join("")}H${W - M.r}"/><text class="mfl" x="${W - M.r}" y="${Math.max(10, last[1] - 9).toFixed(1)}" text-anchor="end">lo mejor a cada precio</text>`;
    }
    bg.forEach((b, i) => { s += `<circle class="mbg" data-i="${i}" cx="${sx(b.avg).toFixed(1)}" cy="${sy(f(b)).toFixed(1)}" r="4.5"/>`; });
    // Letras: si dos caen casi en el mismo punto, se apartan un poco
    const put = [];
    for (const p of picks) { let x = sx(p.b.avg), y = sy(f(p.b)); for (let t = 0; t < 8 && put.some((q) => Math.hypot(q.x - x, q.y - y) < 23); t++) x += 24; put.push({ x, y, p }); }
    for (const q of put.slice().reverse()) s += `<g class="mpk l${q.p.l}" data-l="${q.p.l}" transform="translate(${q.x.toFixed(1)},${q.y.toFixed(1)})" tabindex="0"><circle r="17" fill="transparent"/><circle class="mc" r="11.5"/><text y="4" text-anchor="middle">${q.p.l}</text></g>`;
    h.innerHTML = s + "</svg>";
    const tip = (b) => `<b>${esc(bundleName(b))}</b><div class="tt-n">${eur(b.avg)} al mes de media · ${YS[Z.y][0].toLowerCase()} ${nf(0).format(f(b))}</div>`;
    h.querySelectorAll(".mbg").forEach((el) => bindTip(el, () => tip(bg[+el.dataset.i])));
    h.querySelectorAll(".mpk").forEach((el) => bindTip(el, () => tip(picks.find((p) => p.l === el.dataset.l).b)));
  }

  /* ---------------- Tabla ---------------- */
  function table(picks, a, badge) {
    const row = (n, f, cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><td class="mn">${n}</td>${picks.map((p) => `<td class="v">${f(p.b)}</td>`).join("")}</tr>`;
    const each = (b, f) => (b.cards.length === 1 ? f(b.cards[0]) : b.cards.map((c) => `<div class="tc"><span>${coDot(c.plan)}${esc(c.plan.short || c.plan.name)}</span>${f(c)}</div>`).join(""));
    const mark = (v) => (v === null ? `<span class="fm q" role="img" aria-label="sin confirmar">?</span>` : `<span class="fm ${v >= 1 ? "y" : v > 0 ? "h" : "n"}" role="img" aria-label="${v >= 1 ? "incluido" : v > 0 ? "con límites" : "no incluido"}"></span>`);
    const feat = (k) => row(`${esc(FEAT.get(k).t)}${a.features.includes(k) ? `<span class="badge">la pediste</span>` : ""}`, (b) => {
      const vs = b.cards.map((c) => ({ c, v: E.featVal(c.plan, k), n: c.plan.feats[k] && c.plan.feats[k].n })), known = vs.filter((x) => x.v !== null), top = known.length ? known.reduce((x, y) => (y.v > x.v ? y : x)) : { v: null };
      return mark(top.v) + (top.v ? `<small>${b.cards.length > 1 ? esc(top.c.plan.short || top.c.plan.name) + (top.n ? ": " : "") : ""}${esc(top.n || "")}</small>` : "");
    });
    const asked = a.features, rest = DATA.featureList.map((f) => f.id).filter((k) => !asked.includes(k) && picks.some((p) => p.b.cards.some((c) => E.featVal(c.plan, k) !== null)));
    const cat = (t) => `<tr class="cat"><td colspan="${picks.length + 1}">${t}</td></tr>`;
    return `<table class="cmp rz-t"><thead><tr><th scope="col">Opción</th>${picks.map((p) => `<th scope="col"><span class="rz-th">${badge(p)}<span>${p.b.cards.map((c) => esc(c.plan.name)).join(" + ")}</span></span></th>`).join("")}</tr></thead><tbody>
      ${cat("Lo que pagas")}${row("Ahora, al mes", (b) => `<b>${eur(b.now)}</b>${b.cards.length > 1 ? `<small>${b.cards.map((c) => eur(c.price.now)).join(" + ")}</small>` : ""}`)}
      ${row("Cuando acaben los descuentos", (b) => eur(b.after))}${row("Total del primer año", (b) => `${nf(0).format(b.avg * 12)} €`)}
      ${cat("Lo que te da")}${row("Encaje con tus respuestas", (b) => `<b>${nf(0).format(b.total)}</b> / 100`)}
      ${row("Modelos", (b) => each(b, (c) => `<small>${esc(c.plan.modelsText)}</small>`))}${row("Límites", (b) => each(b, (c) => `<small>${esc(c.plan.limits)}</small>`))}
      ${row("Cuánto de tu uso cabe", (b) => `${nf(0).format(b.covered * 100)} %${b.roles.some((x) => !x.known) ? "<small>estimación floja</small>" : ""}`)}
      ${asked.length ? cat("Las funciones que pediste") + asked.map(feat).join("") : ""}${cat("Otras funciones")}${rest.map(feat).join("")}
      ${cat("Privacidad")}${row("¿Entrena con lo tuyo?", (b) => each(b, (c) => `<small>${esc(c.plan.privacy.train)}</small>`))}
      ${row("Cuánto lo guarda", (b) => each(b, (c) => `<small>${esc(c.plan.privacy.keep)}</small>`))}${row("Dónde", (b) => each(b, (c) => `<small>${esc(c.plan.privacy.where)}</small>`))}</tbody></table>`;
  }

  /* ---------------- Trucos y método ---------------- */
  function tips(r, a) {
    const ids = new Set(r.main.ids), out = [];
    for (const t of DATA.tips) {
      if (t.plans && !t.plans.some((p) => ids.has(p))) continue;
      if (t.uses && !t.uses.some((u) => a.uses.includes(u))) continue;
      if (t.student && !t.student.includes(a.student)) continue;
      if (t.notStudent && t.notStudent.includes(a.student)) continue;
      if (t.minPrivacy && a.privacy < t.minPrivacy) continue;
      if (t.paid && r.main.nPaid < 1) continue;
      if (t.duo && r.main.cards.length < 2) continue;
      if (t.until && new Date(t.until + "T23:59:59") < new Date()) continue;
      out.push(t);
    }
    if (!out.length) return "";
    return `<section class="rz-sec"><h2>Para exprimirlo</h2><div class="rz-tips">${out.slice(0, 6).map((t) => `<div class="rz-tip"><b>${esc(t.t)}</b><p>${esc(t.s)}${t.url ? ` <a href="${esc(t.url)}" target="_blank" rel="noopener">Fuente ↗</a>` : ""}</p></div>`).join("")}</div></section>`;
  }
  function how(r, a) {
    const L = E.LEVELS[a.volume], ag = isAgent(a), w = r.weights, sum = E.DIMS.reduce((s, k) => s + w[k], 0), ps = new Map();
    for (const b of [r.main, ...r.alts.map((x) => x.b)]) for (const c of b.cards) ps.set(c.plan.id, c.plan);
    return `<p>Se han comparado <b>${nf(0).format(r.all.length)}</b> opciones que entran en tu presupuesto, sueltas y combinadas, de ${DATA.plans.length} planes revisados el ${esc(DATA.checked.split("-").reverse().join("-"))}.</p>
      <ul><li><b>Pesos según tus respuestas:</b> ${E.DIMS.filter((k) => w[k] > 0).sort((x, y) => w[y] - w[x]).map((k) => `${DIM_T[k].toLowerCase()} ${nf(0).format((100 * w[k]) / sum)} %`).join(", ")}.</li>
      <li><b>Calidad:</b> la nota de los benchmarks de cada uso (los de «Para qué»), con el modelo que mejor combina nota y límite. Imágenes y vídeo no tienen benchmark aquí: cuenta si el plan los incluye.</li>
      <li><b>Uso:</b> suponemos ${ag ? `${nf(0).format(L.tasks)} tareas de agente y ${nf(0).format(L.chats)} preguntas` : `${nf(0).format(L.chats)} preguntas`} al mes, repartidas entre tus usos. Lo que cabe en cada plan es una estimación: casi ninguna empresa publica una cifra exacta.</li>
      <li><b>Precio:</b> media de los 12 primeros meses con IVA y con los descuentos que te corresponden, sin contar los caducados ni los que no valen en España.</li>
      <li><b>Privacidad:</b> nos creemos lo que dice cada empresa. Miramos si entrena por defecto, si se puede desactivar, cuánto guarda y si hay contrato de tratamiento de datos.</li></ul>
      <p>Fuera de la comparación: ${DATA.excluded.map(([n, w]) => `<b>${esc(n)}</b> (${esc(w)})`).join("; ")}.</p>
      <table class="rz-src"><tbody>${[...ps.values()].map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.cap && p.cap.note ? p.cap.note : "Sin cifra de límites: se supone un uso moderado.")}</td><td>${(p.sources || []).map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(" · ")}</td></tr>`).join("")}</tbody></table>`;
  }

  return function render() {
    // Enlace compartido abierto con la página ya cargada
    const l = fromLink(); if (l && complete(l.a)) { Z.a = l.a; Z.t = l.t; Z.done = true; save(); history.replaceState(null, "", "#elegir"); }
    if (Z.done && complete(Z.a)) drawResult(); else { Z.done = false; drawQuestion(); }
  };
};
