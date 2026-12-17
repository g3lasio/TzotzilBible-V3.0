/**
 * verify-versions-715.mjs — Simulación headless de la reconciliación 7.1.5.
 *
 * Prueba, con la MISMA lógica SQL de la app, que:
 *  A) Partiendo de una copia de assets/bible.db tal como viaja en la
 *     app (columnas de paquetes VACÍAS = el estado del iPhone del
 *     dueño), la reconciliación detecta los 13 paquetes como missing.
 *  B) Meta envenenado: aunque un meta guardado afirme que todo está
 *     instalado, la decisión de reinstalar sale SOLO de los conteos
 *     reales → los 13 se reinstalan igual.
 *  C) Tras importar cada paquete con el mismo ATTACH/UPDATE/FTS de
 *     DatabaseService.importPackFile, el conteo REAL de cada columna
 *     (COUNT WHERE col IS NOT NULL AND trim(col)<>'') iguala lo
 *     esperado por assets/data-manifest.json, para las 15 versiones.
 *  D) (7.1.6) Reproduce el bug del dispositivo: ATTACH en una
 *     conexión y lectura en OTRA (así corría 7.1.5 con
 *     withExclusiveTransactionAsync de expo-sqlite) → error real.
 *  E) (7.1.6) El flujo corregido: conexión dedicada con ATTACH +
 *     BEGIN EXCLUSIVE + volcado + COMMIT + DETACH, verificado por
 *     conteo desde la conexión principal → 13/13 paquetes ready.
 *
 * Uso: node scripts/verify-versions-715.mjs
 */
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'assets/data-manifest.json'), 'utf8'));
const versions = manifest.versions;
const ids = Object.keys(versions);
const packIds = ids.filter((id) => versions[id].packFile);

const dir = mkdtempSync(join(tmpdir(), 'tz715-'));
const dbPath = join(dir, 'bible.db');
copyFileSync(join(root, 'assets/bible.db'), dbPath);
const db = new DatabaseSync(dbPath);

// Misma consulta que DatabaseService.getVersionVerseCounts()
function realCounts() {
  const projections = ids
    .map((id) => `COUNT(CASE WHEN ${versions[id].column} IS NOT NULL AND trim(${versions[id].column}) <> '' THEN 1 END) AS "${id}"`)
    .join(', ');
  return db.prepare(`SELECT ${projections} FROM verses`).get();
}
function statusOf(id, counts) {
  const expected = versions[id].verses;
  const real = counts[id] ?? 0;
  return real >= expected ? 'ready' : real > 0 ? 'partial' : 'missing';
}
// Misma regla que VersionManager.ensureBundledVersions: pending sale
// SOLO del conteo real; el meta no participa en la decisión.
function pendingFromCounts(counts, _metaIgnored) {
  return packIds.filter((id) => statusOf(id, counts) !== 'ready');
}

// Mismo SQL que DatabaseService.importPackFile()
function importPack(id) {
  const field = versions[id].column;
  const packPath = join(root, 'assets/server-packs', versions[id].packFile);
  db.exec(`ATTACH DATABASE '${packPath.replace(/'/g, "''")}' AS pack_import`);
  try {
    db.exec('BEGIN EXCLUSIVE');
    try {
      db.prepare('DELETE FROM verses_fts WHERE version_field = ?').run(field);
      const upd = db.prepare(
        `UPDATE verses SET ${field} = (
           SELECT p.text FROM pack_import.pack_verses p
           WHERE p.book_id = verses.book_id AND p.chapter = verses.chapter AND p.verse = verses.verse
         ) WHERE EXISTS (
           SELECT 1 FROM pack_import.pack_verses p
           WHERE p.book_id = verses.book_id AND p.chapter = verses.chapter AND p.verse = verses.verse
         )`
      ).run();
      db.prepare(
        `INSERT INTO verses_fts (text, version_field, book_id, chapter, verse, book_name)
         SELECT replace(replace(replace(p.text, '''', ''), '’', ''), 'ʼ', ''),
                ?, p.book_id, p.chapter, p.verse, COALESCE(b.name, '')
         FROM pack_import.pack_verses p
         LEFT JOIN books b ON b.id = p.book_id
         WHERE p.text IS NOT NULL AND trim(p.text) <> ''`
      ).run(field);
      db.exec('COMMIT');
      return Number(upd.changes);
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  } finally {
    db.exec('DETACH DATABASE pack_import');
  }
}

let failures = 0;
const fail = (msg) => { failures++; console.log(`  ✗ ${msg}`); };

// --- A) Estado inicial: columnas de paquetes vacías ---
let counts = realCounts();
console.log('A) Estado inicial (copia de bible.db de la app):');
for (const id of ids) {
  console.log(`   ${id.padEnd(8)} real=${String(counts[id]).padStart(6)} esperado=${versions[id].verses} -> ${statusOf(id, counts)}`);
}
const pendingA = pendingFromCounts(counts, {});
if (pendingA.length !== 13) fail(`pending inicial = ${pendingA.length}, se esperaban 13`);
for (const id of ['tzotzil', 'rv1960']) {
  if (statusOf(id, counts) !== 'ready') fail(`${id} debería nacer ready en bible.db`);
}
for (const id of packIds) {
  if (counts[id] !== 0) fail(`${id} debería iniciar en 0 y trae ${counts[id]}`);
}

// --- B) Meta envenenado: dice todo instalado, columnas vacías ---
const poisonedMeta = {};
for (const id of packIds) poisonedMeta[id] = { id, verses_count: versions[id].verses };
const pendingB = pendingFromCounts(realCounts(), poisonedMeta);
console.log(`B) Meta envenenado (afirma ${Object.keys(poisonedMeta).length} instaladas): pending por conteo real = ${pendingB.length}`);
if (pendingB.length !== 13) fail('el meta envenenado logró ocultar paquetes vacíos');

// --- C) Reconciliación completa + verificación por conteo ---
console.log('C) Importación + verificación por conteo real:');
console.log('   version   imported  realEnBase  esperado  estado');
for (const id of pendingB) {
  const imported = importPack(id);
  const real = realCounts()[id];
  const expected = versions[id].verses;
  const ok = real >= expected;
  console.log(`   ${id.padEnd(8)} ${String(imported).padStart(8)}  ${String(real).padStart(10)}  ${String(expected).padStart(8)}  ${ok ? 'ready ✓' : 'FALLA ✗'}`);
  if (!ok) fail(`${id}: real ${real} < esperado ${expected}`);
  if (imported !== expected) fail(`${id}: imported(changes) ${imported} != paquete ${expected}`);
}

// Tabla final de las 15
counts = realCounts();
console.log('Tabla final (15 versiones):');
for (const id of ids) {
  const ok = statusOf(id, counts) === 'ready';
  console.log(`   ${id.padEnd(8)} ${String(counts[id]).padStart(6)}/${versions[id].verses} ${ok ? 'ready ✓' : 'NO LISTA ✗'}`);
  if (!ok) fail(`${id} no quedó ready`);
}

// Muestra de contenido real tras importar (Génesis 1:1 en NVI y LBLA)
for (const id of ['nvi', 'lbla']) {
  const field = versions[id].column;
  const row = db.prepare(`SELECT ${field} AS t FROM verses WHERE book_name='Génesis' AND chapter=1 AND verse=1`).get();
  console.log(`   Muestra ${id} Gén 1:1 -> ${row?.t ? `"${row.t.slice(0, 60)}…"` : 'VACÍO ✗'}`);
  if (!row?.t) fail(`muestra ${id} vacía`);
}

db.close();
rmSync(dir, { recursive: true, force: true });

// --- D) EL BUG DE 7.1.5 EN EL DISPOSITIVO (reproducido) ---
// En el iPhone, importPackFile hacía ATTACH sobre la conexión
// principal y el volcado dentro de withExclusiveTransactionAsync,
// que en expo-sqlite 16 corre en una CONEXIÓN NUEVA
// (useNewConnection: true). ATTACH es por conexión: la transacción
// no veía pack_import y toda importación rebotaba con
// «no such table: pack_import.pack_verses» → «6 de 13 preparadas»
// para siempre (las 6 eran columnas con texto de instalaciones
// anteriores). Esta simulación original NO lo veía porque usa una
// sola conexión. Aquí se reproduce con DOS conexiones reales:
console.log('D) Bug 7.1.5 reproducido (ATTACH en una conexión, uso en otra):');
{
  const dirD = mkdtempSync(join(tmpdir(), 'tz716-bug-'));
  const pathD = join(dirD, 'bible.db');
  copyFileSync(join(root, 'assets/bible.db'), pathD);
  const connMain = new DatabaseSync(pathD);
  const connTxn = new DatabaseSync(pathD); // = la conexión nueva de withExclusiveTransactionAsync
  const packPath = join(root, 'assets/server-packs', versions.nvi.packFile);
  connMain.exec(`ATTACH DATABASE '${packPath.replace(/'/g, "''")}' AS pack_import`);
  let bugError = null;
  try {
    connTxn.prepare('SELECT COUNT(*) AS n FROM pack_import.pack_verses').get();
  } catch (e) {
    bugError = e;
  }
  console.log(`   connTxn al leer pack_import.pack_verses -> ${bugError ? `ERROR: ${bugError.message}` : 'sin error ✗'}`);
  if (!bugError || !/no such table/i.test(bugError.message)) {
    fail('el bug de dos conexiones no se reprodujo como se esperaba');
  }
  connMain.exec('DETACH DATABASE pack_import');
  connTxn.close();
  connMain.close();
  rmSync(dirD, { recursive: true, force: true });
}

// --- E) FLUJO CORREGIDO 7.1.6 (conexión dedicada: ATTACH+BEGIN+volcado+COMMIT+DETACH) ---
// Réplica fiel del nuevo DatabaseService.importPackFile: se abre una
// conexión DEDICADA al mismo bible.db y sobre ELLA corren ATTACH,
// BEGIN EXCLUSIVE, el volcado y el DETACH. La verificación de conteos
// se lee desde la conexión principal, como hace la app.
console.log('E) Flujo corregido 7.1.6 (conexión dedicada, verificación desde la principal):');
{
  const dirE = mkdtempSync(join(tmpdir(), 'tz716-fix-'));
  const pathE = join(dirE, 'bible.db');
  copyFileSync(join(root, 'assets/bible.db'), pathE);
  // La verificación se lee en una conexión corta por chequeo (abrir,
  // contar, cerrar): una conexión «principal» abierta con statements
  // vivos puede retener un candado SHARED y bloquear el BEGIN
  // EXCLUSIVE de la conexión dedicada (SQLITE_BUSY). En la app esto
  // no aplica igual (expo-sqlite serializa por conexión y la lectura
  // de conteo no corre DURANTE la importación), pero la simulación
  // debe aislar la variable que prueba: ATTACH+transacción en la
  // MISMA conexión dedicada.
  const countsOn = () => {
    const conn = new DatabaseSync(pathE);
    try {
      const projections = ids
        .map((id) => `COUNT(CASE WHEN ${versions[id].column} IS NOT NULL AND trim(${versions[id].column}) <> '' THEN 1 END) AS "${id}"`)
        .join(', ');
      return conn.prepare(`SELECT ${projections} FROM verses`).get();
    } finally {
      conn.close();
    }
  };
  const importPackDedicated = (id) => {
    const field = versions[id].column;
    const packPath = join(root, 'assets/server-packs', versions[id].packFile);
    const conn = new DatabaseSync(pathE); // useNewConnection: conexión dedicada
    try {
      conn.exec(`ATTACH DATABASE '${packPath.replace(/'/g, "''")}' AS pack_import`);
      try {
        conn.exec('BEGIN EXCLUSIVE');
        try {
          conn.prepare('DELETE FROM verses_fts WHERE version_field = ?').run(field);
          const upd = conn.prepare(
            `UPDATE verses SET ${field} = (
               SELECT p.text FROM pack_import.pack_verses p
               WHERE p.book_id = verses.book_id AND p.chapter = verses.chapter AND p.verse = verses.verse
             ) WHERE EXISTS (
               SELECT 1 FROM pack_import.pack_verses p
               WHERE p.book_id = verses.book_id AND p.chapter = verses.chapter AND p.verse = verses.verse
             )`
          ).run();
          conn.prepare(
            `INSERT INTO verses_fts (text, version_field, book_id, chapter, verse, book_name)
             SELECT replace(replace(replace(p.text, '''', ''), '’', ''), 'ʼ', ''),
                    ?, p.book_id, p.chapter, p.verse, COALESCE(b.name, '')
             FROM pack_import.pack_verses p
             LEFT JOIN books b ON b.id = p.book_id
             WHERE p.text IS NOT NULL AND trim(p.text) <> ''`
          ).run(field);
          conn.exec('COMMIT');
          return Number(upd.changes);
        } catch (e) {
          try { conn.exec('ROLLBACK'); } catch { /* puede ya no haber transacción */ }
          throw e;
        }
      } finally {
        conn.exec('DETACH DATABASE pack_import');
      }
    } finally {
      conn.close();
    }
  };
  for (const id of packIds) {
    const imported = importPackDedicated(id);
    const real = countsOn()[id];
    const expected = versions[id].verses;
    const ok = real >= expected && imported === expected;
    console.log(`   ${id.padEnd(8)} ${String(imported).padStart(8)}  ${String(real).padStart(10)}  ${String(expected).padStart(8)}  ${ok ? 'ready ✓' : 'FALLA ✗'}`);
    if (!ok) fail(`flujo corregido ${id}: real ${real} / imported ${imported} vs esperado ${expected}`);
  }
  const finalE = countsOn();
  for (const id of ids) {
    if (statusOf(id, finalE) !== 'ready') fail(`flujo corregido: ${id} no quedó ready`);
  }
  rmSync(dirE, { recursive: true, force: true });
}

console.log(failures === 0 ? '\nRESULTADO: TODO VERDE — 15/15 listas por conteo real + bug reproducido y flujo corregido verificados.' : `\nRESULTADO: ${failures} FALLAS`);
process.exit(failures === 0 ? 0 : 1);
