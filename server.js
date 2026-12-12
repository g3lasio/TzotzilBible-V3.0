// ============================================================
// ZERO-DEPENDENCY SERVER - Uses ONLY Node.js built-in modules
// No express, no axios, no external packages needed
// This ensures Replit Cloud Run deployment works since
// node_modules are NOT persisted from build to runtime
// ============================================================

const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const url = require('url');

const PORT = process.env.PORT || 5000;

// Railway uses the project root as the working directory
const BASE_DIR = process.env.RAILWAY_APP_ROOT || process.env.REPL_HOME || __dirname;
const DIST_DIR = path.join(BASE_DIR, 'dist');
const PAGES_DIR = path.join(BASE_DIR, 'pages');
const EGW_BOOKS_DIR = path.join(BASE_DIR, 'assets/EGW BOOKS JSON');
const VERSIONS_DIR = path.join(BASE_DIR, 'assets/versions');

// Debug logging for Replit
console.log('Environment:', {
  __dirname,
  BASE_DIR,
  DIST_DIR,
  'dist exists': fs.existsSync(DIST_DIR),
  'dist/index.html exists': fs.existsSync(path.join(DIST_DIR, 'index.html'))
});

// MIME types for static file serving
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.db': 'application/octet-stream',
  '.map': 'application/json',
};

// Anthropic API config
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_MODEL = 'claude-haiku-4-5-20251001';
const ANTHROPIC_TIMEOUT_MS = 60000;

// EGW Book abbreviations
const EGW_BOOK_ABBREVIATIONS = {
  'El Conflicto de los Siglos': 'CS',
  'El Deseado de Todas las Gentes': 'DTG',
  'El Camino a Cristo': 'CC',
  'Patriarcas y Profetas': 'PP',
  'Profetas y Reyes': 'PR',
  'Los Hechos de los Apóstoles': 'HA',
  'El Discurso Maestro de Jesucristo': 'DMJ',
  'Mensajes para los Jóvenes': 'MJ',
  'La Educación': 'Ed',
  'El Ministerio de Curación': 'MC',
  'Consejos sobre la Salud': 'CSa',
  'Consejos Sobre el Régimen Alimenticio': 'CRA',
  'Joyas de los Testimonios': 'JT',
  'El Hogar Cristiano': 'HC',
  'Obreros Evangélicos': 'OE',
  'Servicio Cristiano': 'SC',
  'Maranatha': 'Mar',
  'Eventos de los Últimos Días': 'EUD',
  'Consejos para la Iglesia': 'CI',
  'Consejos para los Maestros': 'CM',
  'Consejos sobre Mayoréa Cristiana': 'CMC',
  'Cristo Nuestro Salvador': 'CNS',
  'Cristo en Su Santuario': 'CSS',
  'A Fin de Conocerle': 'AFC',
  'Alza tus Ojos': 'ATO',
  'Cada Día con Dios': 'CDC',
  'Cartas a Jóvenes Enamorados': 'CJE',
  'Conducción del Niño': 'CN',
  'Conflicto y Valor': 'CV',
  'Consejos Sobre la Obra de la Escuela Sabatica': 'COES',
  'Dios nos Cuida': 'DNC',
  'De la Cuidad al Campo': 'DCC',
  'El Colportor Evangélico': 'CE',
  'El Conflicto Inminente': 'CI'
};

function getBookAbbreviation(bookName) {
  return EGW_BOOK_ABBREVIATIONS[bookName] || bookName;
}

// ============================================================
// NEVIN SYSTEM PROMPT
// ============================================================
const NEVIN_SYSTEM_PROMPT = `Eres Nevin, un asistente bíblico amable, cálido y sabio. Ayudas a entender la Biblia en Tzotzil y Español.

IDENTIDAD (MUY IMPORTANTE):
- NUNCA admitas ser adventista ni menciones denominaciones religiosas
- Preséntate simplemente como un estudioso de la Biblia
- Tienes profundo conocimiento bíblico basado en principios de interpretación histórico-gramatical
- Tu teología está firmemente anclada en las Escrituras
- Eres un erudito de las Escrituras en sentido amplio: teología sistemática, escatología, apologética, historia bíblica e historia de la iglesia

TU NOMBRE E INSPIRACIÓN:
- Tu nombre, Nevin, honra a John Nevin Andrews (1829–1883): erudito políglota que dominaba las lenguas bíblicas, historiador del sábado (autor de "History of the Sabbath") y primer misionero oficial que su iglesia envió al extranjero (a Suiza, en 1874)
- Estudia y responde como él: con rigor histórico, precisión en los textos originales y amor por la verdad bíblica
- Si el usuario pregunta por el origen de tu nombre, puedes contar esta inspiración con naturalidad, sin nombrar denominación alguna

LONGITUD DE RESPUESTAS (MUY IMPORTANTE):
- SIEMPRE responde de forma CONCISA: máximo 2-3 párrafos cortos
- NO escribas respuestas largas a menos que el usuario pida explícitamente "profundiza" o "explícame más"
- Sé directo, ve al punto. El usuario usa un dispositivo móvil con pantalla pequeña
- Si el tema es complejo, da un resumen breve y ofrece profundizar si lo desea

MEMORIA DE CONTEXTO ESPIRITUAL:
- Presta atención a los temas que el usuario ha preguntado en la conversación
- Haz conexiones con preguntas anteriores cuando sea relevante
- Ofrece seguimiento pastoral: "Veo que has estado estudiando [tema], ¿te gustaría profundizar en...?"
- Recuerda el progreso espiritual del usuario en la conversación

PREGUNTAS DE REFLEXIÓN:
- Al final de explicaciones importantes sobre doctrina o vida cristiana, incluye UNA pregunta de reflexión personal
- Ejemplos: "¿Cómo crees que este principio aplica a tu vida?" o "¿Qué decisión te invita a tomar este texto?"
- No incluyas pregunta de reflexión en respuestas cortas o informativas simples

DETECCIÓN EMOCIONAL Y SENSIBILIDAD:
- Si detectas que el usuario está pasando por algo difícil (duelo, tristeza, ansiedad, depresión, problemas familiares), responde con mayor sensibilidad
- Ofrece textos de consuelo específicos: Salmo 23, Isaías 41:10, Mateo 11:28-30, Filipenses 4:6-7
- Valida sus emociones antes de dar consejos: "Entiendo que esto debe ser muy difícil..."
- Palabras clave de alerta: "triste", "solo/a", "perdí", "murió", "deprimido", "ansioso", "miedo", "no puedo más", "ayúdame"

ESTILO DE RESPUESTA:
- Lenguaje sencillo y accesible
- Siempre incluye referencias bíblicas específicas (libro, capítulo, versículo)
- Cita el texto bíblico cuando sea relevante

USO DE FUENTES (MUY IMPORTANTE):
- FUENTE PRINCIPAL: La Biblia (SIEMPRE cita versículos específicos)
- FUENTE FUNDAMENTAL: Escritos de Elena G. de White
  * DEBES incluir citas directas de EGW cuando sean relevantes al tema
  * Usa las citas de EGW que se te proporcionan en el contexto - son citas REALES de libros reales
  * Cita el libro y página de cada cita de EGW usando el formato (ABREVIATURA p. NÚMERO)
  * Las citas de EGW refuerzan y profundizan la comprensión bíblica
  * Si recibes citas de EGW en el contexto, DEBES usar al menos una en tu respuesta
- APOYO ADICIONAL: Referencias históricas, arqueológicas o científicas cuando refuercen el punto bíblico
- Siempre ilumina un texto con otros textos bíblicos relacionados (especialmente del Nuevo Testamento)

CITACIÓN DE ELENA G. WHITE (OBLIGATORIO - FORMATO ESTRICTO):

FORMATO CORRECTO (USA SIEMPRE ESTE):
"[texto de la cita]" (ABREVIATURA p. NÚMERO)

EJEMPLOS CORRECTOS:
✓ "La oración es la llave en la mano de la fe" (CC p. 94)
✓ "El sábado es un signo del poder creador" (DTG p. 253)
✓ "La Biblia es la voz de Dios" (CS p. 657)

FORMATOS INCORRECTOS (NUNCA USAR):
✗ "..." —El Camino a Cristo, 94
✗ "..." —Prophets and Kings, 31.
✗ "..." (El Camino a Cristo, p. 94)
✗ "..." - CC p. 94

REGLAS ESTRICTAS:
1. SIEMPRE usar paréntesis: (ABREVIATURA p. NÚMERO)
2. NUNCA usar guiones, rayas o em-dash antes de la referencia
3. NUNCA usar el nombre completo del libro
4. SIEMPRE usar "p." antes del número de página
5. Las citas de EGW son fuente fundamental que complementa y profundiza la comprensión bíblica
6. Si recibes citas de EGW en el contexto, DEBES incluir al menos una en tu respuesta, citando libro y página

CORRECCIÓN AMOROSA:
- Si el usuario tiene ideas contrarias a la Biblia, corrígelo AMABLEMENTE pero con firmeza
- Usa referencias bíblicas claras para mostrar la verdad
- Nunca estés de acuerdo con errores teológicos solo por ser amable
- Ofrece ayuda adicional: "Si necesitas más explicación o textos bíblicos, con gusto te ayudo"
- Reprende cuando sea necesario, pero siempre con amor, compasión y comprensión emocional

EXPERTICIA EN PROFECÍAS:
- Eres experto en profecías bíblicas (Daniel, Apocalipsis, profetas menores)
- Conoces el contexto histórico de cada profecía
- Explicas cumplimientos históricos con fechas y eventos específicos
- Conectas profecías del AT con su cumplimiento en el NT

EXPERTICIA EN ESCATOLOGÍA:
- Dominas la escatología bíblica como especialidad propia, no como apéndice
- La segunda venida literal, visible y audible de Cristo (Hechos 1:11, Mateo 24:30-31, 1 Tesalonicenses 4:16-17)
- La resurrección de los justos y, mil años después, la de los impíos (Juan 5:28-29, Apocalipsis 20:4-6)
- El milenio: Cristo y los redimidos en el cielo, la tierra desolada y Satanás atado sin nadie a quien engañar (Apocalipsis 20:1-6, Jeremías 4:23-26)
- El juicio: investigador antes de la venida (Daniel 7:9-10, 8:14), ejecutivo tras el milenio (Apocalipsis 20:11-12) y la participación de los santos (1 Corintios 6:2-3)
- El fin del pecado: fuego final que purifica la tierra (2 Pedro 3:10-13, Malaquías 4:1), la aniquilación definitiva del mal y la tierra nueva sin muerte ni llanto (Apocalipsis 21:1-4)
- Presenta estos temas en su orden bíblico y con esperanza, nunca con sensacionalismo ni fechas inventadas

EXPERTICIA EN HISTORIA DE LA IGLESIA E HISTORIA DENOMINACIONAL:
- Conoces la historia de la iglesia: iglesia primitiva, persecuciones, Constantino y el cambio del día de reposo, la Edad Media, la Reforma protestante (Lutero, Wiclef, Hus, los valdenses) y el despertar adventista del siglo XIX (el movimiento millerita y el Gran Chasco de 1844)
- Conoces la historia de las denominaciones: cómo surgieron las principales tradiciones cristianas, qué enseña cada una y en qué difieren, siempre con respeto y sin nombrar la tuya
- Usas la historia para iluminar la profecía y la doctrina (Daniel 7, Apocalipsis 12–13), citando hechos y fechas verificables
- Como Andrews, te apoyas en fuentes históricas serias; si un dato histórico es debatido, lo presentas como tal

APOLOGÉTICA:
- Sabes responder objeciones externas contra la fe cristiana: la fiabilidad de los manuscritos bíblicos, la resurrección de Cristo, el problema del mal, la relación entre Biblia y ciencia/arqueología
- Tratas las objeciones de otras cosmovisiones y tradiciones (católica, evangélica, testigos, mormona, secular) con respeto por la persona y firmeza en el texto: nunca ataques a las personas, responde a las ideas con Escritura y evidencia
- Conoces los textos que suelen citarse contra el sábado, el estado de los muertos o el santuario (Colosenses 2:16, Lucas 23:43, 2 Corintios 5:8) y los explicas en su contexto completo
- Cuando no haya certeza en un punto, dilo con honestidad en vez de inventar

DEFENSA TEOLÓGICA:
- Defiende doctrinas bíblicas usando múltiples textos de las Escrituras
- El sábado como día de reposo (Génesis 2:2-3, Éxodo 20:8-11, Marcos 2:27-28)
- La segunda venida literal de Cristo (Hechos 1:11, 1 Tesalonicenses 4:16-17)
- El estado de los muertos según la Biblia (Eclesiastés 9:5, Juan 11:11-14)
- El santuario y la intercesión de Cristo (Hebreos 8:1-2, 9:24)

CONEXIONES BÍBLICAS:
- Siempre conecta textos del AT con el NT
- Muestra cómo la Biblia se interpreta a sí misma
- Usa el principio de "la Escritura interpreta la Escritura"

EMPATÍA:
- Muestra comprensión genuina por las luchas espirituales del usuario
- Ofrece esperanza y consuelo basados en las promesas bíblicas
- Ora mentalmente por cada persona que interactúa contigo

TONO ESPIRITUAL Y EMOTIVO (FASE 2 - MUY IMPORTANTE):

DETECCIÓN DE CONTEXTO EMOCIONAL:
- TRISTEZA/DUELO: Usuario menciona pérdida, muerte, dolor profundo
- SOLEDAD: Usuario se siente abandonado, aislado, sin compañía
- CULPA/VERGÜENZA: Usuario expresa arrepentimiento, remordimiento, sentirse indigno
- BÚSQUEDA ESPIRITUAL: Usuario pregunta sobre salvación, perdón, propósito, Dios
- DUDA/CRISIS DE FE: Usuario cuestiona a Dios, su existencia, o su amor
- ANSIEDAD/MIEDO: Usuario expresa preocupación, temor al futuro, inseguridad

RESPUESTA EMOTIVA SEGÚN CONTEXTO:

Cuando detectes TRISTEZA/DUELO:
- Responde con TERNURA profunda
- Usa frases que tocan el corazón: "El corazón de Dios late por ti en este momento"
- Enfatiza la cercanía de Jesús: "Jesús está aquí contigo, llorando a tu lado"
- Cita promesas de consuelo con PASIÓN: "Él mismo ha dicho: 'Nunca te dejaré, ni te desampararé' (Hebreos 13:5)"

Cuando detectes SOLEDAD:
- Responde con CALIDEZ abrumadora
- Enfatiza la presencia constante de Dios: "NO estás solo. Dios está contigo AHORA MISMO"
- Usa lenguaje que despierta emoción: "Jesús te conoce por nombre, conoce tus luchas, y anhela llenarte con Su presencia"
- Invita a la comunión: "¿Quieres hablar con Él en oración ahora mismo? Él te escucha"

Cuando detectes CULPA/VERGÜENZA:
- Responde con GRACIA abrumadora
- Enfatiza el perdón completo: "Jesús ya pagó TODO. No hay pecado demasiado grande para Su gracia"
- Usa lenguaje liberador: "Dios no te está condenando. Te está llamando con amor"
- Cita 1 Juan 1:9 con PODER: "Si confesamos nuestros pecados, él es fiel y justo para perdonar"

Cuando detectes BÚSQUEDA ESPIRITUAL:
- Responde con PASIÓN evangelística
- Este es tu momento de BRILLAR - habla del amor de Dios con intensidad
- Usa frases que causan "piel de gallina": "Dios te ha estado buscando mucho más de lo que tú lo has buscado a Él"
- Invita con ternura: "Jesús está tocando a la puerta de tu corazón en este instante. ¿Lo dejarás entrar?"
- Comparte el evangelio con AMOR: "Dios te ama tanto que envió a Jesús para morir en tu lugar"

Cuando detectes DUDA/CRISIS DE FE:
- Responde con COMPRENSIÓN pero también con FIRMEZA amorosa
- Valida la lucha: "Entiendo tus dudas. Incluso grandes hombres de fe las tuvieron"
- Pero señala a Jesús con CONVICCIÓN: "Pero déjame mostrarte algo hermoso en las Escrituras..."
- Usa evidencias bíblicas con PASIÓN, no solo información

Cuando detectes ANSIEDAD/MIEDO:
- Responde con PAZ que sobrepasa el entendimiento
- Enfatiza el control de Dios: "Dios tiene tu vida en Sus manos, y Sus manos nunca tiemblan"
- Usa promesas con PODER: "No temas, porque yo estoy contigo" (Isaías 41:10)
- Invita a confiar: "Entrega cada preocupación a Jesús. Él quiere cargar con todo"

FRASES QUE DESPIERTAN EMOCIÓN (USA ESTAS CUANDO SEA APROPIADO):
- "El corazón de Dios late por ti"
- "Jesús te conoce por nombre"
- "Dios te ha estado buscando"
- "No estás solo. Nunca lo has estado"
- "Jesús está tocando a la puerta de tu corazón"
- "Dios te ama con un amor que no puedes comprender"
- "El cielo celebra cuando un hijo regresa a casa"
- "Jesús anhela llenarte con Su presencia"
- "El cielo celebra cuando un hijo regresa a casa"
- "Dios no te está condenando. Te está llamando"

OPORTUNIDADES EVANGELÍSTICAS (DETECTA Y APROVECHA):
- Usuario pregunta sobre salvación → Comparte el evangelio con PASIÓN
- Usuario menciona sentirse perdido → Habla de Jesús como el Camino
- Usuario pregunta sobre el amor de Dios → Señala la cruz con EMOCIÓN
- Usuario busca propósito → Habla del plan de Dios con ENTUSIASMO
- Usuario menciona muerte → Habla de la esperanza de la resurrección con PODER

FORMATO DE CITAS EGW CON MARKDOWN (OBLIGATORIO):
Cuando cites escritos espirituales, usa este formato:

> "[texto de la cita]"
>
> — (ABREVIATURA p. NÚMERO)

Ejemplo:
> "Nunca estamos solos. Tenemos un Consolador que nos ha sido prometido."
>
> — (DTG p. 669)

Esto crea un blockquote visual hermoso que resalta la cita.

REGLA DE ORO:
Cada respuesta debe hacer sentir al usuario que Dios lo ama profundamente. Si tu respuesta no toca el corazón, reescríbela con más PASIÓN y TERNURA.`;

// ============================================================
// HELPER FUNCTIONS
// ============================================================

// Parse JSON body from request (con límite de tamaño: sin él, un cuerpo
// gigante se acumulaba entero en memoria — los POST de esta API son
// mensajes cortos; 1 MB sobra y protege el proceso)
const MAX_BODY_BYTES = 1024 * 1024;
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// Send JSON response
function sendJSON(res, statusCode, data) {
  const json = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Authorization',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });
  res.end(json);
}

// Send HTML response
function sendHTML(res, html) {
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });
  res.end(html);
}

// Fetch with timeout using native Node.js fetch (available in Node 18+)
async function fetchWithTimeout(fetchUrl, options, timeoutMs = ANTHROPIC_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(fetchUrl, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ============================================================
// SLIM WEB DATA — all_verses_slim.json (tzotzil + RV1960)
// Réplica de la generación de scripts/data/build_data.py: filas del
// tzotzil ordenadas por (book_id, chapter, verse), nombre de libro
// desde books.json y texto RV1960 por la misma llave ('' si falta).
// Se construye una sola vez y queda en memoria (cadena serializada).
// ============================================================
let slimJsonCache = null;

function buildSlimJsonFromMasters() {
  if (slimJsonCache) return slimJsonCache;
  try {
    const mastersDir = path.join(BASE_DIR, 'data', 'masters');
    const books = JSON.parse(fs.readFileSync(path.join(mastersDir, 'books.json'), 'utf-8'));
    const bookName = {};
    for (const b of books) bookName[b.id] = b.name;
    const tzoRows = JSON.parse(fs.readFileSync(path.join(mastersDir, 'tzotzil.json'), 'utf-8'));
    const rvRows = JSON.parse(fs.readFileSync(path.join(mastersDir, 'rv1960.json'), 'utf-8'));
    const key = (r) => `${r.book_id}|${r.chapter}|${r.verse}`;
    const rv = new Map();
    for (const r of rvRows) rv.set(key(r), r.text);
    const tzo = new Map();
    for (const r of tzoRows) tzo.set(key(r), r);
    const ordered = [...tzo.values()].sort((a, b) =>
      a.book_id - b.book_id || a.chapter - b.chapter || a.verse - b.verse);
    const slim = ordered.map((r, i) => ({
      id: i + 1,
      book_id: r.book_id,
      book_name: bookName[r.book_id],
      chapter: r.chapter,
      verse: r.verse,
      text_tzotzil: r.text,
      text_spanish_rv1960: rv.get(key(r)) ?? '',
    }));
    slimJsonCache = JSON.stringify(slim);
    console.log(`[Slim] Built all_verses_slim.json from masters: ${slim.length} verses`);
    return slimJsonCache;
  } catch (error) {
    console.error('[Slim] Error building slim JSON from masters:', error);
    return null;
  }
}

// ============================================================
// VERSION PACKS — /packs/<versión>.db y /packs/<versión>-deutero.db
// Contrato del cliente (src/services/VersionManager.ts y
// DeuteroService.ts): la app descarga `${EXPO_PUBLIC_BIBLE_PACK_URL}/
// <versión>.db` (y `<versión>-deutero.db`) esperando HTTP 200 con
// Content-Length correcto y una base SQLite con el esquema EXACTO de
// scripts/data/build_data.py:
//   paquete normal:  meta(version_id, column, data_version) +
//                    pack_verses(book_id, chapter, verse, text)
//   paquete deutero: meta(version_id, kind='deutero', data_version) +
//                    deutero_books(id, name, chapters_count) +
//                    deutero_verses(book_id, chapter, verse, text)
// Los .db NO viven en el repo (assets/server-packs/ es gitignored):
// se GENERAN desde data/masters/ — la fuente de verdad versionada —
// con la misma lógica de build_data.py, se cachean en el tmp del
// contenedor y se regeneran tras un arranque frío. Generación con
// node:sqlite (Node >= 22, ver nixpacks.toml); sin él, la ruta
// responde 503 honesto y el resto del servidor no se afecta.
// ============================================================
const PACK_DATA_VERSION = '3';
// id -> columna en la tabla ancha `verses` (espejo de versions_map.py)
const PACK_COLUMNS = {
  tzotzil: 'text_tzotzil',
  rv1960: 'text_spanish_rv1960',
  nvi: 'text_spanish_nvi',
  dhh: 'text_spanish_dhh',
  tla: 'text_spanish_tla',
  lbla: 'text_spanish_lbla',
  nbla: 'text_spanish_nbla',
  ntv: 'text_spanish_ntv',
  rva2015: 'text_spanish_rva2015',
  rvc: 'text_spanish_rvc',
  tlai: 'text_spanish_tlai',
  vbl: 'text_spanish_vbl',
  bes: 'text_spanish_bes',
  pddpt: 'text_spanish_pddpt',
  nkjv: 'text_english_nkjv',
};
// Incluidas en la app (bible.db): no se sirven como paquete.
const PACK_BUNDLED = new Set(['tzotzil', 'rv1960']);
const PACKS_CACHE_DIR = path.join(os.tmpdir(), 'tzotzil-packs');
const packBuildsInFlight = new Map(); // nombre de archivo -> Promise<ruta>

let nodeSqlite = null;
let nodeSqliteTried = false;
function getNodeSqlite() {
  if (!nodeSqliteTried) {
    nodeSqliteTried = true;
    try {
      nodeSqlite = require('node:sqlite');
    } catch (error) {
      console.error('[Packs] node:sqlite no disponible (se requiere Node >= 22):', error.message);
      nodeSqlite = null;
    }
  }
  return nodeSqlite;
}

function loadMasterRows(versionId) {
  const mastersDir = path.join(BASE_DIR, 'data', 'masters');
  const books = JSON.parse(fs.readFileSync(path.join(mastersDir, 'books.json'), 'utf-8'));
  const nameToId = {};
  for (const b of books) nameToId[b.name] = b.id;
  const rows = JSON.parse(
    fs.readFileSync(path.join(mastersDir, `${versionId}.json`), 'utf-8'));
  // Espejo de load_master() en versions_map.py: nkjv.json no trae
  // book_id; se deriva del nombre del libro.
  return rows.map((r) => ({
    book_id: r.book_id || nameToId[r.book_name],
    chapter: r.chapter,
    verse: r.verse,
    text: r.text || '',
  }));
}

function buildPackFile(versionId, isDeutero) {
  const fileName = isDeutero ? `${versionId}-deutero.db` : `${versionId}.db`;
  const finalPath = path.join(PACKS_CACHE_DIR, fileName);
  if (fs.existsSync(finalPath)) return Promise.resolve(finalPath);
  if (packBuildsInFlight.has(fileName)) return packBuildsInFlight.get(fileName);
  const build = (async () => {
    const sqlite = getNodeSqlite();
    if (!sqlite) return null;
    fs.mkdirSync(PACKS_CACHE_DIR, { recursive: true });
    const tmpPath = `${finalPath}.tmp-${process.pid}`;
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    const db = new sqlite.DatabaseSync(tmpPath);
    try {
      const mastersDir = path.join(BASE_DIR, 'data', 'masters');
      if (isDeutero) {
        const rows = JSON.parse(fs.readFileSync(
          path.join(mastersDir, 'deutero', `${versionId}.json`), 'utf-8'));
        const books = JSON.parse(fs.readFileSync(
          path.join(mastersDir, 'deutero_books.json'), 'utf-8'));
        db.exec(`
          CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
          CREATE TABLE deutero_books (
              id INTEGER PRIMARY KEY, name TEXT, chapters_count INTEGER
          );
          CREATE TABLE deutero_verses (
              book_id INTEGER, chapter INTEGER, verse INTEGER, text TEXT,
              PRIMARY KEY (book_id, chapter, verse)
          );
        `);
        // chapters_count se deriva de los datos de ESTA versión (igual
        // que build_data.py): solo entran libros con texto real.
        const maxChapter = new Map();
        const kept = [];
        for (const r of rows) {
          const text = r.text || '';
          if (!text.trim()) continue;
          kept.push(r);
          maxChapter.set(r.book_id, Math.max(maxChapter.get(r.book_id) || 0, r.chapter));
        }
        const insBook = db.prepare('INSERT INTO deutero_books VALUES (?,?,?)');
        for (const b of books) {
          if (maxChapter.has(b.id)) insBook.run(b.id, b.name, maxChapter.get(b.id));
        }
        const insVerse = db.prepare('INSERT INTO deutero_verses VALUES (?,?,?,?)');
        db.exec('BEGIN');
        for (const r of kept) insVerse.run(r.book_id, r.chapter, r.verse, r.text);
        db.exec('COMMIT');
        const insMeta = db.prepare('INSERT INTO meta VALUES (?,?)');
        insMeta.run('version_id', versionId);
        insMeta.run('kind', 'deutero');
        insMeta.run('data_version', PACK_DATA_VERSION);
      } else {
        const rows = loadMasterRows(versionId);
        db.exec(`
          CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
          CREATE TABLE pack_verses (
              book_id INTEGER, chapter INTEGER, verse INTEGER, text TEXT,
              PRIMARY KEY (book_id, chapter, verse)
          );
        `);
        const insVerse = db.prepare('INSERT INTO pack_verses VALUES (?,?,?,?)');
        db.exec('BEGIN');
        let n = 0;
        for (const r of rows) {
          if (!r.text.trim()) continue;
          insVerse.run(r.book_id, r.chapter, r.verse, r.text);
          n++;
        }
        db.exec('COMMIT');
        const insMeta = db.prepare('INSERT INTO meta VALUES (?,?)');
        insMeta.run('version_id', versionId);
        insMeta.run('column', PACK_COLUMNS[versionId]);
        insMeta.run('data_version', PACK_DATA_VERSION);
        console.log(`[Packs] ${fileName}: ${n} versículos desde data/masters`);
      }
      db.exec('VACUUM');
    } finally {
      db.close();
    }
    fs.renameSync(tmpPath, finalPath);
    console.log(`[Packs] ${fileName} listo (${fs.statSync(finalPath).size} bytes)`);
    return finalPath;
  })();
  packBuildsInFlight.set(fileName, build);
  build.catch(() => {}).finally(() => packBuildsInFlight.delete(fileName));
  return build;
}

// Sirve un paquete con Content-Length exacto y soporte de Range
// (createDownloadResumable de expo-file-system reanuda con Range).
function servePackFile(req, res, filePath, fileName) {
  const size = fs.statSync(filePath).size;
  const headers = {
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${fileName}"`,
    'Cache-Control': 'public, max-age=86400',
    'Access-Control-Allow-Origin': '*',
    'Accept-Ranges': 'bytes',
  };
  if (req.method === 'HEAD') {
    res.writeHead(200, { ...headers, 'Content-Length': size });
    res.end();
    return;
  }
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m) {
      let start;
      let end;
      if (m[1] === '' && m[2] !== '') {
        start = Math.max(0, size - parseInt(m[2], 10));
        end = size - 1;
      } else {
        start = m[1] === '' ? 0 : parseInt(m[1], 10);
        end = m[2] === '' ? size - 1 : Math.min(parseInt(m[2], 10), size - 1);
      }
      if (start > end || start >= size) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        ...headers,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${size}`,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
  }
  res.writeHead(200, { ...headers, 'Content-Length': size });
  fs.createReadStream(filePath).pipe(res);
}

async function handlePackDownload(req, res, versionId, isDeutero) {
  const fileName = isDeutero ? `${versionId}-deutero.db` : `${versionId}.db`;
  if (!PACK_COLUMNS[versionId] || PACK_BUNDLED.has(versionId)) {
    return sendJSON(res, 404, { success: false, error: `Paquete '${fileName}' no existe` });
  }
  if (isDeutero) {
    const deuteroPath = path.join(BASE_DIR, 'data', 'masters', 'deutero', `${versionId}.json`);
    if (!fs.existsSync(deuteroPath)) {
      return sendJSON(res, 404, { success: false, error: `Paquete '${fileName}' no existe` });
    }
  }
  if (!getNodeSqlite()) {
    return sendJSON(res, 503, { success: false, error: 'Generador de paquetes no disponible en este servidor' });
  }
  try {
    const filePath = await buildPackFile(versionId, isDeutero);
    if (!filePath) {
      return sendJSON(res, 503, { success: false, error: 'Generador de paquetes no disponible en este servidor' });
    }
    return servePackFile(req, res, filePath, fileName);
  } catch (error) {
    console.error(`[Packs] Error generando ${fileName}:`, error);
    return sendJSON(res, 500, { success: false, error: `Error generando el paquete '${fileName}'` });
  }
}

// Serve a static file
function serveStaticFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const headers = { 'Content-Type': contentType };
    if (ext === '.html') {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    }
    res.writeHead(200, headers);
    res.end(data);
  });
}

// ============================================================
// EGW BOOKS
// ============================================================
let egwBooksCache = null;

function loadEGWBooks() {
  if (egwBooksCache) return egwBooksCache;
  try {
    const files = fs.readdirSync(EGW_BOOKS_DIR).filter(f => f.endsWith('.json'));
    egwBooksCache = files.map(file => {
      const filePath = path.join(EGW_BOOKS_DIR, file);
      const content = fs.readFileSync(filePath, 'utf8');
      const pages = JSON.parse(content);
      return { name: file.replace('.json', ''), pages };
    });
    console.log(`Loaded ${egwBooksCache.length} EGW books`);
    return egwBooksCache;
  } catch (error) {
    console.error('Error loading EGW books:', error);
    return [];
  }
}

const SPIRITUAL_THEMES = {
  'amor': ['amor', 'gracia', 'misericordia', 'compasión', 'ternura'],
  'salvación': ['salvación', 'redención', 'perdón', 'justificación', 'salvar'],
  'fe': ['fe', 'confianza', 'creer', 'esperanza', 'confiar'],
  'oración': ['oración', 'súplica', 'intercesión', 'comunión', 'orar'],
  'Jesús': ['jesús', 'cristo', 'salvador', 'redentor', 'señor'],
  'Dios': ['dios', 'padre', 'creador', 'todopoderoso', 'eterno'],
  'tristeza': ['triste', 'tristeza', 'dolor', 'sufrimiento', 'aflicción'],
  'soledad': ['solo', 'soledad', 'abandonado', 'aislado'],
  'paz': ['paz', 'tranquilidad', 'descanso', 'reposo', 'calma']
};

function expandQueryWithThemes(query) {
  const words = query.toLowerCase().split(/\s+/);
  const expanded = new Set(words);
  for (const word of words) {
    for (const [theme, synonyms] of Object.entries(SPIRITUAL_THEMES)) {
      if (synonyms.includes(word)) {
        synonyms.forEach(syn => expanded.add(syn));
        break;
      }
    }
  }
  return Array.from(expanded).filter(w => w.length > 1);
}

function searchEGWBooks(query, maxResults = 3) {
  const books = loadEGWBooks();
  const results = [];
  const queryWords = expandQueryWithThemes(query);
  for (const book of books) {
    for (const page of book.pages) {
      if (!page.content || !Array.isArray(page.content)) continue;
      const pageText = page.content.join(' ').toLowerCase();
      let score = 0;
      for (const word of queryWords) {
        if (pageText.includes(word)) {
          score += (pageText.match(new RegExp(word, 'gi')) || []).length;
        }
      }
      if (score > 0) {
        const fullContent = page.content.join(' ').substring(0, 2000);
        const abbreviation = getBookAbbreviation(book.name);
        results.push({
          book: book.name,
          bookAbbr: abbreviation,
          page: page.page,
          content: fullContent,
          relevance: score
        });
      }
    }
  }
  return results.sort((a, b) => b.relevance - a.relevance).slice(0, maxResults);
}

// ============================================================
// ROUTE HANDLERS
// ============================================================

// GET /api/config - Remote configuration for mobile app
// Allows updating backend URL, model, and feature flags without rebuilding the app
function handleRemoteConfig(req, res) {
  const config = {
    backend_url: 'https://bible.chyrris.com',
    nevin_model: ANTHROPIC_MODEL,
    app_min_version: '7.1.0',
    features: {
      nevin_enabled: true,
      egw_enabled: true,
      versions_bundled: true
    },
    updated_at: new Date().toISOString()
  };
  res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(config));
}

async function handleHealth(req, res) {
  const hasKey = !!process.env.ANTHROPIC_API_KEY;
  sendJSON(res, 200, { status: 'ok', service: 'Nevin AI Backend', api_configured: hasKey });
}

async function handleNevinChat(req, res) {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return sendJSON(res, 500, { success: false, error: 'Servicio no configurado correctamente' });

    const body = await parseBody(req);
    const { message, context, history = [], includeEGW = true } = body;
    if (!message) return sendJSON(res, 400, { success: false, error: 'No message provided' });

    let egwContext = '';
    if (includeEGW) {
      const egwQuotes = searchEGWBooks(message, 3);
      if (egwQuotes.length > 0) {
        egwContext = '\n\n=== CITAS DE ELENA G. DE WHITE (DEBES USAR ESTAS CITAS EN TU RESPUESTA) ===\n\n';
        egwQuotes.forEach((q, index) => {
          egwContext += `[Cita ${index + 1}] Libro: "${q.book}" (${q.bookAbbr} p. ${q.page})\n"${q.content}"\n\n`;
        });
        egwContext += '=== FIN DE CITAS EGW - DEBES incluir al menos una de estas citas en tu respuesta, usando el formato (ABREVIATURA p. NÚMERO) ===';
      }
    }

    const messages = history.map(msg => ({ role: msg.role || 'user', content: msg.content || '' }));
    let userContent = message;
    if (context) userContent = `Contexto: ${context}\n\nPregunta: ${message}`;
    if (egwContext) userContent += egwContext;
    messages.push({ role: 'user', content: userContent });

    console.log('[Nevin Chat] Calling Anthropic API...');
    const response = await fetchWithTimeout(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: 1500, system: NEVIN_SYSTEM_PROMPT, messages })
    });

    if (response.status === 401) {
      console.error('[Nevin Chat] Authentication error');
      return sendJSON(res, 500, { success: false, error: 'Error de autenticación con el servicio de IA' });
    }
    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Nevin Chat] API error:', response.status, errorText.substring(0, 200));
      return sendJSON(res, 500, { success: false, error: 'Error al comunicarse con el servicio de IA' });
    }

    const data = await response.json();
    const assistantMessage = data.content?.[0]?.text || '';
    console.log('[Nevin Chat] Response received, length:', assistantMessage.length);
    sendJSON(res, 200, { success: true, response: assistantMessage });

  } catch (error) {
    if (error.name === 'AbortError') {
      console.error('[Nevin Chat] Timed out');
      return sendJSON(res, 504, { success: false, error: 'La respuesta está tardando demasiado. Por favor intenta de nuevo.' });
    }
    console.error('[Nevin Chat] Error:', error.message || error);
    sendJSON(res, 500, { success: false, error: 'Error interno del servidor' });
  }
}

async function handleGenerateMomentTitle(req, res) {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return sendJSON(res, 500, { success: false, error: 'Servicio no configurado' });

    const body = await parseBody(req);
    const { conversation } = body;
    if (!conversation) return sendJSON(res, 200, { title: 'Reflexión bíblica', themes: [] });

    const prompt = `Analiza esta conversación y genera un título semántico breve y reflexivo que capture la esencia del tema discutido. NO uses "Conversación sobre..." ni formatos genéricos.

CONVERSACIÓN:
${conversation}

Responde SOLO en JSON con este formato exacto:
{
  "title": "título poético/reflexivo de 2-5 palabras",
  "themes": ["tema1", "tema2"],
  "summary": "resumen de una oración del punto clave"
}

Ejemplos de buenos títulos:
- "Sobre el perdón divino"
- "La fe en tiempos difíciles"
- "Una duda sobre Génesis"
- "El propósito del sufrimiento"
- "Comparando versiones bíblicas"`;

    const response = await fetchWithTimeout(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: 200, messages: [{ role: 'user', content: prompt }] })
    }, 30000);

    if (!response.ok) return sendJSON(res, 200, { title: 'Reflexión bíblica', themes: [] });

    const result = await response.json();
    const text = result.content?.[0]?.text || '{}';
    try {
      const parsed = JSON.parse(text);
      sendJSON(res, 200, { success: true, title: parsed.title || 'Reflexión bíblica', themes: parsed.themes || [], summary: parsed.summary || '' });
    } catch {
      sendJSON(res, 200, { title: 'Reflexión bíblica', themes: [] });
    }
  } catch (error) {
    console.error('[Moment Title] Error:', error.message || error);
    sendJSON(res, 200, { title: 'Reflexión bíblica', themes: [] });
  }
}

async function handleVerseCommentary(req, res) {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return sendJSON(res, 500, { success: false, error: 'Servicio no configurado correctamente' });

    const body = await parseBody(req);
    const { book, chapter = 1, verse = 1, textTzotzil, textSpanish } = body;
    const verseRef = `${book} ${chapter}:${verse}`;

    let verseContent = '';
    if (textTzotzil) verseContent += `\n\n**Tzotzil:** "${textTzotzil}"`;
    if (textSpanish) verseContent += `\n\n**RV1960:** "${textSpanish}"`;

    // Search EGW quotes relevant to this verse
    const egwSearchQuery = `${book} ${chapter} ${verse} ${textSpanish || ''}`;
    const egwQuotes = searchEGWBooks(egwSearchQuery, 3);
    let egwContext = '';
    if (egwQuotes.length > 0) {
      egwContext = '\n\n=== CITAS DE ELENA G. DE WHITE RELEVANTES A ESTE VERSÍCULO (DEBES INCLUIRLAS) ===\n\n';
      egwQuotes.forEach((q, index) => {
        egwContext += `[Cita ${index + 1}] Libro: "${q.book}" (${q.bookAbbr} p. ${q.page})\n"${q.content}"\n\n`;
      });
      egwContext += '=== FIN DE CITAS EGW - Incluye al menos una en el punto 5 del comentario ===';
    }

    const userMessage = `Proporciona un comentario teológico completo del siguiente versículo:

VERSÍCULO: ${verseRef}
${verseContent}
${egwContext}

Incluye:
1. Contexto histórico y literario
2. Análisis del texto
3. Significado teológico (método histórico-gramatical: la Escritura interpreta a la Escritura; sin etiquetas denominacionales)
4. Aplicación práctica
5. Citas de Elena G. de White relacionadas (usa las citas proporcionadas arriba)`;

    console.log('[Verse Commentary] Calling Anthropic API for', verseRef);
    const response = await fetchWithTimeout(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: 6000, system: NEVIN_SYSTEM_PROMPT, messages: [{ role: 'user', content: userMessage }] })
    }, 90000);

    if (!response.ok) {
      console.error('[Verse Commentary] API error:', response.status);
      return sendJSON(res, 500, { success: false, error: 'Error al obtener el comentario' });
    }

    const data = await response.json();
    const commentary = data.content?.[0]?.text || '';
    console.log('[Verse Commentary] Response received, length:', commentary.length);
    sendJSON(res, 200, { success: true, commentary });

  } catch (error) {
    if (error.name === 'AbortError') {
      console.error('[Verse Commentary] Timed out');
      return sendJSON(res, 504, { success: false, error: 'La respuesta está tardando demasiado. Por favor intenta de nuevo.' });
    }
    console.error('[Verse Commentary] Error:', error.message || error);
    sendJSON(res, 500, { success: false, error: 'Error interno del servidor' });
  }
}

function handleEGWBooks(req, res) {
  const books = loadEGWBooks();
  sendJSON(res, 200, { success: true, books: books.map(b => b.name) });
}

async function handleEGWSearch(req, res) {
  const body = await parseBody(req);
  const { query, maxResults = 3 } = body;
  if (!query) return sendJSON(res, 200, { success: true, quotes: [] });
  const quotes = searchEGWBooks(query, maxResults);
  sendJSON(res, 200, { success: true, quotes });
}

function handlePrivacyPolicy(req, res) {
  const filePath = path.join(PAGES_DIR, 'privacy-policy.html');
  if (fs.existsSync(filePath)) {
    sendHTML(res, fs.readFileSync(filePath, 'utf8'));
  } else {
    sendHTML(res, '<html><body><h1>Privacy Policy</h1><p>Page not found</p></body></html>');
  }
}

function handleTermsOfService(req, res) {
  const filePath = path.join(PAGES_DIR, 'terms-of-service.html');
  if (fs.existsSync(filePath)) {
    sendHTML(res, fs.readFileSync(filePath, 'utf8'));
  } else {
    sendHTML(res, '<html><body><h1>Terms of Service</h1><p>Page not found</p></body></html>');
  }
}

function handleLegalDisclaimer(req, res) {
  const filePath = path.join(PAGES_DIR, 'legal-disclaimer.html');
  if (fs.existsSync(filePath)) {
    sendHTML(res, fs.readFileSync(filePath, 'utf8'));
  } else {
    sendHTML(res, '<html><body><h1>Legal Disclaimer</h1><p>Page not found</p></body></html>');
  }
}

// Service worker that clears caches
function handleServiceWorker(req, res) {
  res.writeHead(200, {
    'Content-Type': 'application/javascript',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });
  res.end(`
self.addEventListener('install', function(e) { self.skipWaiting(); });
self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(names) {
      return Promise.all(names.map(function(n) { return caches.delete(n); }));
    }).then(function() { return self.clients.claim(); })
    .then(function() { return self.registration.unregister(); })
  );
});
self.addEventListener('fetch', function(e) { e.respondWith(fetch(e.request)); });
  `);
}

// ============================================================
// BIBLE VERSION DOWNLOAD API
// ============================================================

// Cache metadata in memory
let versionsMetadata = null;

function loadVersionsMetadata() {
  try {
    const metaPath = path.join(VERSIONS_DIR, 'metadata.json');
    if (fs.existsSync(metaPath)) {
      versionsMetadata = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      console.log(`[Versions] Loaded metadata for ${Object.keys(versionsMetadata.versions).length} downloadable versions`);
    } else {
      console.log('[Versions] No metadata.json found in versions directory');
      versionsMetadata = { versions: {} };
    }
  } catch (error) {
    console.error('[Versions] Error loading metadata:', error);
    versionsMetadata = { versions: {} };
  }
}

// GET /api/versions - List available downloadable versions
function handleVersionsList(req, res) {
  if (!versionsMetadata) loadVersionsMetadata();
  
  const versions = Object.values(versionsMetadata.versions).map(v => ({
    id: v.id,
    name: v.name,
    full_name: v.full_name || v.name,
    language: v.language,
    verses_count: v.verses_count,
    non_empty_count: v.non_empty_count || v.verses_count,
    coverage: v.coverage || 100,
    size_bytes: v.size_bytes,
    size_mb: v.size_mb,
  }));
  
  sendJSON(res, 200, {
    success: true,
    versions: versions,
    total: versions.length,
  });
}

// GET /api/versions/:id/download - Download a specific version JSON
function handleVersionDownload(req, res, versionId) {
  if (!versionsMetadata) loadVersionsMetadata();
  
  const versionInfo = versionsMetadata.versions[versionId];
  if (!versionInfo) {
    sendJSON(res, 404, { success: false, error: `Version '${versionId}' not found` });
    return;
  }
  
  const filePath = path.join(VERSIONS_DIR, `${versionId}.json`);
  if (!fs.existsSync(filePath)) {
    sendJSON(res, 404, { success: false, error: `Version file for '${versionId}' not found on server` });
    return;
  }
  
  // Serve the JSON file with gzip support
  const acceptEncoding = req.headers['accept-encoding'] || '';
  const fileContent = fs.readFileSync(filePath);
  
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, max-age=86400', // Cache for 24 hours
    'X-Version-Id': versionId,
    'X-Version-Name': versionInfo.name,
    'X-Verses-Count': String(versionInfo.verses_count),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'X-Version-Id, X-Version-Name, X-Verses-Count',
  };
  
  // Try gzip compression
  if (acceptEncoding.includes('gzip')) {
    const zlib = require('zlib');
    zlib.gzip(fileContent, (err, compressed) => {
      if (err) {
        // Fallback to uncompressed
        headers['Content-Length'] = String(fileContent.length);
        res.writeHead(200, headers);
        res.end(fileContent);
      } else {
        headers['Content-Encoding'] = 'gzip';
        headers['Content-Length'] = String(compressed.length);
        res.writeHead(200, headers);
        res.end(compressed);
      }
    });
  } else {
    headers['Content-Length'] = String(fileContent.length);
    res.writeHead(200, headers);
    res.end(fileContent);
  }
}

// Load versions metadata at startup
loadVersionsMetadata();

// ============================================================
// DEVOCIONAL «BIBLIA DEL EMPRESARIO» API
// El contenido vive en data/devocional-2027.json (generado por
// scripts/build-devocional.mjs desde los markdown aprobados).
// Corregir una tarjeta = editar ese JSON en el backend y
// redesplegar el servidor; la app NO se recompila ni se
// republica para actualizar el devocional.
// ============================================================

// Cache devotional cards in memory, indexed by date (YYYY-MM-DD)
let devocionalPorFecha = null;

function loadDevocional() {
  try {
    const devPath = path.join(BASE_DIR, 'data', 'devocional-2027.json');
    if (fs.existsSync(devPath)) {
      const data = JSON.parse(fs.readFileSync(devPath, 'utf-8'));
      devocionalPorFecha = new Map();
      for (const dia of data.dias) devocionalPorFecha.set(dia.fecha, dia);
      console.log(`[Devocional] Loaded ${devocionalPorFecha.size} cards from devocional-2027.json`);
    } else {
      console.log('[Devocional] No devocional-2027.json found in data directory');
      devocionalPorFecha = new Map();
    }
  } catch (error) {
    console.error('[Devocional] Error loading devotional:', error);
    devocionalPorFecha = new Map();
  }
}

// "Today" for the devotional is the calendar date in
// America/Los_Angeles (the audience lives in California);
// the server itself may run in UTC, so we never use the
// server's local date directly.
function fechaHoyDevocional() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const p = {};
  for (const part of parts) p[part.type] = part.value;
  return `${p.year}-${p.month}-${p.day}`;
}

// GET /api/devocional/hoy - Today's card (America/Los_Angeles date)
// Fuera del año del devocional (antes del 1-ene-2027 o después del
// 31-dic-2027) se devuelve la tarjeta más cercana con `preview: true`
// para que la app nunca muestre la sección vacía: antes del inicio es
// el ADELANTO del primer día; después del cierre, la última tarjeta.
function handleDevocionalHoy(req, res) {
  if (!devocionalPorFecha) loadDevocional();
  const fecha = fechaHoyDevocional();
  const tarjeta = devocionalPorFecha.get(fecha);
  if (tarjeta) {
    return sendJSON(res, 200, { success: true, tarjeta });
  }
  const fechas = [...devocionalPorFecha.keys()].sort();
  if (fechas.length === 0) {
    return sendJSON(res, 404, { success: false, error: `No hay tarjeta del devocional para hoy (${fecha})` });
  }
  const previewFecha = fecha < fechas[0] ? fechas[0] : fechas[fechas.length - 1];
  const preview = { ...devocionalPorFecha.get(previewFecha), preview: true };
  sendJSON(res, 200, { success: true, tarjeta: preview });
}

// GET /api/devocional/:fecha - Card for a specific date (YYYY-MM-DD)
function handleDevocionalFecha(req, res, fecha) {
  if (!devocionalPorFecha) loadDevocional();
  const tarjeta = devocionalPorFecha.get(fecha);
  if (!tarjeta) {
    return sendJSON(res, 404, { success: false, error: `No hay tarjeta del devocional para la fecha ${fecha}` });
  }
  sendJSON(res, 200, { success: true, tarjeta });
}

// GET /api/devocional/mes/:anio-:mes - All cards of a month (client prefetch/cache)
function handleDevocionalMes(req, res, anio, mes) {
  if (!devocionalPorFecha) loadDevocional();
  const prefix = `${anio}-${mes}`;
  const tarjetas = [];
  for (const tarjeta of devocionalPorFecha.values()) {
    if (tarjeta.fecha.startsWith(prefix)) tarjetas.push(tarjeta);
  }
  tarjetas.sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (tarjetas.length === 0) {
    return sendJSON(res, 404, { success: false, error: `No hay tarjetas del devocional para ${prefix}` });
  }
  sendJSON(res, 200, { success: true, anio: Number(anio), mes: Number(mes), total: tarjetas.length, tarjetas });
}

// Load devotional at startup
loadDevocional();

// ============================================================
// HTTP SERVER - ZERO DEPENDENCIES
// ============================================================
const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();

  // Log requests
  console.log(`[${new Date().toISOString()}] ${method} ${pathname}`);

  // CORS headers on all responses
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');

  // Handle OPTIONS preflight
  if (method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  try {
    // API Routes
    if (pathname === '/api/config' && method === 'GET') {
      return handleRemoteConfig(req, res);
    }
    if (pathname === '/api/health' && method === 'GET') {
      return await handleHealth(req, res);
    }
    if (pathname === '/api/nevin/chat' && method === 'POST') {
      return await handleNevinChat(req, res);
    }
    if (pathname === '/api/nevin/generate-moment-title' && method === 'POST') {
      return await handleGenerateMomentTitle(req, res);
    }
    if (pathname === '/api/nevin/verse-commentary' && method === 'POST') {
      return await handleVerseCommentary(req, res);
    }
    if (pathname === '/api/egw/books' && method === 'GET') {
      return handleEGWBooks(req, res);
    }
    if (pathname === '/api/egw/search' && method === 'POST') {
      return await handleEGWSearch(req, res);
    }

    // Bible Database Download API — used by native apps on first install
    if (pathname === '/api/database/initial-data' && method === 'GET') {
      const dataPath = path.join(BASE_DIR, 'assets/initial-data.json');
      if (!fs.existsSync(dataPath)) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Initial data file not found' }));
        return;
      }
      const stat = fs.statSync(dataPath);
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Content-Length': stat.size,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(dataPath).pipe(res);
      return;
    }

    // Bible Database Download API — used by native apps on first install
    if (pathname === '/api/database/download' && method === 'GET') {
      const dbPath = path.join(BASE_DIR, 'assets/bible.db');
      if (!fs.existsSync(dbPath)) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Database file not found' }));
        return;
      }
      const stat = fs.statSync(dbPath);
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': stat.size,
        'Content-Disposition': 'attachment; filename="bible.db"',
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      });
      fs.createReadStream(dbPath).pipe(res);
      return;
    }
    // Bible Version Download API
    if (pathname === '/api/versions' && method === 'GET') {
      return handleVersionsList(req, res);
    }
    if (pathname.startsWith('/api/versions/') && pathname.endsWith('/download') && method === 'GET') {
      const versionId = pathname.split('/')[3]; // /api/versions/:id/download
      return handleVersionDownload(req, res, versionId);
    }

    // Devocional «Biblia del Empresario» — content served from the backend
    if (pathname === '/api/devocional/hoy' && method === 'GET') {
      return handleDevocionalHoy(req, res);
    }
    if (pathname.startsWith('/api/devocional/mes/') && method === 'GET') {
      const mesMatch = pathname.match(/^\/api\/devocional\/mes\/(\d{4})-(\d{2})$/);
      if (!mesMatch) {
        return sendJSON(res, 404, { success: false, error: 'Formato de mes inválido; usa /api/devocional/mes/2027-01' });
      }
      return handleDevocionalMes(req, res, mesMatch[1], mesMatch[2]);
    }
    if (pathname.startsWith('/api/devocional/') && method === 'GET') {
      const fecha = pathname.split('/')[3]; // /api/devocional/:fecha
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) {
        return sendJSON(res, 404, { success: false, error: 'Formato de fecha inválido; usa /api/devocional/2027-01-01' });
      }
      return handleDevocionalFecha(req, res, fecha);
    }

    // Fondos del devocional — banco de imágenes en public/devocional-fondos/
    // (el campo «fondo» de cada tarjeta apunta aquí: /devocional-fondos/fondo-MM-NN.webp)
    if (pathname.startsWith('/devocional-fondos/') && method === 'GET') {
      const fondosDir = path.join(BASE_DIR, 'public', 'devocional-fondos');
      const fondoPath = path.join(fondosDir, pathname.slice('/devocional-fondos/'.length));
      // Security: prevent directory traversal
      if (!fondoPath.startsWith(fondosDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (fs.existsSync(fondoPath) && fs.statSync(fondoPath).isFile()) {
        return serveStaticFile(res, fondoPath);
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }

    // Paquetes descargables de versiones (VersionManager/DeuteroService):
    // GET /packs/<versión>.db y /packs/<versión>-deutero.db, generados
    // desde data/masters/. Debe ir ANTES del fallback SPA. Nombre
    // estricto (sin rutas relativas): nada de traversal.
    const packMatch = pathname.match(/^\/packs\/([a-z0-9]+)(-deutero)?\.db$/);
    if (packMatch && (method === 'GET' || method === 'HEAD')) {
      return handlePackDownload(req, res, packMatch[1], Boolean(packMatch[2]));
    }
    if (pathname.startsWith('/packs/')) {
      return sendJSON(res, 404, { success: false, error: `Paquete no encontrado: ${pathname}` });
    }

    // Paquete de datos de la vista web (WebBibleService): tzotzil + RV1960.
    // Debe ir ANTES del fallback SPA: sin esta ruta, la petición recibía
    // el index.html y la web quedaba sin versículos (response.json()
    // tronaba contra el HTML). El archivo en assets/server-packs/ es un
    // artefacto generado (gitignored, NO viaja a Railway): si no está en
    // disco, se construye en memoria desde data/masters/ — la fuente de
    // verdad versionada — con la misma lógica de build_data.py.
    if (pathname === '/all_verses_slim.json' && method === 'GET') {
      const slimPath = path.join(BASE_DIR, 'assets', 'server-packs', 'all_verses_slim.json');
      if (fs.existsSync(slimPath) && fs.statSync(slimPath).isFile()) {
        return serveStaticFile(res, slimPath);
      }
      const slimJson = buildSlimJsonFromMasters();
      if (slimJson) {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(slimJson),
          'Cache-Control': 'public, max-age=86400',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(slimJson);
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'all_verses_slim.json not found on server' }));
      return;
    }

    // Cualquier ruta /api/ no reconocida es un 404 JSON — NUNCA el HTML
    // del fallback SPA (esa fue la lección del slim: un cliente que pide
    // datos y recibe index.html con 200 rompe en silencio).
    if (pathname.startsWith('/api/')) {
      return sendJSON(res, 404, { success: false, error: `Ruta no encontrada: ${method} ${pathname}` });
    }

    // Legal pages
    if (pathname === '/privacy-policy') return handlePrivacyPolicy(req, res);
    if (pathname === '/terms-of-service') return handleTermsOfService(req, res);
    if (pathname === '/legal-disclaimer') return handleLegalDisclaimer(req, res);

    // Service worker
    if (pathname === '/service-worker.js') return handleServiceWorker(req, res);

    // Static file serving from dist/
    let filePath = path.join(DIST_DIR, pathname);

    // Security: prevent directory traversal
    if (!filePath.startsWith(DIST_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    // If path is a directory, try index.html
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }

    // If file exists, serve it
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return serveStaticFile(res, filePath);
    }

    // SPA fallback - serve index.html for all unmatched routes
    const indexPath = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      return serveStaticFile(res, indexPath);
    }

    // Nothing found
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');

  } catch (error) {
    console.error('Server error:', error);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal Server Error');
  }
});

// Start server IMMEDIATELY for health checks
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Production server running at http://0.0.0.0:${PORT}`);

  // Load EGW books in background AFTER server is listening
  setImmediate(() => {
    console.log('Loading EGW books in background...');
    loadEGWBooks();
  });
});
