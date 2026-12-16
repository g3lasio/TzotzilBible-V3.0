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
 *
 * Uso: node scripts/verify-versions-715.mjs
 */
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs';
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
console.log(failures === 0 ? '\nRESULTADO: TODO VERDE — 15/15 listas por conteo real.' : `\nRESULTADO: ${failures} FALLAS`);
process.exit(failures === 0 ? 0 : 1);
