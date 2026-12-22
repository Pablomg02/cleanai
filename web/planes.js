// Datos del test «¿Cuál me conviene?»: planes, funciones, privacidad, descuentos y trucos, para España.
// Se edita a mano. Cada dato sale de la fuente enlazada en «sources» (o en «url», en los descuentos),
// leída en la fecha de «checked». Lo que no se pudo confirmar va como null («sin confirmar»), no como «no».
//
// Precio y uso de los planes que ya están en config.js > pricing.plans se toman de allí con ref.
//   eur        € al mes con IVA. minSeats: usuarios mínimos (se cobra por todos)
//   models     familias de config.js que se pueden usar; efforts limita los niveles
//   cap        cuánto da de sí al mes: usd (USD de API) o chats y tasks. note dice de dónde sale;
//              guess: es una suposición, así que su margen cuenta mucho menos al recomendar
//   feats      1 sí · 0.5 con límites · 0 no · null sin confirmar; [valor, "matiz"]
//   privacy    level: 0 entrena sin poder evitarlo · 1 se puede desactivar, pero hay revisión o retención larga
//              · 2 desactivado, no entrena y borra en unos 30 días · 3 no entrena por contrato, con DPA
//   minPrivacy plan de empresa: solo se propone a partir de ese nivel de privacidad (o con un descuento opensPlan)
//              eu: los datos se alojan en la UE. optOut: hay que desactivar el entrenamiento a mano
window.AA_PLANS = (() => {
  "use strict";
  const PR = (window.AA_CONFIG && window.AA_CONFIG.pricing) || { plans: [], fxUsdPerEur: 1.07 };
  const ref = (id) => { const p = PR.plans.find((x) => x.id === id); return p ? { eur: p.priceEur, cap: { usd: p.api.low, note: `Unos ${Math.round(p.api.low)} $ de uso de API al mes: la estimación prudente, de confianza ${p.confidence}.` } } : {}; };
  // USD sin impuestos → € con IVA, para lo que solo publica precio en dólares
  const usd = (v) => Math.round((v / PR.fxUsdPerEur) * 1.21 * 100) / 100;
  // «web_search office_files:0.5|solo diapositivas image_gen:0» → { clave: valor o {v, n} }
  const F = (...rows) => Object.fromEntries(rows.map((r) => {
    const [, k, v, n] = /^(\w+)(?::([\d.?]+))?(?:\|(.*))?$/.exec(r), x = v === undefined ? 1 : v === "?" ? null : +v;
    return [k, n ? { v: x, n } : x];
  }));

  /* ---------------- Privacidad por empresa ---------------- */
  const P_OPENAI = { level: 2, optOut: true, train: "Sí por defecto; se quita en Ajustes > Controles de datos", keep: "Hasta que lo borres; luego, 30 días. Chat temporal: 30 días", where: "Responsable en Irlanda; servidores en EE. UU. y otros países" };
  const P_CLAUDE = { level: 2, optOut: true, train: "Sí por defecto; se quita en Ajustes > Privacidad", keep: "Hasta que lo borres; luego, 30 días. Si dejas que entrene, hasta 5 años", where: "Responsable en Irlanda; servidores en EE. UU. y otros países" };
  const P_GOOGLE = { level: 1, optOut: true, train: "Sí por defecto; se quita en Historial de Gemini. Antigravity tiene su propio ajuste", keep: "18 meses por defecto; unos 2 con el historial apagado. Lo que lee un revisor humano, hasta 3 años", where: "Google Irlanda; servidores en todo el mundo" };

  /* ---------------- Funciones por empresa ---------------- */
  const GPT_BASE = ["web_search", "memory", "projects", "study_mode|Modo estudio y tarjetas", "mobile_app", "desktop_app", "video_gen:0|Sora cerró en abril de 2026", "family_sharing:?"];
  const GPT_PLUS = [...GPT_BASE, "image_gen", "voice|Con vídeo en directo", "deep_research", "file_analysis", "office_files", "connectors|Gmail, Drive, Slack…", "office_integration|Extensiones para Word, Excel y PowerPoint", "coding_agent|Codex", "coding_cloud|Codex Cloud", "scheduled_tasks", "browser_agent:0.5|Parte de las funciones no está en Europa"];
  const CL_BASE = ["web_search", "image_gen:0|Solo diagramas y gráficos", "video_gen:0", "voice|En español, en beta", "file_analysis", "office_files|Word, Excel, PowerPoint y PDF", "memory", "study_mode:?", "desktop_app", "mobile_app", "cloud_storage:?", "family_sharing:?"];
  const CL_PRO = [...CL_BASE, "deep_research", "connectors|Gmail, Drive, Slack…", "office_integration|Microsoft 365; Google Workspace en beta", "projects", "coding_agent|Claude Code", "coding_cloud", "browser_agent|Chrome y uso del ordenador", "scheduled_tasks"];
  const GO_BASE = ["web_search|Con la Búsqueda de Google", "image_gen|Nano Banana", "voice|Gemini Live", "connectors|Gmail, Drive, Calendar…", "memory", "projects", "study_mode|Cuestionarios, tarjetas y Gemini Notebook", "desktop_app", "mobile_app", "office_files:0.5|Diapositivas; Word y Excel, vía Workspace", "browser_agent:0.5|Solo desde Antigravity; el agente de Gemini no está en Europa"];
  const GO_PRO = [...GO_BASE, "deep_research", "file_analysis|Hasta 1 millón de tokens", "office_integration|Gmail, Docs y otros", "coding_agent|Antigravity", "coding_cloud|Jules", "scheduled_tasks|Hasta 10 activas", "family_sharing|Hasta 5 personas más"];

  const P_MISTRAL = { level: 2, eu: true, optOut: true, train: "Sí por defecto; se quita en el panel de administración > Vibe > Privacy", keep: "Hasta que lo borres", where: "Alojado en la UE; alguna función sale de la UE de forma temporal" };
  const P_KIMI = { level: 1, optOut: true, train: "Sí por defecto; para evitarlo hay que pedirlo por correo", keep: "Sin plazo publicado", where: "Responsable en Singapur; servidores fuera de España, sin precisar" };
  const P_COPILOT = { level: 1, optOut: true, train: "Sí por defecto; se quita en los ajustes de Copilot", keep: "Sin confirmar para planes individuales", where: "GitHub (Microsoft), EE. UU." };
  const P_OPENCODE = { level: 2, train: "No, salvo los modelos gratis marcados «Contributor»", keep: "0 días en la mayoría de modelos; 30 en GPT, Claude Haiku y Muse", where: "Empresa de EE. UU.; por defecto, modelos alojados en Europa y EE. UU." };

  const MI_PRO = ["web_search", "deep_research", "image_gen", "voice", "file_analysis", "office_files|Hojas de cálculo y presentaciones", "connectors|Más de 100, en beta", "memory|En beta", "projects", "coding_agent|Vibe, en terminal, editor y web", "coding_cloud", "scheduled_tasks", "desktop_app", "mobile_app", "video_gen:?", "study_mode:?", "office_integration:?", "browser_agent:?", "family_sharing:?", "api_credits:?"];
  const KI_PAID = ["web_search", "deep_research", "file_analysis", "office_files|Word, Excel y presentaciones", "connectors|Con complementos", "memory", "projects", "coding_agent|Kimi Code", "scheduled_tasks", "desktop_app", "mobile_app", "image_gen:?", "video_gen:?", "voice:?", "study_mode:?", "office_integration:?", "coding_cloud:?", "family_sharing:?", "api_credits:?"];
  const CO_BASE = ["coding_agent|En el editor, terminal y app", "desktop_app", "mobile_app", "projects", "connectors:0.5|Solo vía MCP", "image_gen:0", "video_gen:0", "voice:?", "web_search:?", "deep_research:0", "study_mode:0", "office_files:0", "office_integration:0", "browser_agent:?", "scheduled_tasks:?", "cloud_storage:0", "family_sharing:0", "file_analysis:?", "memory:?", "api_credits:?"];
  const OC = ["coding_agent|OpenCode y otras herramientas de terminal", "coding_cloud:0", "image_gen:0", "video_gen:0", "voice:0", "deep_research:0", "study_mode:0", "office_files:0", "office_integration:0", "connectors:0.5|Solo vía MCP", "browser_agent:?", "scheduled_tasks:0", "cloud_storage:0", "family_sharing:0", "mobile_app:0", "api_credits:0.5", "web_search:?", "file_analysis:?", "memory:?", "projects:?", "desktop_app:?"];

  const S = {
    miPlans: ["Planes", "https://mistral.ai/pricing"], miPriv: ["Datos", "https://help.mistral.ai/en/articles/347617"], kiPlans: ["Planes", "https://www.kimi.com/membership/pricing"], kiTerms: ["Condiciones", "https://www.kimi.com/user/agreement/modelUse"],
    coPlans: ["Planes", "https://docs.github.com/en/copilot/get-started/plans"], coData: ["Datos", "https://github.com/settings/copilot/features"], oc: ["OpenCode Go", "https://opencode.ai/docs/go/"],
    gptPlans: ["Planes", "https://chatgpt.com/es-ES/pricing"], gptUse: ["Límites", "https://learn.chatgpt.com/docs/pricing"], gptData: ["Datos", "https://help.openai.com/en/articles/7730893-data-controls-faq"],
    clPlans: ["Planes", "https://claude.com/pricing"], clPriv: ["Datos", "https://www.anthropic.com/legal/privacy"], clTerms: ["Condiciones", "https://www.anthropic.com/legal/consumer-terms"],
    goPlans: ["Planes", "https://gemini.google/es/subscriptions/"], goOne: ["Google One", "https://one.google.com/about/plans"], goPriv: ["Privacidad", "https://support.google.com/gemini/answer/13594961?hl=es"],
  };

  const plans = [
    /* ---- OpenAI ---- */
    { id: "chatgpt-free", co: "OpenAI", name: "ChatGPT gratis", short: "ChatGPT", eur: 0, url: "https://chatgpt.com/es-ES/pricing",
      models: { "GPT Luna": {}, "GPT Terra": { efforts: ["low"] } }, modelsText: "GPT-6 Luna; la tabla oficial incluye también GPT-6.1 Terra. Sin Astra ni Sol",
      limits: "Chat de texto sin tope fijo. Archivos, imágenes y voz, con límites. Lleva anuncios.",
      cap: { chats: 900, tasks: 6, guess: true, note: "OpenAI dice que el chat de texto es ilimitado; Codex, solo de prueba. Las tareas de agente son una suposición." },
      feats: F(...GPT_BASE, "image_gen:0.5", "voice:0.5", "deep_research:0.5", "file_analysis:0.5", "office_files:?", "connectors:0.5", "office_integration:0.5", "coding_agent:0.5|Codex solo en escritorio, con Luna", "coding_cloud:0", "browser_agent:0.5", "scheduled_tasks:0", "cloud_storage:0.5|512 MB", "api_credits:0"),
      privacy: P_OPENAI, sources: [S.gptPlans, S.gptData] },
    { id: "chatgpt-go", co: "OpenAI", name: "ChatGPT Go", short: "ChatGPT", eur: 8, url: "https://chatgpt.com/es-ES/pricing",
      models: { "GPT Luna": {}, "GPT Terra": { efforts: ["low", "medium"] } }, modelsText: "GPT-6 Luna y GPT-6.1 Terra. Sin Astra ni Sol",
      limits: "Chat de texto sin tope fijo y más imágenes y archivos que gratis. Puede llevar anuncios.",
      cap: { chats: 1800, tasks: 20, guess: true, note: "Chat de texto ilimitado, según OpenAI. Las tareas de agente son una suposición." },
      feats: F(...GPT_BASE, "image_gen", "voice:0.5", "deep_research:0.5", "file_analysis", "office_files:?", "connectors:0.5", "office_integration:0.5", "coding_agent:0.5|Codex solo en escritorio, con Luna", "coding_cloud:0", "browser_agent:0.5", "scheduled_tasks", "cloud_storage:0.5|4 GB", "api_credits:0"),
      privacy: P_OPENAI, sources: [S.gptPlans, S.gptData] },
    { id: "chatgpt-plus", co: "OpenAI", name: "ChatGPT Plus", short: "ChatGPT", ...ref("chatgpt-plus"), url: "https://chatgpt.com/es-ES/pricing",
      models: { "GPT Astra": {}, "GPT Sol": {}, "GPT Terra": {}, "GPT Luna": {} }, modelsText: "GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra y GPT-6 Luna",
      limits: "Límite cada 5 horas y semanal, compartido con Codex. El chat rápido no descuenta.",
      feats: F(...GPT_PLUS, "cloud_storage:0.5|20 GB", "api_credits:0"), privacy: P_OPENAI, sources: [S.gptPlans, S.gptUse, S.gptData] },
    ...[["chatgpt-pro-100", "ChatGPT Pro 100", "100 GB", "El menor límite semanal de los tres Pro"], ["chatgpt-pro-200", "ChatGPT Pro 200", "100 GB", "Límite semanal intermedio"]].map(([id, name, gb, lim]) => (
      { id, co: "OpenAI", name, short: "ChatGPT", ...ref(id), url: "https://chatgpt.com/es-ES/pricing",
        models: { "GPT Astra": {}, "GPT Sol": {}, "GPT Terra": {}, "GPT Luna": {} }, modelsText: "Todo lo de Plus y el modo Pro de Astra",
        limits: `Sin límite de 5 horas. ${lim}, compartido con Codex.`,
        feats: F(...GPT_PLUS, `cloud_storage:0.5|${gb}`, "api_credits|Tantos créditos como la cuota"), privacy: P_OPENAI, sources: [S.gptPlans, S.gptUse, S.gptData] })),
    { id: "chatgpt-business", co: "OpenAI", name: "ChatGPT Business", short: "ChatGPT", eur: usd(25), minPrivacy: 2, url: "https://openai.com/es-ES/business/chatgpt-pricing/",
      models: { "GPT Astra": {}, "GPT Sol": {}, "GPT Terra": {}, "GPT Luna": {} }, modelsText: "Los mismos que Plus",
      limits: "Cupo parecido al de Plus por persona. La ayuda dice que se puede contratar para una sola.",
      cap: { usd: (ref("chatgpt-plus").cap || {}).usd || 150, note: "OpenAI da las mismas cifras de mensajes que en Plus." },
      feats: F(...GPT_PLUS, "cloud_storage:0.5|20 GB", "api_credits:0.5"),
      privacy: { level: 3, train: "No, por contrato", keep: "Lo decide el administrador; lo borrado, 30 días", where: "EE. UU. y otros países, con contrato de tratamiento de datos" }, sources: [["Planes", "https://openai.com/es-ES/business/chatgpt-pricing/"], ["Mínimo de usuarios", "https://help.openai.com/en/articles/8792828-what-is-chatgpt-business"]] },

    /* ---- Anthropic ---- */
    { id: "claude-free", co: "Anthropic", name: "Claude gratis", short: "Claude", eur: 0, url: "https://claude.com/pricing",
      models: { Sonnet: { efforts: ["medium", "low"] }, Haiku: {} }, modelsText: "Claude Sonnet 5.6 y Haiku 5.5. Sin Opus",
      limits: "Límite cada 5 horas y semanal, al menos 5 veces menor que en Pro.",
      cap: { usd: 45, guess: true, note: "Pro da al menos 5 veces más por sesión que el gratis; se supone algo menos por el límite semanal." },
      feats: F(...CL_BASE, "deep_research:0", "connectors:0.5|Solo una herramienta", "office_integration:0", "projects:0.5|Hasta 5", "coding_agent:0", "coding_cloud:0", "browser_agent:0", "scheduled_tasks:0", "api_credits:0"),
      privacy: P_CLAUDE, sources: [S.clPlans, S.clPriv] },
    { id: "claude-pro", co: "Anthropic", name: "Claude Pro", short: "Claude", ...ref("claude-pro"), url: "https://claude.com/pricing",
      models: { Opus: {}, Sonnet: {}, Haiku: {} }, modelsText: "Claude Opus 5.6, Sonnet 5.6 y Haiku 5.5. Fable 5.2 se paga aparte",
      limits: "Límite cada 5 horas y semanal, compartido entre el chat y Claude Code.",
      feats: F(...CL_PRO, "api_credits:0"), privacy: P_CLAUDE, sources: [S.clPlans, S.clPriv, S.clTerms] },
    { id: "claude-max", co: "Anthropic", name: "Claude Max", short: "Claude", ...ref("claude-max"), url: "https://claude.com/pricing",
      models: { Fable: {}, Opus: {}, Sonnet: {}, Haiku: {} }, modelsText: "Claude Fable 5.2 (hasta la mitad del límite), Opus 5.6, Sonnet 5.6 y Haiku 5.5",
      limits: "5 veces el uso de Pro, cada 5 horas y cada semana.",
      feats: F(...CL_PRO, "api_credits|100 $ al mes"), privacy: P_CLAUDE, sources: [S.clPlans, S.clPriv, S.clTerms] },
    { id: "claude-ultra", co: "Anthropic", name: "Claude Ultra", short: "Claude", ...ref("claude-ultra"), url: "https://claude.com/pricing",
      models: { Fable: {}, Opus: {}, Sonnet: {}, Haiku: {} }, modelsText: "Claude Fable 5.2 (hasta la mitad del límite), Opus 5.6, Sonnet 5.6 y Haiku 5.5",
      limits: "10 veces el uso semanal de Pro, sin límite de 5 horas en cuentas verificadas.",
      feats: F(...CL_PRO, "api_credits|200 $ al mes"), privacy: P_CLAUDE, sources: [S.clPlans, S.clPriv, S.clTerms] },
    { id: "claude-team", co: "Anthropic", name: "Claude Team", short: "Claude", eur: usd(25), minSeats: 2, minPrivacy: 3, url: "https://support.claude.com/en/articles/9266767-what-is-the-team-plan",
      models: { Opus: {}, Sonnet: {}, Haiku: {} }, modelsText: "Claude Opus 5.6, Sonnet 5.6 y Haiku 5.5",
      limits: "1,25 veces el uso de Pro por persona y sesión. Mínimo dos personas.",
      cap: { usd: ((ref("claude-pro").cap || {}).usd || 600) * 1.25, note: "1,25 veces Claude Pro, según Anthropic." },
      feats: F(...CL_PRO, "video_gen:0.5|Animaciones hechas con código", "api_credits:0.5"),
      privacy: { level: 3, train: "No, por contrato", keep: "Hasta que lo borres; luego, 30 días", where: "EE. UU., con contrato de tratamiento de datos" }, sources: [["Plan Team", "https://support.claude.com/en/articles/9266767-what-is-the-team-plan"], ["Contrato de datos", "https://www.anthropic.com/legal/data-processing-addendum"]] },

    /* ---- Google ---- */
    { id: "google-ai-free", co: "Google", name: "Gemini gratis", short: "Gemini", eur: 0, url: "https://gemini.google/es/subscriptions/",
      models: { "Gemini Helium": { efforts: ["low", "minimal"] } }, modelsText: "Selección automática, casi siempre Flash-Lite. Sin Neon ni Carbon",
      limits: "Límite por cómputo cada 5 horas y semanal. Contexto corto.",
      cap: { usd: ((ref("google-ai-pro").cap || {}).usd || 60) / 4, note: "Una cuarta parte de AI Pro, según los múltiplos que publica Google." },
      feats: F(...GO_BASE, "deep_research:0.5", "video_gen:0.5", "file_analysis:0.5", "office_integration:?", "coding_agent:0.5|Antigravity, cuota básica", "coding_cloud:0.5|Jules, 15 tareas al día", "scheduled_tasks:0.5", "cloud_storage:0.5|15 GB", "family_sharing:?", "api_credits:?"),
      privacy: P_GOOGLE, sources: [S.goPlans, S.goPriv] },
    { id: "google-ai-plus", co: "Google", name: "Google AI Plus", short: "Gemini", eur: 4.99, url: "https://gemini.google/es/subscriptions/",
      models: { "Gemini Helium": {}, "Gemini Hydrogen": {} }, modelsText: "Gemini Helium y Gemini 4 Hydrogen. Sin Neon ni Carbon",
      limits: "El doble que gratis, cada 5 horas y semanal. Al llegar al tope sigue con un modelo ligero.",
      cap: { usd: ((ref("google-ai-pro").cap || {}).usd || 60) / 2, note: "La mitad de AI Pro, según los múltiplos que publica Google." },
      feats: F(...GO_BASE, "deep_research", "video_gen|200 puntos de Flow", "file_analysis", "office_integration:0.5|Gmail y Vids", "coding_agent:0.5|Antigravity, cuota básica", "coding_cloud:0.5|Jules, 15 tareas al día", "scheduled_tasks|Hasta 10 activas", "cloud_storage|400 GB", "family_sharing:0.5|Solo el almacenamiento", "api_credits:?"),
      privacy: P_GOOGLE, sources: [S.goPlans, S.goOne, S.goPriv] },
    { id: "google-ai-pro", co: "Google", name: "Google AI Pro", short: "Gemini", ...ref("google-ai-pro"), url: "https://gemini.google/es/subscriptions/",
      models: { "Gemini Neon": {}, "Gemini Helium": {} }, modelsText: "Gemini 4 Neon y Helium. En Antigravity, también Carbon, Claude Opus 5.5 y Sonnet 5.5",
      limits: "4 veces el uso gratis, cada 5 horas y semanal.",
      feats: F(...GO_PRO, "video_gen|1.000 puntos de Flow", "cloud_storage|5 TB", "api_credits:0.5|10 $ de Google Cloud"), privacy: P_GOOGLE, sources: [S.goPlans, S.goOne, S.goPriv] },
    ...[["google-ai-ultra-5x", "Google AI Ultra", "5 veces el uso de AI Pro.", "10.000 puntos de Flow", "20 TB", "40 $ de Google Cloud"], ["google-ai-ultra-20x", "Google AI Ultra 20x", "20 veces el uso de AI Pro.", "25.000 puntos de Flow", "30 TB", "100 $ de Google Cloud"]].map(([id, name, limits, flow, tb, api]) => (
      { id, co: "Google", name, short: "Gemini", ...ref(id), url: "https://gemini.google/es/subscriptions/",
        models: { "Gemini Carbon": {}, "Gemini Neon": {}, "Gemini Helium": {} }, modelsText: "Gemini 4 Carbon, Neon y Helium. En Antigravity, también Claude Opus 5.5 y Sonnet 5.5",
        limits, feats: F(...GO_PRO, `video_gen|${flow}`, `cloud_storage|${tb}`, `api_credits:0.5|${api}`), privacy: P_GOOGLE, sources: [S.goPlans, S.goOne, S.goPriv] })),
    { id: "google-workspace", co: "Google", name: "Google Workspace Standard", short: "Workspace", eur: Math.round(16.2 * 121) / 100, minPrivacy: 2, url: "https://workspace.google.com/pricing",
      models: { "Gemini Helium": {} }, modelsText: "La app Gemini con protección de empresa. Google no dice qué modelos incluye",
      limits: "Se puede contratar para una sola persona. Sin cifras de uso publicadas.",
      cap: { usd: ((ref("google-ai-pro").cap || {}).usd || 60) / 2, guess: true, note: "Sin cifras oficiales: se supone lo mismo que AI Plus." },
      feats: F("web_search:?", "image_gen:?", "video_gen:0.5|Google Vids", "voice:?", "deep_research:?", "file_analysis:?", "office_files:0.5", "office_integration|Gmail, Docs, Meet y más", "connectors|Gmail, Drive, Calendar", "memory:0", "projects:?", "study_mode|Gemini Notebook", "coding_agent:0|Antigravity se paga aparte", "coding_cloud:?", "browser_agent:?", "scheduled_tasks", "desktop_app:?", "mobile_app", "cloud_storage|2 TB", "family_sharing:0", "api_credits:0"),
      privacy: { level: 3, eu: true, train: "No, por contrato", keep: "Lo decides tú: 3, 18 o 36 meses; apagado, 72 horas", where: "Se puede elegir la UE como región de datos" }, sources: [["Precios", "https://workspace.google.com/pricing"], ["Región de datos", "https://support.google.com/a/answer/7630496?hl=es"]] },
    /* ---- Mistral ---- */
    { id: "mistral-free", co: "Mistral", name: "Mistral gratis", short: "Mistral", eur: 0, url: "https://mistral.ai/pricing",
      models: { "Mistral Large": {} }, modelsText: "Mistral Large 4", limits: "Mensajes, búsquedas y sesiones de código limitados, sin cifras.",
      cap: { chats: 200, tasks: 3, guess: true, note: "Mistral no da cifras del plan gratis: es una suposición prudente." },
      feats: F(...MI_PRO, "web_search:0.5", "deep_research:0.5", "image_gen:0.5|Básica", "file_analysis:0.5", "office_files:0", "projects:0.5", "coding_agent:0.5", "coding_cloud:0", "scheduled_tasks:0.5|Hasta 5", "cloud_storage:0.5"),
      privacy: P_MISTRAL, sources: [S.miPlans, S.miPriv] },
    { id: "mistral-pro", co: "Mistral", name: "Mistral Pro", short: "Mistral", eur: Math.round(14.99 * 121) / 100, url: "https://mistral.ai/pricing",
      models: { "Mistral Large": {} }, modelsText: "Mistral Large 4", limits: "Hasta 6 veces los mensajes del plan gratis, con uso razonable y límite semanal en código.",
      cap: { chats: 4500, tasks: 50, guess: true, note: "150 respuestas rápidas al día, según Mistral. Las tareas de agente son una suposición prudente." },
      feats: F(...MI_PRO, "cloud_storage:0.5|15 GB"), privacy: P_MISTRAL, sources: [S.miPlans, S.miPriv] },
    { id: "mistral-team", co: "Mistral", name: "Mistral Team", short: "Mistral", eur: Math.round(24.99 * 121) / 100, minSeats: 2, minPrivacy: 3, url: "https://mistral.ai/pricing",
      models: { "Mistral Large": {} }, modelsText: "Mistral Large 4", limits: "Más límites que Pro y 30 GB por persona. La página parte de dos usuarios.",
      cap: { chats: 6000, tasks: 65, guess: true, note: "200 respuestas rápidas al día, según Mistral. Las tareas de agente son una suposición prudente." },
      feats: F(...MI_PRO, "cloud_storage:0.5|30 GB"), privacy: { ...P_MISTRAL, level: 3, keep: "Hasta que lo borres, con contrato de tratamiento de datos" }, sources: [S.miPlans, S.miPriv] },

    /* ---- Kimi ---- */
    { id: "kimi-free", co: "Kimi", name: "Kimi gratis", short: "Kimi", eur: 0, url: "https://www.kimi.com/membership/pricing",
      models: { "Kimi Flash": {} }, modelsText: "Kimi K3.2 Flash", limits: "Cuota de créditos sin cifra publicada.",
      cap: { chats: 200, tasks: 0, guess: true, note: "Kimi no da cifras: es una suposición prudente." },
      feats: F(...KI_PAID, "deep_research:?", "file_analysis:?", "office_files:?", "projects:0.5|Hasta 2", "coding_agent:0", "scheduled_tasks:0.5|Hasta 2", "cloud_storage:0.5|500 MB", "browser_agent:?"),
      privacy: P_KIMI, sources: [S.kiPlans, S.kiTerms] },
    ...[["kimi-plus", "Kimi Plus", 19, 1, "20 GB", "browser_agent:?"], ["kimi-pro", "Kimi Pro", 39, 2, "20 GB", "browser_agent|Kimi Claw"], ["kimi-max", "Kimi Max", 99, 5, "50 GB", "browser_agent|Kimi Claw"]].map(([id, name, d, x, gb, br]) => (
      { id, co: "Kimi", name, short: "Kimi", eur: usd(d), url: "https://www.kimi.com/membership/pricing",
        models: { "Kimi Pro": {}, "Kimi Flash": {} }, modelsText: "Kimi K3.1 Pro, K3 y K3.2 Flash",
        limits: `Bolsa mensual de créditos para todo${x > 1 ? `, ${x} veces la de Plus` : ""}. Sin límite semanal.`,
        cap: { usd: 30 * x, guess: true, note: "Kimi no traduce sus créditos a uso: se supone algo más de lo que pagas." },
        feats: F(...KI_PAID, `cloud_storage:0.5|${gb}`, br), privacy: P_KIMI, sources: [S.kiPlans, S.kiTerms] })),

    /* ---- Varios modelos en uno: solo para programar y agentes ---- */
    { id: "opencode-go", co: "OpenCode", color: "#6b6a66", name: "OpenCode Go", short: "OpenCode", eur: usd(10), url: "https://opencode.ai/go", cliOnly: true, only: ["code", "agents"],
      models: { "Kimi Pro": {}, "Muse Ember": {}, Haiku: {}, "GPT Luna": {} }, modelsText: "31 modelos, casi todos abiertos: Kimi K3.1 Pro, GLM-5.4, MiniMax M4, Qwen4 Max, Muse Ember 1.1 (según el país)… Sin Opus ni GPT Astra",
      limits: "De 15 a 200 $ de uso al mes según el modelo. En 5 horas, como mucho el 20 %; en una semana, el 50 %.",
      cap: { usd: 60, mult: { "Kimi Pro": 1, "Muse Ember": 1, Haiku: 0.25, "GPT Luna": 0.25 }, note: "Cifras oficiales: 60 $ al mes con Kimi K3.1 Pro o Muse Ember, 15 $ con Haiku o GPT-6 Luna." },
      feats: F(...OC), privacy: P_OPENCODE, sources: [S.oc] },
    { id: "opencode-go-plus", co: "OpenCode", color: "#6b6a66", name: "OpenCode Go Plus", short: "OpenCode", eur: usd(40), url: "https://opencode.ai/go", cliOnly: true, only: ["code", "agents"],
      models: { "Kimi Pro": {}, "Muse Ember": {}, Haiku: {}, "GPT Luna": {} }, modelsText: "Los mismos 31 modelos que Go",
      limits: "De 60 a 400 $ de uso al mes según el modelo.",
      cap: { usd: 120, mult: { "Kimi Pro": 1, "Muse Ember": 2, Haiku: 0.5, "GPT Luna": 0.5 }, note: "Cifras oficiales: 120 $ al mes con Kimi K3.1 Pro y 240 $ con Muse Ember." },
      feats: F(...OC), privacy: P_OPENCODE, sources: [S.oc] },
    { id: "copilot-free", co: "GitHub", color: "#24292f", name: "GitHub Copilot gratis", short: "Copilot", eur: 0, url: "https://github.com/features/copilot/plans", only: ["code", "agents"],
      models: { Haiku: { efforts: ["medium"] }, "GPT Luna": { efforts: ["medium"] } }, modelsText: "Modelo automático: no se elige", limits: "2.000 autocompletados al mes y unos pocos créditos de chat y agente.",
      cap: { tasks: 6, guess: true, note: "GitHub no dice cuántos créditos incluye: se suponen muy pocos." }, feats: F(...CO_BASE, "coding_cloud:0"), privacy: P_COPILOT, sources: [S.coPlans, S.coData] },
    { id: "copilot-student", co: "GitHub", color: "#24292f", name: "GitHub Copilot Student", short: "Copilot", eur: 0, url: "https://github.com/education/students", only: ["code", "agents"], requires: ["uni", "school"],
      models: { Haiku: { efforts: ["high"] }, "GPT Luna": { efforts: ["high"] } }, modelsText: "Modelo automático: no se elige", limits: "Autocompletado ilimitado y créditos limitados de chat y agente.",
      cap: { tasks: 30, guess: true, note: "GitHub no dice cuántos créditos incluye: es una suposición." }, feats: F(...CO_BASE, "coding_cloud"), privacy: { level: 2, train: "No: las cuentas de GitHub Education quedan fuera", keep: P_COPILOT.keep, where: P_COPILOT.where }, sources: [["Estudiantes", "https://github.com/education/students"], S.coPlans] },
    ...[["copilot-pro", "GitHub Copilot Pro", 10, 15, "1.500 créditos al mes (15 $ de uso)", { Sonnet: {}, "GPT Terra": {}, "GPT Luna": {}, "Kimi Pro": {}, "Gemini Helium": {}, "Gemini Hydrogen": {}, Haiku: {} }, "Claude Sonnet 5.6, GPT-6.1 Terra, Kimi K3.1 Pro, Gemini Helium… Sin Opus ni Astra"],
      ["copilot-pro-plus", "GitHub Copilot Pro+", 39, 70, "7.000 créditos al mes (70 $ de uso)", null, "Todos: Claude Opus 5.6 y Fable 5.2, GPT-6.3 Astra, Gemini 4 Neon y Carbon, Kimi…"],
      ["copilot-max", "GitHub Copilot Max", 100, 200, "20.000 créditos al mes (200 $ de uso)", null, "Todos: Claude Opus 5.6 y Fable 5.2, GPT-6.3 Astra, Gemini 4 Neon y Carbon, Kimi…"]].map(([id, name, d, cr, lim, m, txt]) => (
      { id, co: "GitHub", color: "#24292f", name, short: "Copilot", eur: usd(d), url: "https://github.com/features/copilot/plans", only: ["code", "agents"],
        models: m || Object.fromEntries(["Opus", "Fable", "Sonnet", "Haiku", "GPT Astra", "GPT Sol", "GPT Terra", "GPT Luna", "Gemini Carbon", "Gemini Neon", "Gemini Helium", "Gemini Hydrogen", "Kimi Pro"].map((f) => [f, {}])),
        modelsText: txt, limits: `${lim}. Autocompletado sin límite.`, cap: { usd: cr, mult: {}, note: `Cifra oficial: ${cr} $ de uso al mes, aunque una parte puede cambiar.` },
        feats: F(...CO_BASE, "coding_cloud"), privacy: P_COPILOT, sources: [S.coPlans, S.coData] })),

    /* ---- Buscador con IA ---- */
    { id: "perplexity-pro", co: "Perplexity", color: "#1f7a80", name: "Perplexity Pro", short: "Perplexity", eur: 20.99, url: "https://www.perplexity.ai/pro", only: ["study", "daily", "research", "office", "data"],
      models: { Sonnet: { efforts: ["medium", "low"] }, "GPT Sol": { efforts: ["medium", "low"] }, "Gemini Neon": { efforts: ["medium", "low"] }, "Gemini Helium": {} }, modelsText: "A elegir: GPT-6.2 Sol, Claude Sonnet 5.6, Gemini 4 Neon… Sin Opus ni Astra",
      limits: "Búsquedas Pro con límite semanal; informes y archivos, mensual. Sin cifras.", cap: { chats: 900, guess: true, note: "Perplexity no da cifras: es una suposición." },
      feats: F("web_search|Es su especialidad", "deep_research|Con límite mensual", "image_gen", "video_gen:0.5", "file_analysis", "office_files|Con límite mensual", "connectors", "memory", "study_mode:?", "coding_agent:0.5", "browser_agent|Navegador Comet", "voice:?", "office_integration:?", "coding_cloud:?", "scheduled_tasks:?", "cloud_storage:0", "family_sharing:?", "projects:?", "desktop_app:?", "mobile_app", "api_credits:?"),
      privacy: { level: 1, optOut: true, train: "Sí por defecto; se quita en Preferencias", keep: "Sin plazo publicado", where: "Empresa de EE. UU.; ubicación sin confirmar" }, sources: [["Precio en Movistar", "https://www.movistar.es/mas-servicios/perplexity"], ["Ayuda", "https://www.perplexity.ai/help-center"]] },
  ];

  /* ---------------- Funciones: qué se pregunta (ask) y qué sale solo en la tabla ---------------- */
  const featureList = [
    { id: "image_gen", icon: "image", t: "Crear imágenes", s: "Ilustraciones, fotos, retoques", ask: 1 },
    { id: "video_gen", icon: "eye", t: "Crear vídeo", s: "Clips a partir de texto o fotos", ask: 1 },
    { id: "voice", icon: "mic", t: "Hablar con ella", l: "conversar por voz", s: "Conversación por voz", ask: 1 },
    { id: "deep_research", icon: "flask", t: "Investigación a fondo", l: "informes a fondo", s: "Informes largos con fuentes", ask: 1 },
    { id: "study_mode", icon: "book", t: "Herramientas de estudio", l: "tests y tarjetas de estudio", s: "Tests, tarjetas, cuadernos con tus apuntes", ask: 1 },
    { id: "office_files", icon: "doc", t: "Crear Word, Excel y PowerPoint", l: "crear archivos de Office", s: "Archivos listos para entregar", ask: 1 },
    { id: "office_integration", icon: "briefcase", t: "Dentro de Office o Google Docs", l: "ayuda dentro de Office o Google Docs", s: "Ayuda en el documento abierto", ask: 1 },
    { id: "connectors", icon: "layers", t: "Leer mi correo y mi Drive", l: "leer tu correo y tu Drive", s: "Conectar tus cuentas", ask: 1 },
    { id: "browser_agent", icon: "globe", t: "Que maneje el navegador", l: "manejar el navegador por ti", s: "Rellena, busca y hace clic por ti", ask: 1 },
    { id: "scheduled_tasks", icon: "calendar", t: "Tareas programadas", s: "Un resumen cada mañana, por ejemplo", ask: 1 },
    { id: "coding_cloud", icon: "cloud", t: "Programar en la nube", s: "El agente trabaja sin tu ordenador", ask: 1 },
    { id: "cloud_storage", icon: "cloud", t: "Almacenamiento en la nube", s: "Para fotos y archivos", ask: 1 },
    { id: "coding_agent", icon: "code", t: "Agente para programar" }, { id: "web_search", icon: "globe", t: "Buscar en internet" }, { id: "file_analysis", icon: "doc", t: "Analizar PDF y Excel" },
    { id: "memory", icon: "brain", t: "Memoria entre chats" }, { id: "projects", icon: "layers", t: "Proyectos" }, { id: "desktop_app", icon: "grid", t: "App de escritorio" },
    { id: "mobile_app", icon: "phone", t: "App móvil" }, { id: "family_sharing", icon: "users", t: "Compartir en familia" }, { id: "api_credits", icon: "coin", t: "Créditos de API" },
  ];

  /* ---------------- Situaciones que abaratan (pregunta 5) ---------------- */
  const situations = [
    { id: "annual", icon: "calendar", t: "Puedo pagar un año de golpe", s: "Suele salir un 15 % más barato" },
    { id: "family", icon: "users", t: "Lo compartiría en casa", s: "Con pareja, familia o alguien de tu grupo familiar" },
    { id: "oss", icon: "code", t: "Mantengo código abierto", s: "Un proyecto con bastante uso, no un repositorio personal" },
    { id: "pi", icon: "flask", t: "Dirijo un grupo de investigación", s: "Investigador principal en un centro académico" },
    { id: "nonprofit", icon: "users", t: "Es para una ONG", s: "Entidad sin ánimo de lucro verificada" },
    { id: "movistar", icon: "phone", t: "Soy cliente de Movistar", s: "Tiene rebajas en alguna IA" },
    { id: "orange", icon: "phone", t: "Soy cliente de Orange", s: "Factura los planes de Google AI" },
  ];

  /* ---------------- Descuentos ---------------- */
  // needs: qué tiene que haber contestado la persona. eur: precio al mes con el descuento (por el total de
  // asientos). months: cuánto dura (null = mientras sigas). until: último día para pedirlo. open y spain, si se puede hoy y aquí.
  const discounts = [
    { id: "google-student-pro", plans: ["google-ai-pro"], needs: ["student"], eur: 5.49, months: null, spain: true, open: true, t: "Tarifa de estudiante", what: "AI Pro al 75 % menos mientras estudies, hasta 4 años. Google confirma la rebaja, pero la cifra de 5,49 € es de prensa: compruébala al contratar.", url: "https://one.google.com/ai-student" },
    { id: "google-student-plus", plans: ["google-ai-plus"], needs: ["student"], eur: 0, months: 12, until: "2026-12-31", spain: true, open: true, t: "Un año gratis para estudiantes", what: "Hay que pedirlo antes del 31 de diciembre de 2026 con una cuenta de Google personal y verificar la matrícula. Si no cancelas, luego cobra.", url: "https://one.google.com/ai-student" },
    { id: "google-pro-annual", plans: ["google-ai-pro"], needs: ["annual"], eur: 18.33, months: null, spain: true, open: true, t: "Pago anual", what: "219,99 € al año de una vez.", url: "https://one.google.com/about/plans" },
    { id: "google-pro-family", plans: ["google-ai-pro"], needs: ["family"], eur: 11, months: null, spain: true, open: true, t: "A medias en familia", what: "AI Pro se comparte con hasta 5 personas del grupo familiar sin pagar más. Contado entre dos; si sois más, menos.", url: "https://gemini.google/es/subscriptions/" },
    { id: "google-pro-family-annual", plans: ["google-ai-pro"], needs: ["family", "annual"], eur: 9.17, months: null, spain: true, open: true, t: "A medias y pago anual", what: "219,99 € al año entre dos personas del grupo familiar. Se puede compartir con hasta 5 más.", url: "https://one.google.com/about/plans" },
    { id: "workspace-annual", plans: ["google-workspace"], needs: ["annual"], eur: 16.46, months: null, spain: true, open: true, t: "Compromiso anual", what: "13,60 € más IVA por persona. Los clientes nuevos pagan la mitad los tres primeros meses.", url: "https://workspace.google.com/pricing" },
    { id: "claude-pro-annual", plans: ["claude-pro"], needs: ["annual"], eur: Math.round((usd(200) / 12) * 100) / 100, months: null, spain: true, open: true, t: "Pago anual", what: "200 $ al año más IVA; el cambio a euros es aproximado.", url: "https://claude.com/pricing" },
    { id: "claude-team-annual", plans: ["claude-team"], needs: ["annual"], eur: usd(20) * 2, months: null, spain: true, open: true, t: "Pago anual", what: "20 $ por persona más IVA, con un mínimo de dos.", url: "https://support.claude.com/en/articles/9266767-what-is-the-team-plan" },
    { id: "claude-oss", plans: ["claude-ultra"], needs: ["oss"], eur: 0, months: 6, spain: true, open: true, t: "Claude para código abierto", what: "6 meses de Ultra gratis para mantenedores de proyectos muy usados. Se solicita y no siempre lo conceden.", url: "https://www.anthropic.com/claude-for-oss-terms" },
    { id: "claude-pi", plans: ["claude-team"], needs: ["pi"], opensPlan: true, eur: 0, months: 12, spain: true, open: true, t: "Team para científicos", what: "Un año de Team gratis para investigadores principales verificados y su grupo. Plazas limitadas.", url: "https://claude.com/programs/team-plan-for-scientists" },
    { id: "claude-ngo", plans: ["claude-team"], needs: ["nonprofit"], opensPlan: true, eur: usd(8) * 2, months: null, spain: true, open: true, t: "Tarifa para ONG", what: "8 $ por persona más impuestos, con un mínimo de dos y verificación.", url: "https://claude.com/solutions/nonprofits" },
    { id: "gpt-oss", plans: ["chatgpt-pro-100"], needs: ["oss"], eur: 0, months: 6, spain: true, open: true, t: "Codex para código abierto", what: "6 meses de ChatGPT Pro para mantenedores principales. Se solicita y lo revisan; no dicen qué nivel de Pro.", url: "https://developers.openai.com/community/codex-for-oss" },
    { id: "gpt-ngo", plans: ["chatgpt-business"], needs: ["nonprofit"], opensPlan: true, eur: usd(10), months: null, spain: true, open: true, t: "Tarifa para ONG", what: "10 $ por persona y mes, u 8 $ con pago anual, con verificación.", url: "https://help.openai.com/en/articles/9359041-openai-for-nonprofits" },
    { id: "gpt-business-annual", plans: ["chatgpt-business"], needs: ["annual"], eur: usd(20), months: null, spain: true, open: true, t: "Pago anual", what: "Unos 21 € por persona antes de impuestos.", url: "https://openai.com/es-ES/business/chatgpt-pricing/" },
    { id: "mistral-annual", plans: ["mistral-pro"], needs: ["annual"], eur: Math.round(14.99 * 0.8 * 121) / 100, months: null, spain: true, open: true, t: "Pago anual", what: "Un 20 % menos con facturación anual. Precio con IVA calculado.", url: "https://help.mistral.ai/en/articles/455205-how-can-i-upgrade-or-cancel-my-subscription" },
    { id: "mistral-team-annual", plans: ["mistral-team"], needs: ["annual"], eur: Math.round(24.99 * 0.8 * 121 * 2) / 100, months: null, spain: true, open: true, t: "Pago anual", what: "Un 20 % menos con facturación anual, para dos personas.", url: "https://help.mistral.ai/en/articles/455205-how-can-i-upgrade-or-cancel-my-subscription" },
    ...[["kimi-plus", 180], ["kimi-pro", 372], ["kimi-max", 948]].map(([p, y]) => ({ id: p + "-annual", plans: [p], needs: ["annual"], eur: usd(y / 12), months: null, spain: true, open: true, t: "Pago anual", what: `${y} $ al año; el cambio a euros con IVA es aproximado.`, url: "https://www.kimi.com/membership/pricing" })),
    ...[["opencode-go", 108], ["opencode-go-plus", 432]].map(([p, y]) => ({ id: p + "-annual", plans: [p], needs: ["annual"], eur: usd(y / 12), months: null, spain: true, open: true, t: "Pago anual", what: `Un 10 % menos: ${y} $ al año más IVA.`, url: "https://opencode.ai/docs/go/" })),
    { id: "copilot-teacher", plans: ["copilot-pro"], needs: ["teacher"], eur: 0, months: null, spain: true, open: true, t: "Copilot Pro gratis para docentes", what: "Con la cuenta verificada en GitHub Education. Se revisa cada mes.", url: "https://docs.github.com/en/copilot/how-tos/manage-your-account/get-free-access-to-copilot-pro" },
    { id: "copilot-oss", plans: ["copilot-pro"], needs: ["oss"], eur: 0, months: null, spain: true, open: true, t: "Copilot Pro gratis para código abierto", what: "GitHub lo concede a mantenedores de repositorios populares y lo revisa cada mes.", url: "https://docs.github.com/en/copilot/how-tos/manage-your-account/get-free-access-to-copilot-pro" },
    { id: "movistar-perplexity", plans: ["perplexity-pro"], needs: ["movistar"], eur: 16.8, months: 6, spain: true, open: true, t: "Rebaja de Movistar", what: "Un 20 % menos durante 6 meses. El año gratis de antes ya no existe.", url: "https://www.movistar.es/mas-servicios/perplexity" },
    { id: "orange-google-plus", plans: ["google-ai-plus"], needs: ["orange"], eur: 0, months: 1, spain: true, open: true, t: "Primer mes gratis con Orange", what: "Se paga en la factura de Orange.", url: "https://www.orange.es/servicios/google-ai-plus-con-gemini" },
    { id: "orange-google-pro", plans: ["google-ai-pro"], needs: ["orange"], eur: 0, months: 1, spain: true, open: true, t: "Primer mes gratis con Orange", what: "Se paga en la factura de Orange.", url: "https://www.orange.es/servicios/google-ai-plus-con-gemini" },
    // Existen, pero no sirven: se guardan para no volver a prometerlos
    { id: "gpt-student-us", plans: ["chatgpt-plus"], needs: ["student"], eur: 0, months: 4, spain: false, open: false, t: "ChatGPT Plus para estudiantes", what: "Solo EE. UU., y cerró el 31 de octubre de 2026.", url: "https://help.openai.com/en/articles/20001493-chatgpt-back-to-school-offer-for-students" },
    { id: "google-student-pro-free", plans: ["google-ai-pro"], needs: ["student"], eur: 0, months: 12, spain: true, open: false, t: "AI Pro gratis un año", what: "La oferta de 2025. Ya no existe.", url: "https://support.google.com/googleone/answer/17422238?hl=es" },
  ];

  /* ---------------- Trucos: salen si encajan con el resultado ---------------- */
  const tips = [
    { t: "Pide el año gratis de Google antes de fin de año", s: "Aunque acabes usando otra cosa: AI Plus es gratis 12 meses para universitarios si lo activas antes del 31 de diciembre. Pon un aviso para cancelarlo.", student: ["uni"], until: "2026-12-31", url: "https://one.google.com/ai-student" },
    { t: "Paga solo los meses que la uses", s: "Casi todas las suscripciones se cancelan cuando quieras. Si solo aprietas en exámenes o entregas, contrata esos meses y pasa el resto con lo gratis.", paid: true, student: ["uni", "school"] },
    { t: "Usa el modelo caro solo para lo difícil", s: "En programación y agentes, bajar un nivel de effort suele costar muy poca nota y multiplica lo que te dura el límite.", uses: ["code", "agents"] },
    { t: "Los planes individuales de Claude son para uso personal", s: "Así lo dicen sus condiciones en Europa. Si es para tu empresa o tus clientes, lo que corresponde es Team.", plans: ["claude-pro", "claude-max", "claude-ultra"], minPrivacy: 2, url: "https://www.anthropic.com/legal/consumer-terms" },
    { t: "Contrata en la web, no en la app del iPhone", s: "En la App Store, Claude Max sale por 149,99 € al mes, unos 40 € más que en la web.", plans: ["claude-max", "claude-ultra"], url: "https://claude.com/pricing" },
    { t: "Quita el entrenamiento el primer día", s: "ChatGPT: Ajustes > Controles de datos. Claude: Ajustes > Privacidad. Gemini: Historial de Gemini. Se tarda un minuto y vale para lo que escribas desde entonces.", minPrivacy: 1 },
    { t: "Mira si tu universidad ya la paga", s: "Muchos centros con cuentas de Google o Microsoft incluyen su IA, con mejor protección de datos que un plan personal.", student: ["uni", "school", "teacher"] },
    { t: "Pregunta en tu operadora", s: "Orange factura los planes de Google AI con el primer mes gratis. Si eres estudiante no lo contrates así: bloquea la tarifa de estudiante.", plans: ["google-ai-plus", "google-ai-pro"], url: "https://www.orange.es/servicios/google-ai-plus-con-gemini" },
    { t: "Haz que una revise a la otra", s: "Con dos empresas distintas, pasa lo importante por la segunda: un modelo de otra casa suele ver los fallos que el primero no ve.", duo: true },
    { t: "Combina editor barato y cabeza cara", s: "OpenCode Go funciona también con Claude Code y Codex: deja las tareas mecánicas en sus modelos abiertos y guarda el límite del plan bueno para lo difícil.", plans: ["opencode-go", "opencode-go-plus"], uses: ["code", "agents"], url: "https://opencode.ai/docs/go/" },
    { t: "Pide el GitHub Student Developer Pack", s: "Es gratis: trae Copilot Student y ofertas de terceros. Sirve el correo del centro o una prueba de matrícula.", student: ["uni", "school"], uses: ["code", "agents"], url: "https://github.com/education/students" },
    { t: "Perplexity tiene tarifa de estudiante", s: "Education Pro cuesta 10 $ al mes con verificación. No aclaran si vale en España, así que no lo hemos contado.", student: ["uni", "teacher"], uses: ["research", "study"], url: "https://www.perplexity.ai/help-center/en/articles/12590157-what-is-education-pro.md" },
  ];

  // Modelos que hacen falta para algún plan y no están en la web (fetch_aa.py solo sigue a los que destacan).
  // Métricas de Artificial Analysis leídas el día de «checked»: al actualizar los datos, revisar también esto.
  const extraModels = [
    { name: "Mistral Large 4", family: "Mistral Large", effort: "high", v: { intelligence_index: 24.40392, cap_engineering: 30.93923, cap_economics: 37.79915, cap_finance_accounting: 40.06089, cap_strategy_ops: 44.32054, cap_legal: 35.95035, cap_healthcare_medical: 36.4494, terminal_bench_4_1: 0.24747, frontiercode_2_0: 0.14958, automationbench: 0.58795, aa3d_elo: 886.6349, terminal_bench_science: 0.04286, hle_diamond: 0.173, frontierphysics: 0.02007, critpt_v2_hard: 0.27, mka_climb_wsr: 0.35061, vials: 0.20497, omniscience_index: 5.13333, omniscience_accuracy: 0.26, omniscience_hallucination_rate: 0.28198, mlcr: 0.17778, briefcase_elo: 1343.37, gdp_pdf_all_pass: 0.322, cost_per_task_usd: 2.77158, time_per_task_s: 901.12249, output_speed_tps: 111.63229, price_input_1m: 0.7, price_output_1m: 2.1, price_blended_3to1: 1.05 } },
  ];
  // Mirados y descartados, con el motivo (sale en «Cómo se ha calculado»)
  const excluded = [
    ["Microsoft 365 Premium", "Microsoft no dice qué modelos usa Copilot, así que no se le puede poner nota"],
    ["Muse y Muse Code, de Meta", "la app Muse usa un modelo sin nota aquí, y Muse Code no confirma que se venda en España"],
    ["Grok y Cursor", "sus modelos no están en la web, y Cursor Pro ya no admite altas"],
    ["ChatGPT Pro 500", "pensado para empresas; Pro 200 cubre cualquier uso individual"],
  ];

  return { checked: "2026-12-22", plans, featureList, situations, discounts, tips, extraModels, excluded };
})();
