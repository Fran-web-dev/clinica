#!/usr/bin/env node
/**
 * Inspector de tablas DBF / SCX de Visual FoxPro.
 *
 * Uso:
 *   node tools/dbf-inspect.mjs            -> imprime el esquema de todas las tablas
 *   node tools/dbf-inspect.mjs --json     -> vuelca el esquema a docs/analisis/esquema-legado.json
 *   node tools/dbf-inspect.mjs --memos    -> extrae el codigo de los formularios (.SCX + .SCT)
 *
 * Solo LEE los archivos originales: nunca escribe ni modifica el sistema legado.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join, dirname, basename, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "docs", "analisis");

const FIELD_TYPES = {
  C: "Caracter",
  V: "Varchar",
  N: "Numerico",
  F: "Float",
  L: "Logico",
  D: "Fecha",
  T: "FechaHora",
  M: "Memo",
  G: "General",
  I: "Entero",
  Y: "Moneda",
  B: "Doble",
  "+": "AutoIncremento",
  "@": "DateTime",
  O: "Double",
};

function readDbf(filePath) {
  const buf = readFileSync(filePath);
  const recordCount = buf.readUInt32LE(4);
  const headerLength = buf.readUInt16LE(8);
  const recordLength = buf.readUInt16LE(10);

  const fields = [];
  let offset = 32;
  while (offset < headerLength && buf[offset] !== 0x0d) {
    const name = buf.toString("latin1", offset, offset + 11).replace(/\0+/g, "").trim();
    const type = String.fromCharCode(buf[offset + 11]);
    const length = buf[offset + 16];
    const decimals = buf[offset + 17];
    if (!name) break;
    fields.push({
      name,
      type,
      typeLabel: FIELD_TYPES[type] ?? `Desconocido (${type})`,
      length,
      decimals,
    });
    offset += 32;
  }

  return { file: basename(filePath), recordCount, recordLength, headerLength, fields };
}

function readMemoBlocks(dbfPath, memoPath, memoBlockSize) {
  const dbf = readFileSync(dbfPath);
  const headerLength = dbf.readUInt16LE(8);
  const recordLength = dbf.readUInt16LE(10);
  const recordCount = dbf.readUInt32LE(4);

  const memoFields = [];
  let offset = 32;
  while (offset < headerLength && dbf[offset] !== 0x0d) {
    if (String.fromCharCode(dbf[offset + 11]) === "M") memoFields.push({ name: dbf.toString("latin1", offset, offset + 11).replace(/\0+/g, "").trim(), index: offset });
    offset += 32;
  }
  if (memoFields.length === 0) return [];

  let memo;
  try {
    memo = readFileSync(memoPath);
  } catch {
    return [];
  }

  const blockSize = memoBlockSize ?? memo.readUInt16BE(6);
  const out = [];
  for (let r = 0; r < recordCount; r += 1) {
    const recStart = headerLength + r * recordLength;
    if (dbf[recStart] === 0x2a) continue;
    for (const meta of memoFields) {
      const memoFieldOffset = recStart + meta.index;
      const block = dbf.readUInt32BE(memoFieldOffset);
      if (!block) continue;
      const start = block * blockSize;
      let end = start;
      while (end < memo.length - 1 && !(memo[end] === 0x00 && memo[end + 1] === 0x00)) end += 1;
      const text = memo.toString("latin1", start, end).replace(/\r\n/g, "\n");
      if (text.trim()) out.push({ record: r + 1, field: meta.name, text });
    }
  }
  return out;
}

function listTables() {
  return readdirSync(ROOT)
    .filter((f) => /\.(dbf|scx|vcx|pjx)$/i.test(f))
    .filter((f) => !/^foxuser/i.test(f))
    .sort((a, b) => a.localeCompare(b));
}

const jsonMode = process.argv.includes("--json");
const memoMode = process.argv.includes("--memos");

if (memoMode) {
  mkdirSync(OUT_DIR, { recursive: true });
  const forms = listTables().filter((f) => /\.(scx|vcx|pjx)$/i.test(f));
  for (const form of forms) {
    const memoName = form.replace(/\.[^.]+$/, (ext) => (ext.toUpperCase() === ".SCX" ? ".SCT" : ext.toUpperCase() === ".VCX" ? ".VCT" : ".PJT"));
    const memos = readMemoBlocks(join(ROOT, form), join(ROOT, memoName));
    const target = join(OUT_DIR, `${basename(form, extname(form))}-codigo.txt`);
    const body = memos.map((m) => `--- registro ${m.record} / campo ${m.field} ---\n${m.text}`).join("\n\n");
    writeFileSync(target, body || "(sin memos)\n", "latin1");
    console.log(`${form}: ${memos.length} bloques de codigo -> ${target}`);
  }
} else {
  const tables = listTables().map((f) => readDbf(join(ROOT, f)));
  if (jsonMode) {
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(join(OUT_DIR, "esquema-legado.json"), JSON.stringify(tables, null, 2), "utf8");
    console.log(`Esquema de ${tables.length} tablas escrito en docs/analisis/esquema-legado.json`);
  } else {
    for (const t of tables) {
      console.log(`\n== ${t.file} (${t.recordCount} registros) ==`);
      for (const f of t.fields) console.log(`  ${f.name.padEnd(14)} ${f.type.padEnd(2)} ${String(f.length).padStart(4)}${f.decimals ? `,${f.decimals}` : ""}  ${f.typeLabel}`);
    }
  }
}
