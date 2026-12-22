---
name: actualizar-benchmarks
description: Actualiza los datos de benchmarks del proyecto de análisis de modelos (Artificial Analysis + benchmarks externos de Vals AI y benchmarklist.com) y regenera la web local. Úsala cuando el usuario pida actualizar, refrescar o revisar los datos o benchmarks de los modelos, añadir un modelo o un nivel de effort, o comprobar si hay datos nuevos.
---

# Actualizar los datos de benchmarks

El proyecto compara modelos de Anthropic, OpenAI, Google, Meta (Muse), Kimi y Mistral en todos sus niveles de effort.
Lo mecánico está en código; lo que pide criterio está aquí. **No inventes valores**: cada
número tiene que salir de una fuente que hayas leído en esta sesión.

## Mapa del proyecto

| Fichero | Qué es | ¿Se edita a mano? |
|---|---|---|
| `scripts/fetch_aa.py` | Descarga Artificial Analysis (AA) y regenera `data/` y `raw/`. Al final llama a `build_web.py` | Solo `FAMILIES` y `METRICS` |
| `scripts/update_tools.py` | Comprobaciones: `snapshot`, `discover`, `external`, `diff`, `check`, `review` | No (salvo arreglar extractores) |
| `scripts/build_web.py` | Genera `web/data.js` desde `data/aa_models.json` + `data/external_benchmarks.json` | `SHORT`, `CATEGORY_ES` si hay métricas o categorías nuevas |
| `data/external_benchmarks.json` | Benchmarks externos, **metidos a mano** con notas | Sí |
| `web/config.js` | Colores/formas por familia, planes de suscripción | Sí, si hay familia nueva |
| `web/planes.js` | Test «¿Cuál me conviene?»: planes, límites, funciones, privacidad, descuentos, trucos y `extraModels` | Sí, ver «Planes del test» |
| `web/quiz-engine.js`, `web/quiz.js` | Motor (sin interfaz) y pantalla del test | No en una actualización de datos |
| `scripts/test_quiz.js` | Pruebas del test. Con `perfiles` imprime qué se recomienda a perfiles tipo | No |
| `data/plans_sources.json` | Citas literales y fuentes con las que se rellenó `planes.js` | Solo al volver a investigar |
| `data/aa_models.json`, `*.csv`, `raw/`, `web/data.js` | Generados | **Nunca** |
| `data/subscriptions_research.md` | Investigación de precios de suscripciones | Fuera del alcance de esta skill salvo que lo pidan |

## Procedimiento

Ejecuta todo desde la raíz del proyecto.

1. **Snapshot**: `python3 scripts/update_tools.py snapshot`. Sin esto no se puede hacer el paso 5.
2. **Descubrir**: `python3 scripts/update_tools.py discover` (unos segundos). Lee `/models/creators/<empresa>`, que trae
   todos los modelos (`/models` solo enseña unos pocos). Informa de:
   - modelos de las empresas seguidas (`PROVIDERS`) que no están en `FAMILIES`, y cuáles da AA por sustituidos;
   - efforts (`-xhigh`, `-minimal`, …) que existen en AA y no están configurados. Desde nov. 2026 las URLs
     `/models/<slug>-<effort>` redirigen a la base: los efforts se leen del payload de `/models/<slug base>`.
   - si cada modelo no seguido es competente (CUMPLE / NO CUMPLE, ver «Criterios»).
   Decide con los criterios de abajo. **Pregunta al usuario antes de añadir o quitar una familia**;
   añadir un nivel de effort que falta de una familia ya seguida puedes hacerlo directamente.
   Tras descargar (paso 4), ejecuta también `python3 scripts/update_tools.py review`.
3. **Editar `FAMILIES`** en `fetch_aa.py` si procede (ver «Añadir un modelo»).
4. **Descargar**: `python3 scripts/fetch_aa.py` (~10 s, en paralelo). Si sale `¡AVISO! sin registro para <slug>`,
   el slug no existe o la página cambió: compruébalo buscando ese slug en el payload de `https://artificialanalysis.ai/models/<slug base>`.
5. **Revisar cambios**: `python3 scripts/update_tools.py diff`. Mira:
   - **Cambio de versión del Intelligence Index**: actualiza el nombre en `METRICS`
     (`"AA Intelligence Index vX"`) y avisa al usuario de que los valores no son comparables con los anteriores.
   - **Métricas vacías ahora**: AA renombró una clave. Busca la nueva en `raw/<slug>.json`
     y corrige la ruta en `METRICS`. No la borres sin más.
   - **Claves nuevas / evaluaciones nuevas**: posible benchmark nuevo. Añádelo a `METRICS` solo si es
     un benchmark con puntuación (no metadatos) y tiene dato en varios modelos; añade también
     su nombre corto en `SHORT` de `build_web.py`. Si dudas, coméntalo al usuario en vez de añadirlo.
   - **Cambios grandes (≥ 5 %)**: normales en precios, velocidad y latencia. En puntuaciones de
     benchmarks son raros: menciónalos en el resumen.
6. **Benchmarks externos**: `python3 scripts/update_tools.py external` y aplica a mano los
   cambios en `data/external_benchmarks.json` siguiendo «Criterios para externos».
   Actualiza la fecha de «Revisado el …» en `_readme`.
7. **Regenerar web** (si tocaste el JSON externo o `build_web.py`): `python3 scripts/build_web.py`.
8. **Comprobar**: `python3 scripts/update_tools.py check` y `node scripts/test_quiz.js` tienen que decir «Todo correcto».
   Si entra o sale una familia, revisa antes `models` y `modelsText` en `web/planes.js`: la prueba falla si un plan usa una familia que ya no existe.
9. **Resumen al usuario**: modelos/efforts añadidos, cambios notables de puntuación, valores externos
   cambiados (con antes → después), y lo que dejaste sin decidir.

Si un extractor de `update_tools.py` devuelve 0 filas o `fetch_aa.py` falla, la web de origen cambió de
estructura. Descarga la página, localiza un valor conocido (p. ej. `grep -o '.\{200\}74\.58' pagina.html`)
y arregla el extractor. Es el único caso en que hay que tocar el código de extracción.

## Criterios para Artificial Analysis

- **Qué familias se siguen: solo modelos competentes** de las empresas seguidas, en todos sus
  efforts. Competente = **bien posicionado en al menos una cosa**. Un modelo que no destaca en nada
  no interesa, aunque sea nuevo o barato. `discover` lo evalúa solo y dice CUMPLE / NO CUMPLE con los
  motivos. La regla, en `evaluate()` de `update_tools.py`, es:
  - **top 3 entre las familias** (mejor effort de cada una) en algún benchmark de rendimiento
    (índices, programación, agentes, ciencia, razonamiento, conocimiento, contexto largo, trabajo de
    conocimiento, salud), contando solo métricas con dato en al menos 5 familias; **o**
  - **frontera de Pareto**: ningún modelo del dataset le gana a la vez en Intelligence Index y en coste
    por tarea, precio blended o velocidad de salida.
  Precio, velocidad, tokens, ventana de contexto o estilo **por sí solos no cuentan**: un modelo barato
  pero peor y más caro por tarea que otro del dataset no interesa.
- El veredicto es una ayuda, no una orden. **Pregunta al usuario antes de añadir una familia**, aunque
  CUMPLA. Si el motivo es débil (un solo benchmark de nicho, o un empate), dilo. Si NO CUMPLE, no la
  propongas salvo que haya una razón clara que el script no ve (p. ej. es la única de su tipo).
- **Familias que dejan de ser competentes**: `python3 scripts/update_tools.py review` evalúa cada familia
  seguida contra las demás. Si sale «candidata a salir», **propónselo** al usuario; no la quites tú.
- Una versión nueva de una familia seguida (p. ej. Opus 5.6) es candidata a sustituir o acompañar a la
  anterior: **pregunta** si se sustituye o se añaden ambas. Si la nueva la supera en todo, lo normal es
  sustituirla.
- **No se siguen**: variantes `-non-reasoning` (no son un nivel de effort) ni efforts que AA lista sin Intelligence Index.
- **Decisiones ya tomadas** (añade aquí las nuevas, con fecha):
  - 2026-11: `gemini-3-8-flash` fuera, por no competente (NO CUMPLE: mejor puesto 13.º en SciCode; en
    eficiencia, siempre hay un modelo del dataset mejor en los dos ejes).
  - 2026-11: GPT-6.2 Astra y GPT-6.2 Sol sustituyen a GPT-6 Astra y GPT-6.1 Sol (lo pidió el usuario).
  - 2026-11: AA dejó de publicar coste/tiempo por evaluación, coste total de Briefcase, tiempo end-to-end y
    las submétricas de Briefcase por effort. Se quitaron de `METRICS`, de `config.js` y el CSV
    `index_evals_long.csv`. No los recuperes con estimaciones salvo que el usuario lo pida.
  - 2026-12: a petición del usuario entran Meta, Kimi y Mistral. Entran las familias que cumplen (Muse Wonder Full, Muse Ember,
    Kimi Pro, Kimi Flash, Mistral Nano) y Mistral Flash, que `review` marca «candidata a salir» pero es el mejor modelo de
    Mistral y el primero en el Cyber Index. Fuera por no competentes: Muse Wonder, Muse Glimmer y Mistral Large 4.
  - 2026-12: Opus 5.6, Sonnet 5.6 y GPT-6.3 Astra sustituyen a sus versiones anteriores (AA las da por sustituidas:
    `release.deprecatedTo`). Gemini 4 Neon y Gemini Helium se añaden; Carbon e Hydrogen siguen.
  - 2026-12: Muse Wonder Full (solo por suscripción) y Kimi K3.2 Flash (aún sin API) no tienen precio, coste ni velocidad. Kimi
    anunció 0,30 $/1,20 $: cuando AA los publique entrarán solos; no los metas a mano.
  - 2026-12: fuera de `METRICS` por no ser informativos: Terminal-Bench 4.0, FrontierCode 1.1, HLE, AA-LCR, SciCode y CritPt v1 (AA
    los pasó a «legacy» y ya no los mide en modelos nuevos; SciCode, además, en revisión por errores en el dataset);
    ITBench, AnalystAgent y Code2Video (menos de 5 de 18 familias). No se añadieron CalendarBench, InboxBench ni TinkerBench
    (13, 15 y 20 tareas: demasiado ruido). El precio de cache write salió porque AA dejó de publicarlo.
  - 2026-12: SWE-bench Pro (solo datos del fabricante, de modelos ya sustituidos) y CWE-bench v1 (un solo modelo) salen de los externos.
- **Qué benchmark merece estar**: vigente en AA (no «legacy» ni en revisión), con más de 20 tareas, con dato en al menos un tercio
  de las familias y que separe a los modelos. Excepción: ciberseguridad (Cyber Index y CyberBench), porque no hay nada con más cobertura.
- **No mezcles versiones**: si AA cambia la versión de un benchmark (GDP.pdf 1.0 → 1.1), los valores viejos no valen, aunque la clave sea la misma.
- **Slug base = effort por defecto** de esa familia en AA (casi siempre max; high en Gemini Carbon; xhigh en Neon, Helium e Hydrogen).
  Compruébalo con el campo `effort por defecto` de `discover`; si cambia, el sufijo vacío `""` tiene
  que ir asociado al effort nuevo en la lista de efforts de la familia.

### Añadir un modelo

1. Añade una entrada a `FAMILIES`: `"slug-base": ("Proveedor", "Nombre visible", "Familia", "versión", efforts)`.
   Usa `STD_EFFORTS` si tiene max/xhigh/high/medium/low; si no, una lista propia como la de Gemini.
   Comprueba que cada effort sale en `discover` (o en el payload de la página base) antes de añadirlo.
2. Si la **familia** es nueva (el tercer campo), añade color y forma en `web/config.js > families`
   (no repitas color de otra familia, ni forma dentro de la misma empresa) y revisa si `pricing` en `config.js` la debe
   mencionar. `check` avisa si falta. Si la **empresa** es nueva, añádela también a `PROVIDERS` (`update_tools.py`) y a
   `companies` (`config.js`), y comprueba que la cabecera de la web no se solapa.
3. Si sustituye a una versión anterior, quita la anterior de `FAMILIES` y busca su slug en
   `data/external_benchmarks.json` y `web/config.js`.

## Criterios para benchmarks externos

`data/external_benchmarks.json` tiene, por benchmark, `values` (fracción 0-1) y `notes` (por qué
ese valor). Las claves son slugs de `aa_models.json`: `claude-opus-5-6` es el effort por defecto
(max), `claude-opus-5-6-high` el high, etc. **El slug tiene que corresponder al effort con el que se
midió**; si la fuente no lo dice, ponlo en el effort por defecto y dilo en la nota.

- **Filas múltiples del mismo modelo** (p. ej. Vals tiene «Claude Opus 5.5» y «Claude Opus 5.5 (CVP)»):
  se guarda la variante que mejor representa al modelo usado con permisos de ciberseguridad, y la otra
  se cita en la nota con su valor. Ya decidido para Opus 5.5: se usa CVP (`-range` en Vals). Por eso
  `external` marca «DIFIERE» en la fila estándar: **es esperado**, no lo cambies.
- **Fallback por rechazo** (Vals: un modelo antiguo responde cuando el evaluado se niega): si la fuente
  lo indica, dilo en la nota y da también el valor sin fallback si se publica.
- **Harness** (Claude Code, Codex, Antigravity…) y **variante de métrica** (Pass@1 programático frente a
  panel de jueces): se guarda Pass@1 programático; el otro va en la nota si difiere.
- **Dato del fabricante** (system cards): permitido, pero la nota dice «dato del fabricante».
- **Redondeo**: 4 decimales en fracción (74,584 % → 0.7458). `external` considera iguales valores
  que difieren < 0,0006.
- **Modelo nuevo en la fuente** que está en el dataset: añádelo con su nota. Modelo que no está en
  el dataset: no lo añadas (`check` falla si un slug no existe en `aa_models.json`).
- **Benchmark externo nuevo**: solo si el usuario lo pide. Copia la estructura de uno existente
  (`id` con prefijo `ext_`, `unit`, `higher_is_better`, `category` existente en `CATEGORY_ES`,
  `source`, `url`, `description` en español). Si su web no es vals.ai ni benchmarklist.com, `external`
  no lo lee: revísalo a mano o añade un extractor en `update_tools.py`.
- Las notas van en español, frases cortas, con números en formato español (55,36 %).

## Planes del test (`web/planes.js`)

- `node scripts/test_quiz.js` avisa de las ofertas que caducan en menos de 30 días y de si la revisión (`checked`) tiene más de 45.
  Las ofertas con `until` dejan de aplicarse solas; las que no valen en España o están cerradas llevan `spain: false` u `open: false`.
- Está pensado para España: precios en euros con IVA. Si la empresa solo publica dólares, `usd()` los pasa a euros y suma el 21 %.
- `cap` dice cuánto da de sí el plan al mes. Si la empresa no publica la cifra, pon `guess: true` y explícalo en `note`: cuenta mucho menos.
- Función que no hayas podido confirmar: `:?` (sale como «sin confirmar»), nunca un sí o un no supuesto.
- `extraModels`: modelos que usa algún plan y no se siguen en la web (hoy, Mistral Large 4). Sus notas están copiadas de AA: actualízalas a mano.
- `TIERS` (en `quiz-engine.js`) son los escalones de gasto de «¿Y si…?» y las opciones de presupuesto: tienen que coincidir.

## Qué no hacer

- No edites ficheros generados (`aa_models.json`, CSV, `raw/`, `web/data.js`).
- No borres métricas o modelos porque falten datos en una actualización: primero averigua por qué.
- No cambies `web/app.js` ni `styles.css` en una actualización de datos, salvo que los datos nuevos rompan algo.
- No metas en `external_benchmarks.json` valores recordados o de fuentes no leídas en esta sesión.
