#!/usr/bin/env node
// ============================================================
// asignar-fondos.mjs
// Asigna a cada tarjeta de data/devocional-2027.json un fondo
// del banco public/devocional-fondos/ (campo «fondo» con la
// ruta pública /devocional-fondos/fondo-MM-NN.webp).
//
// Reglas:
//   - Cada mes reparte SUS 3 fondos entre sus días.
//   - Rotación barajada con semilla fija (mulberry32): el mismo
//     resultado en cada corrida, sin depender del azar.
//   - Ningún fondo se repite en días consecutivos (tampoco al
//     cruzar de un ciclo de 3 al siguiente dentro del mes).
//   - El manifiesto public/devocional-fondos/manifest.json es
//     la fuente de verdad de qué fondos existen.
//
// Uso:
//   node scripts/asignar-fondos.mjs
// (build-devocional.mjs regenera el JSON sin «fondo»; vuelve a
// correr este script después de regenerar.)
//
// Validaciones (si algo falla, sale con código 1 y NO escribe):
//   - 365 entradas
//   - cada día tiene un fondo que existe en el manifiesto
//   - ningún fondo repetido en días seguidos
// ============================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_FILE = path.join(REPO_ROOT, 'data', 'devocional-2027.json');
const MANIFEST_FILE = path.join(REPO_ROOT, 'public', 'devocional-fondos', 'manifest.json');

const SEED = 20271225; // semilla fija — no cambiar sin querer otra rotación

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const errors = [];

if (!fs.existsSync(MANIFEST_FILE)) {
  console.error(`✗ Falta el manifiesto: ${MANIFEST_FILE}`);
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
const fondosPorMes = new Map();
for (const item of manifest) {
  const ruta = `/devocional-fondos/${item.archivo}`;
  if (!fondosPorMes.has(item.mes)) fondosPorMes.set(item.mes, []);
  fondosPorMes.get(item.mes).push(ruta);
  const fisico = path.join(REPO_ROOT, 'public', 'devocional-fondos', item.archivo);
  if (!fs.existsSync(fisico)) errors.push(`El manifiesto lista ${item.archivo} pero el archivo no existe`);
}
for (let m = 1; m <= 12; m++) {
  const lista = fondosPorMes.get(m) || [];
  if (lista.length !== 3) errors.push(`El mes ${m} tiene ${lista.length} fondos en el manifiesto (se esperaban 3)`);
}

const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const dias = [...data.dias].sort((a, b) => a.fecha.localeCompare(b.fecha));
if (dias.length !== 365) errors.push(`Se esperaban 365 entradas y hay ${dias.length}`);

// Rotación por mes: ciclos barajados de los 3 fondos del mes,
// cuidando que el primer fondo de un ciclo no repita el último
// fondo asignado del ciclo anterior.
const rand = mulberry32(SEED);
const porMes = new Map();
for (const d of dias) {
  if (!porMes.has(d.mes)) porMes.set(d.mes, []);
  porMes.get(d.mes).push(d);
}
for (const [mes, diasMes] of porMes) {
  const fondos = fondosPorMes.get(mes);
  if (!fondos) continue;
  let ultimo = null;
  let i = 0;
  while (i < diasMes.length) {
    let ciclo = shuffled(fondos, rand);
    if (ultimo !== null && ciclo[0] === ultimo) {
      // intercambia el primero con el segundo del ciclo (3 fondos: siempre hay alternativa)
      [ciclo[0], ciclo[1]] = [ciclo[1], ciclo[0]];
    }
    for (const fondo of ciclo) {
      if (i >= diasMes.length) break;
      diasMes[i].fondo = fondo;
      ultimo = fondo;
      i++;
    }
  }
}

// Validación final
const enManifiesto = new Set(manifest.map(i => `/devocional-fondos/${i.archivo}`));
let anterior = null;
for (const d of dias) {
  if (!d.fondo) errors.push(`${d.fecha}: sin fondo asignado`);
  else if (!enManifiesto.has(d.fondo)) errors.push(`${d.fecha}: fondo «${d.fondo}» no está en el manifiesto`);
  if (anterior && d.fondo === anterior.fondo && d.mes === anterior.mes) {
    errors.push(`${d.fecha}: fondo repetido en días consecutivos (${d.fondo})`);
  }
  anterior = d;
}

if (errors.length) {
  console.error(`✗ Validación falló con ${errors.length} problema(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

data.dias = dias;
fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');
console.log(`✓ ${DATA_FILE}`);
console.log('✓ 365 entradas · cada día con fondo del manifiesto · ningún fondo repetido en días seguidos');
const ejemplo = dias[0];
console.log(`✓ Ejemplo: ${ejemplo.fecha} → ${ejemplo.fondo}`);
