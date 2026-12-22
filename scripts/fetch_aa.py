#!/usr/bin/env python3
"""
Descarga los datos de Artificial Analysis (artificialanalysis.ai) para los
modelos definidos en FAMILIES (Anthropic, Google, OpenAI, Meta, Kimi y Mistral)
en todos sus niveles de effort, y genera:

  data/aa_models.json        -> "mega json": metadatos, catálogo de benchmarks y modelos (registro completo)
  data/models_flat.csv       -> 1 fila por modelo/effort, todas las métricas aplanadas
  data/benchmarks.csv        -> catálogo de métricas: columna, nombre, unidad, mejor alto/bajo, categoría
  raw/<slug>.json            -> registro bruto tal como viene de la web

Los datos se extraen del payload de Next.js embebido en la página /models/<slug base>
de cada familia, que trae los registros de todos sus efforts (desde nov. 2026 las URLs
/models/<slug>-<effort> redirigen a la base). El Cyber Index no viene en esas páginas: se toma de
/evaluations/artificial-analysis-cyber-index. La API pública antigua /api/v2/data/* fue retirada.

Uso:  python3 scripts/fetch_aa.py            (desde la carpeta del proyecto)
"""
import csv
import html
import json
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = ROOT / "raw"
BASE = "https://artificialanalysis.ai"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"

# Para añadir un modelo: busca su slug en https://artificialanalysis.ai/models/<slug>; los efforts
# disponibles están en el payload de esa página (`python3 scripts/update_tools.py discover` los lista).
# El slug base (sin sufijo) corresponde al effort por defecto de esa familia
# (casi siempre max; high en Gemini 4 Carbon y xhigh en Neon, Helium e Hydrogen); el resto lleva sufijo "-<effort>".
# No se descargan las variantes "-non-reasoning" (no son un nivel de effort) ni las que AA lista sin
# Intelligence Index (gpt-6-3-astra-persistent, kimi-k3-1-pro-high).
STD_EFFORTS = [("max", ""), ("xhigh", "-xhigh"), ("high", "-high"), ("medium", "-medium"), ("low", "-low")]
FAMILIES = {
    # slug base: (proveedor, nombre visible, familia, versión, [(effort, sufijo), ...])
    "claude-fable-5-2": ("Anthropic", "Claude Fable 5.2", "Fable", "5.2", STD_EFFORTS),
    "claude-opus-5-6": ("Anthropic", "Claude Opus 5.6", "Opus", "5.6", STD_EFFORTS),
    "claude-sonnet-5-6": ("Anthropic", "Claude Sonnet 5.6", "Sonnet", "5.6", STD_EFFORTS),
    "claude-haiku-5-5": ("Anthropic", "Claude Haiku 5.5", "Haiku", "5.5", STD_EFFORTS),
    "gemini-4-carbon": ("Google", "Gemini 4 Carbon", "Gemini Carbon", "4",
                        [("high", ""), ("medium", "-medium"), ("low", "-low")]),
    "gemini-4-neon": ("Google", "Gemini 4 Neon", "Gemini Neon", "4",
                      [("xhigh", ""), ("high", "-high"), ("medium", "-medium"), ("low", "-low")]),
    "gemini-helium": ("Google", "Gemini Helium", "Gemini Helium", "",
                      [("xhigh", ""), ("high", "-high"), ("medium", "-medium"), ("low", "-low"), ("minimal", "-minimal")]),
    "gemini-4-hydrogen": ("Google", "Gemini 4 Hydrogen", "Gemini Hydrogen", "4",
                          [("xhigh", ""), ("high", "-high"), ("medium", "-medium"), ("low", "-low")]),
    "gpt-6-3-astra": ("OpenAI", "GPT-6.3 Astra", "GPT Astra", "6.3", STD_EFFORTS),
    "gpt-6-2-sol": ("OpenAI", "GPT-6.2 Sol", "GPT Sol", "6.2", STD_EFFORTS),
    "gpt-6-1-terra": ("OpenAI", "GPT-6.1 Terra", "GPT Terra", "6.1", STD_EFFORTS),
    "gpt-6-luna": ("OpenAI", "GPT-6 Luna", "GPT Luna", "6", STD_EFFORTS),
    # Muse Wonder Full solo se vende con suscripción a Muse Code: no tiene precio de API ni coste por tarea
    "muse-wonder-full": ("Meta", "Muse Wonder Full", "Muse Wonder Full", "1.0", [("max", "")]),
    "muse-ember-1-1": ("Meta", "Muse Ember 1.1", "Muse Ember", "1.1", [("max", ""), ("xhigh", "-xhigh"), ("high", "-high")]),
    "kimi-k3-1-pro": ("Kimi", "Kimi K3.1 Pro", "Kimi Pro", "3.1", [("max", "")]),
    # Kimi K3.2 Flash (21-12-2026) aún no está en la API: AA todavía no da precio, coste ni velocidad
    "kimi-k3-2-flash": ("Kimi", "Kimi K3.2 Flash", "Kimi Flash", "3.2", [("max", "")]),
    "mistral-5-0-flash": ("Mistral", "Mistral 5 Flash", "Mistral Flash", "5", [("max", "")]),
    "mistral-5-0-nano": ("Mistral", "Mistral 5 Nano", "Mistral Nano", "5", [("max", "")]),
}

# ---------------------------------------------------------------------------
# Catálogo de métricas: (columna CSV, ruta en el registro, nombre, unidad,
#                        higher_is_better, categoría, slug evaluación AA)
# unidad: "index" 0-100 | "frac" 0-1 | "elo" | "usd" | "s" | "tok" | "tok/s" | "usd/1M"
# ---------------------------------------------------------------------------
METRICS = [
    # --- Índices compuestos
    ("intelligence_index", "intelligenceIndex", "AA Intelligence Index v5.1", "index", True, "index", "artificial-analysis-intelligence-index"),
    ("cap_engineering", "capabilities.engineering", "Engineering Index", "index", True, "domain_index", None),
    ("cap_economics", "capabilities.economics", "Economics Index", "index", True, "domain_index", None),
    ("cap_finance_accounting", "capabilities.financeAndAccounting", "Finance & Accounting Index", "index", True, "domain_index", None),
    ("cap_strategy_ops", "capabilities.strategyAndOps", "Strategy & Ops Index", "index", True, "domain_index", None),
    ("cap_legal", "capabilities.legal", "Legal Index", "index", True, "domain_index", None),
    ("cap_healthcare_medical", "capabilities.healthcareAndMedical", "Healthcare & Medical Index", "index", True, "domain_index", None),
    # --- Software / agentes
    ("terminal_bench_4_1", "terminalBench41", "Terminal-Bench 4.1", "frac", True, "coding_agentic", "terminalbench-4-1"),
    ("frontiercode_2_0", "frontiercode20", "FrontierCode-AA 2.0", "frac", True, "coding_agentic", "frontiercode-2-0"),
    ("automationbench", "automationbenchPartialScore", "AutomationBench-AA v1.5", "frac", True, "agentic", "automationbench-aa"),
    ("aa3d_elo", "aa3dElo", "AA-3D (Elo)", "elo", True, "coding_visual", "aa-3d"),
    # --- Ciberseguridad (no está en /models/<slug>: main() lo añade al registro)
    ("aa_cyber_index", "cyberIndex", "AA Cyber Index", "index", True, "security", "artificial-analysis-cyber-index"),
    # --- Ciencia / razonamiento / investigación
    ("terminal_bench_science", "terminalBenchScience", "Terminal-Bench-Science 0.1", "frac", True, "science", "terminal-bench-science"),
    ("hle_diamond", "hleDiamond", "HLE-Diamond", "frac", True, "reasoning_knowledge", "hle-diamond"),
    ("frontierphysics", "frontierphysics", "FrontierPhysics", "frac", True, "science", "frontierphysics"),
    ("critpt_v2_hard", "critptAgenticHard", "CritPt v2 (Hard Subset)", "frac", True, "science", "critpt-v2"),
    ("mka_climb_wsr", "mkaClimbWsr", "MKA (climb WSR)", "frac", True, "science", "mka"),
    ("vials", "vials", "VIALS-AA", "frac", True, "science", "vials-aa"),
    ("mmmu_pro", "mmmuPro", "MMMU-Pro (multimodal)", "frac", True, "multimodal", "mmmu-pro"),
    # --- Conocimiento / fiabilidad / contexto largo
    ("omniscience_index", "omniscience", "AA-Omniscience v1.1 (index)", "index", True, "knowledge_reliability", "omniscience"),
    ("omniscience_accuracy", "omniscienceAccuracy", "AA-Omniscience accuracy", "frac", True, "knowledge_reliability", "omniscience"),
    ("omniscience_hallucination_rate", "omniscienceHallucinationRate", "AA-Omniscience hallucination rate", "frac", False, "knowledge_reliability", "omniscience"),
    ("mlcr", "mlcrOverall", "MLCR-AA (long context)", "frac", True, "long_context", "mlcr-aa"),
    # --- Trabajo del conocimiento / documentos
    ("briefcase_elo", "briefcaseBreakdown.overall.elo", "AA-Briefcase v1.1 (Elo)", "elo", True, "knowledge_work", "aa-briefcase"),
    ("briefcase_elo_lo95", "briefcaseBreakdown.overall.lower95ci", "AA-Briefcase Elo lower 95% CI", "elo", True, "knowledge_work", "aa-briefcase"),
    ("briefcase_elo_hi95", "briefcaseBreakdown.overall.upper95ci", "AA-Briefcase Elo upper 95% CI", "elo", True, "knowledge_work", "aa-briefcase"),
    ("gdpval_elo", "gdpval", "GDPval-AA v2.1 (Elo)", "elo", True, "knowledge_work", "gdpval-aa"),
    ("gdpval_elo_lo", "gdpvalInterval.lower", "GDPval-AA Elo lower CI", "elo", True, "knowledge_work", "gdpval-aa"),
    ("gdpval_elo_hi", "gdpvalInterval.upper", "GDPval-AA Elo upper CI", "elo", True, "knowledge_work", "gdpval-aa"),
    ("gdp_pdf_all_pass", "gdpPdfAllPass", "GDP.pdf v1.1 (all pass)", "frac", True, "knowledge_work", "gdp-pdf"),
    ("harvey_lab", "harveyLab", "Harvey LAB-AA v1.1 (legal)", "frac", True, "knowledge_work", "harvey-lab-aa"),
    ("atlas_finance", "atlasFinance", "ATLAS-Finance-AA", "frac", True, "knowledge_work", "atlas-finance-aa"),
    ("healthbench", "healthbench", "HealthBench", "frac", True, "health", "healthbench"),
    ("healthbench_professional", "healthbenchProfessional", "HealthBench Professional", "frac", True, "health", "healthbench"),
    # --- Coste (Intelligence Index)
    ("cost_per_task_usd", "intelligenceIndexCostPerTask.cost.total", "Coste por tarea del Index (USD)", "usd", False, "cost", None),
    ("cost_per_task_input", "intelligenceIndexCostPerTask.cost.nonCacheInput", "Coste/tarea: input sin caché", "usd", False, "cost", None),
    ("cost_per_task_cache_read", "intelligenceIndexCostPerTask.cost.cacheRead", "Coste/tarea: cache hit", "usd", False, "cost", None),
    ("cost_per_task_cache_write", "intelligenceIndexCostPerTask.cost.cacheWrite", "Coste/tarea: cache write", "usd", False, "cost", None),
    ("cost_per_task_reasoning", "intelligenceIndexCostPerTask.cost.reasoning", "Coste/tarea: reasoning", "usd", False, "cost", None),
    ("cost_per_task_answer", "intelligenceIndexCostPerTask.cost.answer", "Coste/tarea: answer", "usd", False, "cost", None),
    ("cost_index_total_usd", "intelligenceIndexCost.total", "Coste total de correr el Index (USD)", "usd", False, "cost", None),
    # --- Tokens
    ("output_tokens_per_task", "intelligenceIndexOutputTokensPerTask.output", "Tokens de salida por tarea", "tok", False, "tokens", None),
    ("reasoning_tokens_per_task", "intelligenceIndexOutputTokensPerTask.reasoning", "Tokens de reasoning por tarea", "tok", False, "tokens", None),
    ("answer_tokens_per_task", "intelligenceIndexOutputTokensPerTask.answer", "Tokens de respuesta por tarea", "tok", False, "tokens", None),
    ("index_total_output_tokens", "canonicalIntelligenceIndexTokenCount.output", "Tokens de salida totales (Index)", "tok", False, "tokens", None),
    ("index_total_input_tokens", "canonicalIntelligenceIndexTokenCount.input", "Tokens de entrada totales (Index)", "tok", False, "tokens", None),
    # --- Tiempo / velocidad
    ("time_per_task_s", "intelligenceIndexTimePerTask", "Tiempo por tarea del Index (s)", "s", False, "speed", None),
    ("output_speed_tps", "headline.outputSpeed", "Velocidad de salida (tokens/s)", "tok/s", True, "speed", None),
    ("ttft_s", "headline.timeToFirstToken", "Time to first token (s)", "s", False, "speed", None),
    ("ttfat_s", "headline.timeToFirstAnswerToken", "Time to first answer token (s)", "s", False, "speed", None),
    ("ttft_multiturn_s", "multiTurn.timeToFirstToken", "TTFT multi-turn (s)", "s", False, "speed", None),
    ("ttft_1k_s", "workloads.1k.timeToFirstToken", "TTFT con prompt 1k (s)", "s", False, "speed", None),
    ("ttft_10k_s", "workloads.10k.timeToFirstToken", "TTFT con prompt 10k (s)", "s", False, "speed", None),
    ("ttft_100k_s", "workloads.100k.timeToFirstToken", "TTFT con prompt 100k (s)", "s", False, "speed", None),
    # --- Precios
    ("price_input_1m", "price1mInputTokens", "Precio input (USD/1M)", "usd/1M", False, "price", None),
    ("price_output_1m", "price1mOutputTokens", "Precio output (USD/1M)", "usd/1M", False, "price", None),
    ("price_cache_hit_1m", "cacheHitPrice", "Precio cache hit (USD/1M)", "usd/1M", False, "price", None),
    ("price_blended_3to1", "price1mBlended0To3To1", "Precio blended 3:1 (USD/1M)", "usd/1M", False, "price", None),
    ("context_window", "contextWindowTokens", "Ventana de contexto (tokens)", "tok", True, "spec", None),
    # --- Personalidad/estilo (solo variantes max)
    ("personality_slop", "personalitybench.indexScores.slop", "PersonalityBench: slop", "index", False, "style", "aa-personalitybench"),
    ("personality_informativeness", "personalitybench.indexScores.informativeness", "PersonalityBench: informativeness", "index", True, "style", "aa-personalitybench"),
    ("personality_transparency", "personalitybench.indexScores.transparency", "PersonalityBench: transparency", "index", True, "style", "aa-personalitybench"),
    ("personality_organization", "personalitybench.indexScores.organization", "PersonalityBench: organization", "index", True, "style", "aa-personalitybench"),
    ("personality_conviction", "personalitybench.indexScores.conviction", "PersonalityBench: conviction", "index", True, "style", "aa-personalitybench"),
    ("personality_sycophantic", "personalitybench.scores.sycophantic", "PersonalityBench: sycophantic", "index", False, "style", "aa-personalitybench"),
]


def fetch(url, retries=3):
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8")
        except Exception as e:  # noqa: BLE001
            if i == retries - 1:
                raise
            print(f"  reintento {url}: {e}", file=sys.stderr)
            time.sleep(3)


def fetch_all(urls, workers=4):
    """Descarga varias páginas a la vez (pocas, para no cargar la web de origen) -> {url: html}."""
    with ThreadPoolExecutor(workers) as ex:
        return dict(zip(urls, ex.map(fetch, urls)))


def flight_text(page):
    """Concatena los fragmentos self.__next_f.push([1,"..."]) de Next.js."""
    out = []
    for c in re.findall(r"self\.__next_f\.push\((\[.*?\])\)</script>", page, re.S):
        try:
            arr = json.loads(c)
        except json.JSONDecodeError:
            continue
        if len(arr) > 1 and isinstance(arr[1], str):
            out.append(arr[1])
    return "".join(out)


def enclosing_objects(text, key):
    """Devuelve los objetos JSON que contienen la clave `key`."""
    dec, res = json.JSONDecoder(), []
    for m in re.finditer(re.escape(f'"{key}":'), text):
        depth, i = 0, m.start()
        while i > 0:
            i -= 1
            c = text[i]
            if c == "}":
                depth += 1
            elif c == "{":
                if depth == 0:
                    break
                depth -= 1
        try:
            obj, _ = dec.raw_decode(text, i)
            res.append(obj)
        except json.JSONDecodeError:
            pass
    return res


def get_path(obj, path):
    for p in path.split("."):
        if not isinstance(obj, dict) or p not in obj:
            return None
        obj = obj[p]
    return obj


def flatten(obj, prefix=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield from flatten(v, f"{prefix}{k}.")
    elif not isinstance(obj, list):
        yield prefix[:-1], obj


def main():
    DATA.mkdir(exist_ok=True)
    RAW.mkdir(exist_ok=True)

    # 1) Catálogo de evaluaciones. Desde dic. 2026 /evaluations da nombre y etiquetas, pero no la
    #    descripción: se toma de la meta description de la página de cada evaluación que usamos.
    print("Descargando catálogo de evaluaciones…")
    used = sorted({ev for *_, ev in METRICS if ev})
    ev_urls = {ev: f"{BASE}/evaluations/{ev}" for ev in used}
    pages = fetch_all([f"{BASE}/evaluations", *ev_urls.values()])
    ev_text = flight_text(pages[f"{BASE}/evaluations"])
    catalog = {}
    for o in enclosing_objects(ev_text, "skills"):
        href = str(o.get("href") or "")
        if href.startswith("/evaluations/") and o.get("name"):
            slug = href.rsplit("/", 1)[-1]
            catalog[slug] = {
                "slug": slug, "name": o["name"], "summary": None, "url": f"{BASE}{href}",
                # En algunas filas estas listas son referencias internas de Next.js ("$2f:props…")
                **{k: o.get(k) if isinstance(o.get(k), list) else None for k in ("skills", "knowledge", "attributes")},
            }
    for ev, url in ev_urls.items():
        m = re.search(r'<meta name="description" content="([^"]*)"', pages[url])
        desc = html.unescape(m.group(1)) if m else ""
        desc = re.sub(r"^Compare AI model performance on .*?\. (?=[A-Z0-9])", "", desc)
        catalog.setdefault(ev, {"slug": ev, "name": ev, "url": url})["summary"] = desc or None
        if not desc:
            print(f"  ¡AVISO! sin descripción para la evaluación {ev}", file=sys.stderr)

    # Cyber Index: solo la variante normal de cada modelo (no las de acceso especial, "unmitigated")
    cyber_text = flight_text(pages[ev_urls["artificial-analysis-cyber-index"]])
    cyber = {o["slug"]: o for o in enclosing_objects(cyber_text, "mitigationStatus")
             if o.get("mitigationStatus") == "standard" and isinstance(o.get("score"), (int, float))}
    if not cyber:
        print("  ¡AVISO! Cyber Index: 0 filas, la página ha cambiado", file=sys.stderr)

    # 2) Registros por modelo/effort: la página base de cada familia trae todos sus efforts
    models = []
    print(f"Descargando {len(FAMILIES)} familias…")
    fam_pages = fetch_all([f"{BASE}/models/{f}" for f in FAMILIES])
    for fam_slug, (provider, display, family, version, efforts) in FAMILIES.items():
        txt = flight_text(fam_pages[f"{BASE}/models/{fam_slug}"])
        page_recs = enclosing_objects(txt, "intelligenceIndex")
        for effort, suffix in efforts:
            slug = fam_slug + suffix
            cands = [o for o in page_recs if o.get("slug") == slug]
            if not cands:
                print(f"  ¡AVISO! sin registro para {slug}", file=sys.stderr)
                continue
            rec = max(cands, key=len)
            if slug in cyber:
                rec["cyberIndex"] = cyber[slug]["score"]
                rec["cyberIndexRefusalRate"] = cyber[slug].get("refusalRate")
            (RAW / f"{slug}.json").write_text(json.dumps(rec, indent=1, ensure_ascii=False))
            models.append({
                "slug": slug, "provider": provider, "family": family, "version": version, "effort": effort,
                "display": display,
                "effort_level": get_path(rec, "effort.level"),
                "label": f"{display} ({effort})",
                "url": f"{BASE}/models/{slug}",
                "record": rec,
            })

    # 3) Mega JSON
    metric_defs = [
        {"column": c, "path": p, "name": n, "unit": u, "higher_is_better": h, "category": cat, "evaluation": ev}
        for c, p, n, u, h, cat, ev in METRICS
    ]
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    mega = {
        "meta": {
            "source": "Artificial Analysis (https://artificialanalysis.ai)",
            "method": "Extraído del payload Next.js de /models/<slug> y /evaluations",
            "fetched_at": now,
            "intelligence_index_version": catalog.get("artificial-analysis-intelligence-index", {}).get("name"),
            "units": {"index": "0-100", "frac": "0-1 (multiplica por 100 para %)", "elo": "Elo",
                      "usd": "USD", "s": "segundos", "tok": "tokens", "tok/s": "tokens/segundo",
                      "usd/1M": "USD por millón de tokens"},
            "notes": [
                "El slug base es el effort por defecto en AA: casi siempre max; high en Gemini 4 Carbon y xhigh en Neon, Helium e Hydrogen.",
                "Los Claude recientes se miden con «Default Fallback»: cuando sus salvaguardas bloquean una petición, responde un modelo anterior.",
                "aa3dElo y personalitybench solo existen para algunas variantes (sobre todo max).",
                "time_per_task_s = tokens de salida por tarea / velocidad de salida.",
                "Muse Wonder Full solo se vende por suscripción y Kimi K3.2 Flash aún no está en la API: no tienen precio, coste por tarea ni velocidad.",
                "Desde nov. 2026 AA no publica coste/tiempo por evaluación, coste total de Briefcase, tiempo end-to-end ni las submétricas de Briefcase por effort; desde dic. 2026, tampoco el precio de cache write.",
                "Intelligence Index v5.1 (dic. 2026): FrontierPhysics sustituye a CritPt v2 Hard, AutomationBench-AA pasa a v1.5 y GDP.pdf a v1.1. No es comparable con v5.0.x.",
            ],
        },
        "evaluations": catalog,
        "metrics": metric_defs,
        "models": [
            {**{k: v for k, v in m.items() if k != "record"},
             "metrics": {c: get_path(m["record"], p) for c, p, *_ in METRICS},
             "record": m["record"]}
            for m in models
        ],
    }
    (DATA / "aa_models.json").write_text(json.dumps(mega, indent=1, ensure_ascii=False))

    # 4) CSV plano: métricas curadas primero, luego todo lo demás aplanado
    curated_paths = {p for _, p, *_ in METRICS}
    extra_keys = []
    for m in models:
        for k, _ in flatten(m["record"]):
            if k not in curated_paths and k not in extra_keys and not k.startswith("creator."):
                extra_keys.append(k)
    id_cols = ["slug", "provider", "family", "version", "effort", "effort_level", "label"]
    with open(DATA / "models_flat.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(id_cols + [c for c, *_ in METRICS] + ["raw." + k for k in extra_keys])
        for m in models:
            r = m["record"]
            w.writerow([m[c] for c in id_cols]
                       + [get_path(r, p) for _, p, *_ in METRICS]
                       + [get_path(r, k) for k in extra_keys])

    # 6) Catálogo de métricas en CSV
    with open(DATA / "benchmarks.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["column", "name", "unit", "higher_is_better", "category", "evaluation_slug",
                    "evaluation_summary", "n_models_with_data"])
        for c, p, n, u, h, cat, ev in METRICS:
            nn = sum(get_path(m["record"], p) is not None for m in models)
            w.writerow([c, n, u, h, cat, ev, (catalog.get(ev) or {}).get("summary"), nn])

    print(f"\nOK: {len(models)} modelos, {len(catalog)} evaluaciones en catálogo -> {DATA}")

    # 7) Datos para la web local (web/data.js)
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import build_web
    build_web.main()


if __name__ == "__main__":
    main()
