#!/usr/bin/env node
// ============================================================
// build-devocional.mjs
// Convierte los 12 markdown aprobados del devocional
// «Biblia del Empresario» 2027 en UN JSON del backend:
//   data/devocional-2027.json
// Ese JSON es la fuente viva que sirve server.js en
// /api/devocional/* — corregir una tarjeta = editar el JSON
// (o re-correr este script tras corregir el markdown),
// sin recompilar ni republicar la app.
//
// Uso:
//   node scripts/build-devocional.mjs [dirMarkdown]
//   dirMarkdown por defecto: ~/workspace/tzotzil-bible-audit/files
//
// Validaciones (si algo falla, sale con código 1 y NO escribe):
//   - 365 entradas exactas
//   - fechas únicas y continuas 2027-01-01 → 2027-12-31
//   - ninguna referencia bíblica repetida
//   - el «Día N» coincide con el día/mes del encabezado y con
//     el archivo; el día de semana coincide con el calendario 2027
//   - ningún campo vacío
// ============================================================

import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = process.argv[2] ||
  path.join(os.homedir(), 'workspace/tzotzil-bible-audit/files');
const OUT_FILE = path.join(REPO_ROOT, 'data', 'devocional-2027.json');

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
// getUTCDay(): 0=domingo … 6=sábado
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const errors = [];
const entries = [];

const RE_SEMANA = /^##\s+(?:SEMANA\s+\d+|CIERRE DEL MES|CIERRE DEL AÑO)\s+·\s+(.+?)\s*$/;
const RE_DIA = /^###\s+Día\s+(\d+)\s+—\s+(\S+)\s+(\d+)\s+de\s+(\S+)\s*$/;
const RE_VERSICULO = /^\*\*Versículo:\*\*\s+«([^»]+)»\s+—\s+\*\*([^*]+)\*\*\s+·\s+\[Leer el pasaje\]\(([^)]+)\)\s*$/;
const RE_LECCION = /^\*\*Lección:\*\*\s+(.+?)\s*$/;

function parseSemana(raw, ctx) {
  // Quita el rango final «(1–7 de enero)» y separa tema — subtítulo
  const sinRango = raw.replace(/\s+\([^)]*\)\s*$/, '').trim();
  const idx = sinRango.indexOf(' — ');
  if (idx === -1) return { tema: sinRango, subtitulo: '' };
  return {
    tema: sinRango.slice(0, idx).trim(),
    subtitulo: sinRango.slice(idx + 3).trim(),
  };
}

for (let m = 0; m < 12; m++) {
  const mesNombre = MESES[m];
  const mesNum = m + 1;
  const file = path.join(SRC_DIR, `devocional-${mesNombre}-2027.md`);
  if (!fs.existsSync(file)) {
    errors.push(`Falta el archivo ${file}`);
    continue;
  }
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  let semana = null;
  let pendiente = null; // día leído esperando versículo/lección

  const flush = () => {
    if (!pendiente) return;
    if (!pendiente.versiculo) errors.push(`${file}: Día ${pendiente.dia} sin línea de versículo válida`);
    if (!pendiente.leccion) errors.push(`${file}: Día ${pendiente.dia} sin línea de lección válida`);
    if (pendiente.versiculo && pendiente.leccion) entries.push(pendiente.entry);
    pendiente = null;
  };

  lines.forEach((line, i) => {
    const ctx = `${path.basename(file)}:${i + 1}`;
    let match;
    if ((match = line.match(RE_SEMANA))) {
      flush();
      semana = parseSemana(match[1], ctx);
    } else if ((match = line.match(RE_DIA))) {
      flush();
      const [, nStr, diaSemana, diaMesStr, mesHeader] = match;
      const n = Number(nStr);
      const diaMes = Number(diaMesStr);
      if (!semana) errors.push(`${ctx}: Día ${n} aparece antes de cualquier encabezado de semana`);
      if (diaMes !== n) errors.push(`${ctx}: «Día ${n}» no coincide con «${diaMes} de ${mesHeader}»`);
      if (mesHeader !== mesNombre) errors.push(`${ctx}: el encabezado dice «de ${mesHeader}» pero el archivo es de ${mesNombre}`);
      const fecha = `2027-${String(mesNum).padStart(2, '0')}-${String(diaMes).padStart(2, '0')}`;
      const real = DIAS_SEMANA[new Date(Date.UTC(2027, m, diaMes)).getUTCDay()];
      if (real !== diaSemana) errors.push(`${ctx}: ${fecha} fue ${real}, no ${diaSemana}`);
      pendiente = {
        dia: n,
        entry: {
          fecha,
          dia: diaMes,
          mes: mesNum,
          semana_tema: semana ? semana.tema : '',
          semana_subtitulo: semana ? semana.subtitulo : '',
          versiculo_texto: '',
          versiculo_referencia: '',
          pasaje_url: '',
          leccion: '',
        },
      };
    } else if (pendiente && !pendiente.versiculo && (match = line.match(RE_VERSICULO))) {
      pendiente.versiculo = true;
      pendiente.entry.versiculo_texto = match[1].trim();
      pendiente.entry.versiculo_referencia = match[2].trim();
      pendiente.entry.pasaje_url = match[3].trim();
    } else if (pendiente && !pendiente.leccion && (match = line.match(RE_LECCION))) {
      pendiente.leccion = true;
      // Texto limpio: fuera los asteriscos de negrita/cursiva del markdown
      pendiente.entry.leccion = match[1].replace(/\*/g, '').trim();
    } else if (pendiente && (!pendiente.versiculo || !pendiente.leccion) && line.trim() !== '' && !line.startsWith('**Versículo:**') && !line.startsWith('**Lección:**')) {
      errors.push(`${ctx}: línea inesperada dentro del Día ${pendiente.dia}: ${line.slice(0, 80)}`);
    } else if (line.startsWith('**Versículo:**') || line.startsWith('**Lección:**')) {
      errors.push(`${ctx}: línea de ${line.startsWith('**Versículo:**') ? 'versículo' : 'lección'} con formato no reconocido: ${line.slice(0, 80)}`);
    }
  });
  flush();
}

// ---------- Validación global ----------
if (entries.length !== 365) {
  errors.push(`Se esperaban 365 entradas y se parsearon ${entries.length}`);
}
const fechas = entries.map(e => e.fecha);
if (new Set(fechas).size !== fechas.length) {
  errors.push('Hay fechas duplicadas');
}
const ordenadas = [...fechas].sort();
for (let i = 0; i < ordenadas.length; i++) {
  const esperada = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
  if (ordenadas[i] !== esperada) {
    errors.push(`La secuencia continua se rompe: posición ${i} debería ser ${esperada} y es ${ordenadas[i]}`);
    break;
  }
}
const refs = entries.map(e => e.versiculo_referencia);
const refsDup = refs.filter((r, i) => refs.indexOf(r) !== i);
if (refsDup.length) {
  errors.push(`Referencias repetidas: ${[...new Set(refsDup)].join(', ')}`);
}
for (const e of entries) {
  for (const [campo, valor] of Object.entries(e)) {
    if (campo === 'semana_subtitulo') continue; // puede ir vacío en los cierres
    if (valor === '' || valor === undefined) errors.push(`${e.fecha}: campo «${campo}» vacío`);
  }
}

if (errors.length) {
  console.error(`✗ Validación falló con ${errors.length} problema(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

entries.sort((a, b) => a.fecha.localeCompare(b.fecha));
const out = {
  anio: 2027,
  titulo: 'Biblia del Empresario — Devocional diario 2027',
  version_texto: 'Reina-Valera 1960',
  generado_por: 'scripts/build-devocional.mjs',
  total: entries.length,
  dias: entries,
};
fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(`✓ ${OUT_FILE}`);
console.log(`✓ 365 entradas · fechas continuas 2027-01-01 → 2027-12-31 · 0 referencias repetidas`);
console.log(`✓ Primera: ${entries[0].fecha} — ${entries[0].versiculo_referencia}`);
console.log(`✓ Última:  ${entries[entries.length - 1].fecha} — ${entries[entries.length - 1].versiculo_referencia}`);
