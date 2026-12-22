// Configuración editable de la web: grupos de tareas y presets.
// Para cada grupo: metrics = [[id_de_métrica, peso], ...]. Los ids están en
// data/benchmarks.csv (columna "column") o son ext_* (data/external_benchmarks.json).
//
// La puntuación de un grupo (0–100) es la media ponderada de cada benchmark
// normalizado entre el peor (0) y el mejor (100) modelo del dataset. Si en un
// benchmark "menos es mejor", se invierte. Los costes y tiempos se normalizan
// en escala logarítmica. Un benchmark solo entra en la nota si lo tienen al
// menos la mitad de los modelos, salvo que actives "incluir datos parciales".
// Un modelo solo recibe nota si tiene medido al menos minGroupWeight del peso del grupo.

window.AA_CONFIG = {
  families: {
    // color (paleta validada para daltonismo) + forma del marcador
    "Fable":         { color: "#4a3aa7", shape: "circle" },
    "Opus":          { color: "#e34948", shape: "diamond" },
    "Sonnet":        { color: "#2a78d6", shape: "square" },
    "Haiku":         { color: "#1baf7a", shape: "triangle" },
    "Gemini Carbon": { color: "#eda100", shape: "hexagon", short: "Carbon" },
    // 10.º color, fuera de la paleta base: frente a los otros 9, ΔE normal ≥ 18 y
    // CVD (protan/deutan) ≥ 11. Repite la forma de Sonnet, pero no su color ni su empresa.
    "Gemini Hydrogen": { color: "#a01860", shape: "square", short: "Hydrogen" },
    // Neon, Helium y las familias de Meta, Kimi y Mistral: colores elegidos con CIEDE2000 (normal,
    // protan y deutan). La pareja nueva más parecida queda a 10,6, y dos familias con la misma
    // forma están siempre a 29 o más. Con 18 familias, la forma es tan importante como el color.
    "Gemini Neon":     { color: "#8d4441", shape: "cross", short: "Neon" },
    "Gemini Helium":   { color: "#372b1d", shape: "triangle", short: "Helium" },
    // OpenAI: los 3 tonos libres de la paleta + el azul claro; validado con los 5
    // anteriores (ΔE normal ≥ 12,6). La forma distingue los pares más parecidos.
    "GPT Astra":     { color: "#008300", shape: "star", short: "Astra" },
    "GPT Sol":       { color: "#e87ba4", shape: "pentagon", short: "Sol" },
    "GPT Terra":     { color: "#9085e9", shape: "cross", short: "Terra" },
    "GPT Luna":      { color: "#86b6ef", shape: "triangle-down", short: "Luna" },
    "Muse Wonder Full": { color: "#45b5b1", shape: "hexagon", short: "Wonder Full" },
    "Muse Ember":       { color: "#4b0851", shape: "diamond", short: "Ember" },
    "Kimi Pro":         { color: "#1b3235", shape: "pentagon" },
    "Kimi Flash":       { color: "#6f867d", shape: "circle" },
    "Mistral Flash":    { color: "#284700", shape: "triangle-down" },
    "Mistral Nano":     { color: "#836186", shape: "star" },
  },
  // Empresas (campo provider de cada modelo): nombre en la barra y abreviatura en móvil.
  // Las familias se agrupan por empresa en el orden de "families".
  // color: el de la empresa en las gráficas de suscripciones (allí cada familia solo
  // cambia de forma). Paleta validada para daltonismo (ΔE CVD ≥ 15, normal ≥ 20).
  companies: {
    Anthropic: { name: "Anthropic", abbr: "A", color: "#e34948" },
    Google:    { name: "Google",    abbr: "G", color: "#eda100" },
    OpenAI:    { name: "OpenAI",    abbr: "O", color: "#2a78d6" },
    Meta:      { name: "Meta",      abbr: "M", color: "#45b5b1" },
    Kimi:      { name: "Kimi",      abbr: "K", color: "#111111" },
    Mistral:   { name: "Mistral",   abbr: "Mi", color: "#a01860" },
  },
  efforts: ["max", "xhigh", "high", "medium", "low", "minimal"],
  coverageThreshold: 0.5,
  // Parte mínima del peso de un grupo que un modelo debe tener medida para recibir nota en él
  minGroupWeight: 0.7,

  groups: [
    { id: "software", short: "Software", icon: "code", name: "Ingeniería de software",
      desc: "Programar como agente: implementar, refactorizar y resolver tareas reales en repositorios y terminal.",
      metrics: [["frontiercode_2_0", 1.5], ["terminal_bench_4_1", 1.5]] },
    { id: "bugs", short: "Bugs y ciber", icon: "bug", name: "Bugs y ciberseguridad",
      desc: "Encontrar, reproducir y parchear fallos y vulnerabilidades. El Cyber Index de Artificial Analysis y CyberBench (Vals AI) solo cubren unos pocos de estos modelos: salvo que incluyas datos parciales, la nota usa proxies (terminal y código agéntico).",
      metrics: [["aa_cyber_index", 2], ["ext_cyberbench", 1.5], ["terminal_bench_4_1", 1], ["frontiercode_2_0", 0.5]] },
    { id: "agents", short: "Agentes", icon: "bolt", name: "Agentes y automatización",
      desc: "Completar flujos largos con herramientas: aplicaciones SaaS, terminal y proyectos con muchos archivos.",
      metrics: [["automationbench", 1.5], ["terminal_bench_4_1", 1], ["briefcase_elo", 1]] },
    { id: "science", short: "Ciencia", icon: "flask", name: "Investigación científica",
      desc: "Flujos de investigación, física de nivel investigador y conocimiento experto.",
      metrics: [["terminal_bench_science", 1.5], ["frontierphysics", 1], ["critpt_v2_hard", 1], ["hle_diamond", 0.5], ["vials", 1], ["mka_climb_wsr", 0.5]] },
    { id: "reasoning", short: "Razonamiento", icon: "brain", name: "Razonamiento experto",
      desc: "Preguntas de frontera en matemáticas, ciencia y humanidades que requieren razonamiento profundo.",
      metrics: [["hle_diamond", 1.5], ["critpt_v2_hard", 1], ["omniscience_accuracy", 0.5]] },
    { id: "qa", short: "Dudas fiables", icon: "shield", name: "Consulta de dudas fiable",
      desc: "Responder preguntas factuales sin inventar: precisión, alucinación y saber decir «no lo sé».",
      metrics: [["omniscience_index", 1.5], ["omniscience_hallucination_rate", 1], ["omniscience_accuracy", 1], ["hle_diamond", 0.5]] },
    { id: "consulting", short: "Consultoría", icon: "briefcase", name: "Consultoría y asesoramiento",
      desc: "Trabajo de conocimiento de largo recorrido: informes, análisis, estrategia y entregables profesionales.",
      metrics: [["briefcase_elo", 1.5], ["cap_strategy_ops", 1], ["gdp_pdf_all_pass", 0.5]] },
    { id: "engineering", short: "Ing. técnica", icon: "gear", name: "Ingeniería técnica",
      desc: "Ingeniería civil, eléctrica y mecánica: diseño, análisis, cálculo y documentación técnica.",
      metrics: [["cap_engineering", 2], ["terminal_bench_science", 0.5], ["frontierphysics", 0.5]] },
    { id: "finance", short: "Finanzas", icon: "chart", name: "Finanzas y economía",
      desc: "Contabilidad, finanzas corporativas, análisis económico y modelado cuantitativo.",
      metrics: [["cap_finance_accounting", 1.5], ["cap_economics", 1], ["atlas_finance", 1], ["gdp_pdf_all_pass", 0.5]] },
    { id: "legal", short: "Legal", icon: "scale", name: "Legal",
      desc: "Contratos, investigación jurídica, redacción y revisión de cumplimiento.",
      metrics: [["cap_legal", 1.5], ["harvey_lab", 1]] },
    { id: "health", short: "Salud", icon: "pulse", name: "Salud y medicina",
      desc: "Conocimiento clínico, conversaciones de salud y razonamiento sobre historiales médicos largos.",
      metrics: [["cap_healthcare_medical", 1.5], ["mlcr", 1], ["healthbench", 1], ["healthbench_professional", 1]] },
    { id: "docs", short: "Documentos", icon: "doc", name: "Documentos y contexto largo",
      desc: "Leer, cruzar y sintetizar documentos muy largos, PDFs y expedientes fragmentados.",
      metrics: [["gdp_pdf_all_pass", 1.5], ["mlcr", 1]] },
    { id: "visual", short: "Visual", icon: "eye", name: "Visual y multimodal",
      desc: "Entender imágenes y crear experiencias 3D interactivas. Todo con datos parciales.",
      metrics: [["mmmu_pro", 1], ["aa3d_elo", 1]] },
    { id: "efficiency", short: "Eficiencia", icon: "gauge", name: "Eficiencia",
      desc: "Barato y rápido: coste y tiempo por tarea, velocidad de salida y precio por token.",
      metrics: [["cost_per_task_usd", 1.5], ["time_per_task_s", 1], ["output_speed_tps", 0.5], ["price_blended_3to1", 0.5]] },
  ],

  scatterPresets: [
    { name: "Inteligencia vs coste", x: "cost_per_task_usd", y: "intelligence_index" },
    { name: "Inteligencia vs tiempo", x: "time_per_task_s", y: "intelligence_index" },
    { name: "Inteligencia vs precio", x: "price_blended_3to1", y: "intelligence_index" },
    { name: "Software vs coste", x: "cost_per_task_usd", y: "grp__software" },
    { name: "Ciencia vs coste", x: "cost_per_task_usd", y: "grp__science" },
    { name: "Precisión vs alucinación", x: "omniscience_hallucination_rate", y: "omniscience_accuracy" },
    { name: "Velocidad vs inteligencia", x: "output_speed_tps", y: "intelligence_index" },
    { name: "Tokens vs inteligencia", x: "output_tokens_per_task", y: "intelligence_index" },
  ],

  weightPresets: [
    { name: "Código barato", criteria: [["grp__software", 50], ["cost_per_task_usd", 50]] },
    { name: "Investigador", criteria: [["grp__science", 60], ["grp__qa", 30], ["cost_per_task_usd", 10]] },
    { name: "Dudas rápidas y fiables", criteria: [["grp__qa", 50], ["ttfat_s", 30], ["price_blended_3to1", 20]] },
    { name: "Consultor", criteria: [["grp__consulting", 60], ["grp__docs", 20], ["cost_per_task_usd", 20]] },
    { name: "Caza de bugs", criteria: [["grp__bugs", 60], ["grp__software", 20], ["cost_per_task_usd", 20]] },
    { name: "Equilibrado", criteria: [["intelligence_index", 40], ["cost_per_task_usd", 30], ["time_per_task_s", 30]] },
  ],

  quickQuestions: [
    { q: "¿El más inteligente?", m: "intelligence_index" },
    { q: "¿El más barato por tarea?", m: "cost_per_task_usd" },
    { q: "¿El que acaba antes?", m: "time_per_task_s" },
    { q: "¿El que menos alucina?", m: "omniscience_hallucination_rate" },
    { q: "¿El mejor programando?", m: "grp__software" },
    { q: "¿El mejor investigando?", m: "grp__science" },
    { q: "¿El que genera más rápido?", m: "output_speed_tps" },
    { q: "¿El de menor latencia?", m: "ttft_s" },
    { q: "¿El token más barato?", m: "price_blended_3to1" },
  ],

  // Escala de precios: los costes (USD de API en Artificial Analysis) se pueden ver
  // en € de API o en € de suscripción. Factor de suscripción para un modelo:
  //   € = USD_API × precio_eur / (api_usd_mes × multiplicador_del_modelo × uso_del_límite)
  // api_usd_mes = USD de API que rinde el plan al mes si se agota el límite semanal
  // (low / mid / high). Son ESTIMACIONES de terceros: ningún proveedor lo publica.
  // Investigado el 2026-11-11 (Google AI Pro, el 2026-11-13). El 2026-12-22 se revisaron en las webs oficiales
  // los precios, los modelos de cada plan y el multiplicador de Astra. Meta, Kimi y Mistral no tienen planes
  // aquí porque nadie ha medido cuánto rinden: sus modelos van siempre a precio de API. Detalle y fuentes en data/subscriptions_research.md.
  pricing: {
    fxUsdPerEur: 1.0707, fxDate: "2026-12-21 (BCE)",
    defaults: { Anthropic: "claude-max", Google: "google-ai-ultra-5x", OpenAI: "chatgpt-pro-100" },
    // Niveles de precio para la gráfica de suscripciones de la portada (el primero es el inicial)
    homeTiers: [
      { id: "20", name: "≈ 20 €/mes", plans: ["claude-pro", "google-ai-pro", "chatgpt-plus"],
        note: "Google AI Pro (21,99 €) incluye Gemini 4 Neon y Gemini Helium, pero no Gemini 4 Carbon." },
      { id: "100", name: "≈ 100 €/mes", plans: ["claude-max", "google-ai-ultra-5x", "chatgpt-pro-100"] },
    ],
    // Por proveedor: título del selector de plan y familia de referencia para la portada
    providers: {
      Anthropic: { label: "Plan de Claude", ref: "Opus", refName: "Opus" },
      Google: { label: "Plan de Google (Gemini)", ref: "Gemini Carbon", refName: "Gemini" },
      OpenAI: { label: "Plan de ChatGPT", ref: "GPT Sol", refName: "GPT-6.2 Sol" },
    },
    // Valor por unidad de límite respecto al modelo de referencia de cada proveedor
    // Fable gasta el límite ~2,5× más rápido que Opus. GPT-6.3 Astra: OpenAI publica 18-150 mensajes cada 5 h
    // frente a 17-180 de GPT-6.2 Sol (0,85×) y su token cuesta 4× más → 3,4× (rango 3,3-4,2). Con 6.2 Astra eran 6-50.
    modelMult: { Fable: 0.4, "GPT Astra": 3.4 },
    multNote: "Fable gasta el límite unas 2,5 veces más rápido que Opus. GPT-6.3 Astra rinde unas 3,4 veces más API por unidad de límite que GPT Sol: se calcula con los mensajes por plan que publica OpenAI y el precio por token, y nadie lo ha medido aún.",
    plans: [
      { id: "claude-pro", provider: "Anthropic", name: "Claude Pro", short: "Pro", priceEur: 21.78,
        api: { low: 600, mid: 850, high: 1200 }, payg: ["Fable"], confidence: "media",
        note: "Fable no está incluido: se paga aparte a precio de API." },
      { id: "claude-max", provider: "Anthropic", name: "Claude Max", short: "Max", priceEur: 108.9,
        api: { low: 3000, mid: 4350, high: 5825 }, confidence: "media",
        note: "Antes «Max 5x». 5× el límite de Pro + 100 $/mes de créditos de API. Fable, máximo el 50 % del límite semanal." },
      { id: "claude-ultra", provider: "Anthropic", name: "Claude Ultra", short: "Ultra", priceEur: 217.8,
        api: { low: 5800, mid: 8700, high: 11926 }, confidence: "media",
        note: "Antes «Max 20x». 10× el límite semanal de Pro, sin límite de 5 h + 200 $/mes de créditos de API." },
      { id: "google-ai-pro", provider: "Google", name: "Google AI Pro", short: "AI Pro", priceEur: 21.99,
        api: { low: 60, mid: 150, high: 400 }, payg: ["Gemini Carbon"], confidence: "baja",
        note: "Incluye Gemini 4 Neon (también en Antigravity) y Gemini Helium. Gemini 4 Carbon solo entra en el Modo IA del Buscador: para lo demás se paga aparte a precio de API. Sin mediciones públicas del límite: estimación a partir de un caso de marzo de 2026 (unos 90 $ al mes) y de las subidas de límites posteriores." },
      { id: "google-ai-ultra-5x", provider: "Google", name: "Google AI Ultra", short: "AI Ultra", priceEur: 99.99,
        api: { low: 300, mid: 750, high: 2000 }, confidence: "baja",
        note: "Plan de 99,99 € (5× AI Pro). Incluye Carbon, Neon y Helium. Sin mediciones públicas: supone la misma proporción que AI Pro." },
      { id: "google-ai-ultra-20x", provider: "Google", name: "Google AI Ultra 20x", short: "AI Ultra 20x", priceEur: 219.99,
        api: { low: 1200, mid: 3000, high: 8000 }, confidence: "baja",
        note: "20× AI Pro por 10× su precio: se supone el doble de rendimiento por €. Incluye Carbon, Neon y Helium. Sin mediciones públicas." },
      // OpenAI: valores de referencia medidos con GPT-6.1 Sol (GPT-6.2 Sol tiene el mismo precio de API). Desde el 29/10/2026 Pro rinde ~2× más por $ que Plus.
      // ChatGPT Go no se incluye: solo da GPT-6 Luna.
      { id: "chatgpt-plus", provider: "OpenAI", name: "ChatGPT Plus", short: "Plus", priceEur: 23,
        api: { low: 150, mid: 211, high: 285 }, confidence: "media",
        note: "Incluye los cuatro modelos (GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra y GPT-6 Luna), con límite cada 5 horas y semanal. Según SemiAnalysis, el tope equivale a unos 211 $ al mes de API con GPT-6.1 Sol." },
      { id: "chatgpt-pro-100", provider: "OpenAI", name: "ChatGPT Pro 100", short: "Pro 100", priceEur: 103,
        api: { low: 1990, mid: 2210, high: 3380 }, confidence: "media-baja",
        note: "10 veces el uso de Plus desde el 29/10/2026, sin límite de 5 horas y con 100 $ al mes de créditos de API. Supone que la duplicación de límites de octubre es permanente." },
      { id: "chatgpt-pro-200", provider: "OpenAI", name: "ChatGPT Pro 200", short: "Pro 200", priceEur: 229,
        api: { low: 3980, mid: 4420, high: 6760 }, confidence: "media-baja",
        note: "20 veces el uso de Plus, sin límite de 5 horas y con 200 $ al mes de créditos de API. Misma relación precio/uso que Pro 100, pero más caro en España." },
      { id: "chatgpt-pro-500", provider: "OpenAI", name: "ChatGPT Pro 500", short: "Pro 500", priceEur: 510,
        api: { low: 9950, mid: 11050, high: 16900 }, confidence: "baja",
        note: "50 veces el uso de Plus (múltiplo no confirmado oficialmente), con 500 $ de créditos de API y modo Ultrafast, que gasta el límite 8 veces más rápido." },
    ],
    sources: [
      ["Precios de Claude", "https://claude.com/pricing"],
      ["wokey.ai: límites de Claude (nov 2026)", "https://wokey.ai/claude-usage-limits"],
      ["SemiAnalysis vía bestcadpapers (oct 2026)", "https://bestcadpapers.com/software-qa-development/what-semianalysis-found-about-the-5x-and-ai-subscription-prices/"],
      ["Cambios en Max y Ultra (nov 2026)", "https://www.buildmvpfast.com/blog/claude-max-plan-changes-ultra-5-hour-limit-2026"],
      ["finopsllm: Max 20x vs 5x (oct 2026)", "https://finopsllm.com/research/claude-max-20x-vs-5x-weekly-limit"],
      ["Suscripciones de Google AI", "https://gemini.google/es/subscriptions/"],
      ["Gemini 4 Carbon en AI Ultra (nov 2026)", "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available/"],
      ["Gemini 4 Hydrogen (nov 2026)", "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/"],
      ["Precios y límites de ChatGPT y Codex", "https://learn.chatgpt.com/docs/pricing"],
      ["Créditos de API en ChatGPT Pro", "https://developers.openai.com/api/docs/guides/chatgpt-api-credits"],
      ["InventiveHQ: uso de Codex medido (oct 2026)", "https://inventivehq.com/blog/codex-subscription-usage-measured"],
      ["Límites de Pro duplicados (oct 2026)", "https://www.bleepingcomputer.com/news/artificial-intelligence/openai-doubles-chatgpt-pro-usage-limits-after-backlash-over-planned-50-percent-cut/"],
      ["Precio de ChatGPT en España", "https://geotoolbox.ai/es/blog/precio-chatgpt"],
    ],
  },
};
