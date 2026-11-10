import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Analizador de solo lectura del sistema original ApliOcon (Visual FoxPro).
 * No modifica ningún archivo del proyecto original: únicamente lee DBF/FPT/SCT/PJT/DBC.
 *
 * Uso: node scripts/foxpro-analyze.mjs
 */

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = join(projectRoot, '..', 'ApliOcon');
const outputDir = join(projectRoot, 'docs', 'analysis');

const MAX_SAMPLE_RECORDS = 2;

function readDbf(filePath) {
  const buffer = readFileSync(filePath);
  const version = buffer[0];
  const numRecords = buffer.readUInt32LE(4);
  const headerLength = buffer.readUInt16LE(8);
  const recordLength = buffer.readUInt16LE(10);
  const basePath = filePath.slice(0, filePath.length - extname(filePath).length);
  const memoPath = ['.fpt', '.sct', '.vct', '.pjt', '.dct', '.dbt']
    .map((extension) => basePath + extension)
    .find((candidate) => existsSync(candidate));

  const fields = [];
  let offset = 32;
  while (offset + 32 <= headerLength) {
    const descriptor = buffer.subarray(offset, offset + 32);
    offset += 32;
    if (descriptor[0] === 0x0d || descriptor[0] === 0x00) break;
    const name = descriptor
      .subarray(0, 11)
      .toString('latin1')
      .replace(/\0.*$/, '')
      .trim();
    const type = String.fromCharCode(descriptor[11]);
    fields.push({
      name,
      type,
      length: descriptor.readUInt8(16),
      decimals: descriptor.readUInt8(17),
    });
  }

  let memo = null;
  if (memoPath) {
    const memoBuffer = readFileSync(memoPath);
    const blockSize = memoBuffer.readUInt16BE(6) || 64;
    memo = { path: memoPath, blockSize, buffer: memoBuffer };
  }

  const readMemo = (raw) => {
    if (!memo) return '';
    const ascii = raw.toString('latin1').trim();
    // El puntero puede estar como dígitos ASCII (dBASE) o binario big/little
    // endian (FoxPro), y el tamaño de bloque declarado por algunos .sct no es
    // fiable. Se prueban las combinaciones y se acepta el primer bloque cuyo
    // contenido sea texto legible.
    const pointers = [];
    if (/^\d+$/.test(ascii) && ascii.length > 0) pointers.push(Number(ascii));
    if (raw.length >= 4) {
      pointers.push(raw.readUInt32LE(0), raw.readUInt32BE(0));
    }
    const blockSizes = [memo.blockSize, 1, 64, 512].filter(
      (size, index, list) => size > 0 && list.indexOf(size) === index
    );

    const isPrintable = (data) => {
      if (data.length === 0) return false;
      let printable = 0;
      for (const byte of data) {
        if (byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte !== 127)) printable += 1;
      }
      return printable / data.length >= 0.95;
    };

    // Bloques con cabecera (formularios/clases): tipo + longitud + texto.
    for (const blockNumber of pointers) {
      if (!blockNumber) continue;
      for (const blockSize of blockSizes) {
        const start = blockNumber * blockSize;
        if (start + 8 > memo.buffer.length) continue;
        const type = memo.buffer.readUInt32BE(start);
        const length = memo.buffer.readUInt32BE(start + 4);
        if (type > 1 || length <= 0 || length > 200_000) continue;
        if (start + 8 + length > memo.buffer.length) continue;
        const data = memo.buffer.subarray(start + 8, start + 8 + length);
        if (!isPrintable(data)) continue;
        return data.toString('latin1').replace(/\0+$/, '');
      }
    }

    // Bloques sin cabecera (contenedores .dct): texto directo hasta el NUL.
    for (const blockNumber of pointers) {
      if (!blockNumber) continue;
      for (const blockSize of blockSizes) {
        const start = blockNumber * blockSize;
        if (start >= memo.buffer.length) continue;
        const end = memo.buffer.indexOf(0, start);
        const stop = end === -1 ? Math.min(memo.buffer.length, start + 8192) : end;
        const data = memo.buffer.subarray(start, stop);
        if (data.length < 2) continue;
        if (!/[A-Za-z]/.test(data.toString('latin1'))) continue;
        if (!isPrintable(data)) continue;
        return data.toString('latin1');
      }
    }
    return '';
  };

  const records = [];
  const total = Math.min(numRecords, 100000);
  for (let index = 0; index < total; index += 1) {
    const start = headerLength + index * recordLength;
    if (start + recordLength > buffer.length) break;
    const record = buffer.subarray(start, start + recordLength);
    if (record[0] === 0x2a) continue; // registro borrado
    const row = {};
    let position = 1;
    for (const field of fields) {
      const raw = record.subarray(position, position + field.length);
      position += field.length;
      if (field.type === 'M' || field.type === 'G' || field.type === 'P') {
        row[field.name] = readMemo(raw);
      } else if (field.type === 'D') {
        // Fecha FoxPro: AAAAMMDD en texto.
        const text = raw.toString('latin1').trim();
        row[field.name] =
          /^\d{8}$/.test(text) && text !== '00000000'
            ? `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`
            : null;
      } else if (field.type === 'T' || field.type === '@') {
        // Fecha-hora FoxPro: día juliano + milisegundos, ambos int32 little-endian.
        const julian = raw.readInt32LE(0);
        const millis = raw.readInt32LE(4);
        row[field.name] =
          julian > 0
            ? new Date((julian - 2440588) * 86_400_000 + millis).toISOString()
            : null;
      } else {
        const text = raw.toString('latin1').trim();
        row[field.name] =
          field.type === 'N' || field.type === 'F'
            ? text === '' || text === '.'
              ? null
              : Number(text)
            : field.type === 'L'
              ? text === 'T'
              : text;
      }
    }
    records.push(row);
  }

  return {
    file: basename(filePath),
    path: relative(sourceRoot, filePath).replace(/\\/g, '/'),
    version,
    numRecords,
    headerLength,
    recordLength,
    fields,
    memoFile: memoPath ? relative(sourceRoot, memoPath).replace(/\\/g, '/') : null,
    records,
  };
}

/** Extrae bloques `PROCEDURE ...` de un memo de métodos de formulario/clase. */
function extractProcedures(code) {
  const result = [];
  const lines = code.split(/\r?\n/);
  let current = null;
  for (const line of lines) {
    const match = /^\s*(PROCEDURE|FUNCTION)\s+([\w.]+)/i.exec(line);
    if (match) {
      if (current) result.push(current);
      current = { name: match[2], lines: [] };
      continue;
    }
    if (current) {
      if (/^\s*ENDPROC/i.test(line)) {
        result.push(current);
        current = null;
      } else {
        current.lines.push(line);
      }
    }
  }
  if (current) result.push(current);
  return result.map((entry) => ({ name: entry.name, code: entry.lines.join('\n').trim() }));
}

function analyzeFile(filePath) {
  const dbf = readDbf(filePath);
  const extension = extname(filePath).toLowerCase();
  const summary = {
    path: dbf.path,
    records: dbf.numRecords,
    fieldCount: dbf.fields.length,
  };

  if (extension === '.dbf') {
    return { ...summary, fields: dbf.fields, sample: dbf.records.slice(0, MAX_SAMPLE_RECORDS) };
  }

  if (extension === '.dbc') {
    const objects = dbf.records.map((record) => ({
      objectType: record.OBJECTTYPE,
      objectName: record.OBJECTNAME,
      parentId: record.PARENTID,
      objectId: record.OBJECTID,
      property: record.PROPERTY,
    }));
    const counts = {};
    for (const object of objects) {
      counts[object.objectType] = (counts[object.objectType] ?? 0) + 1;
    }
    return {
      ...summary,
      counts,
      relations: objects
        .filter((object) => object.objectType === 'Relation')
        .map((object) => ({ name: object.objectName, property: object.property })),
      indexes: objects
        .filter((object) => object.objectType === 'Index')
        .map((object) => ({ name: object.objectName, property: object.property })),
      tableComments: objects
        .filter((object) => object.objectType === 'Table')
        .map((object) => {
          const comment = /Comment\s*=\s*"([^"]*)"/i.exec(object.property ?? '');
          return { name: object.objectName, comment: comment?.[1] ?? '' };
        }),
    };
  }

  if (extension === '.pjx') {
    return {
      ...summary,
      items: dbf.records.map((record) => ({
        name: record.NAME,
        type: record.TYPE,
        filePath: record.FILEPATH,
        class: record.CLASS,
        classLib: record.CLASSLIB,
        baseClass: record.BASECLASS,
        mainProgram: record.MAINPROG,
      })),
    };
  }

  if (extension === '.scx' || extension === '.vcx') {
    const objects = dbf.records.map((record) => ({
      objName: record.OBJNAME,
      parent: record.PARENT,
      class: record.CLASS,
      classLib: record.CLASSLIB,
      baseClass: record.BASECLASS,
      objType: record.OBJTYPE,
      properties: record.PROPERTIES ?? '',
      methods: extractProcedures(record.METHODS ?? ''),
    }));
    return {
      ...summary,
      objects: objects.length,
      root: objects.find((object) => !object.parent || object.parent === '') ?? null,
      captions: objects
        .map((object) => {
          const caption = /^\s*Caption\s*=\s*"([^"]*)"/im.exec(object.properties);
          return caption ? { object: object.objName, caption: caption[1] } : null;
        })
        .filter(Boolean),
      eventHandlers: objects.reduce((total, object) => total + object.methods.length, 0),
      objectsDetail: objects
        .filter((object) => object.methods.length > 0 || object.classLib)
        .map((object) => ({
          objName: object.objName,
          class: object.class,
          classLib: object.classLib,
          baseClass: object.baseClass,
          methods: object.methods,
        })),
    };
  }

  return summary;
}

function walk(directory) {
  const result = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      result.push(...walk(full));
      continue;
    }
    if (/\.(dbf|dbc|pjx|scx|vcx)$/i.test(entry.name)) result.push(full);
  }
  return result;
}

if (!existsSync(sourceRoot)) {
  console.error(`No se encontró el proyecto original en ${sourceRoot}`);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });

const files = walk(sourceRoot).sort((a, b) => a.localeCompare(b));
const analysis = { sourceRoot, analyzedAt: new Date().toISOString(), files: {} };

for (const file of files) {
  const key = relative(sourceRoot, file).replace(/\\/g, '/');
  analysis.files[key] = analyzeFile(file);
  const info = analysis.files[key];
  console.log(
    `${key} => ${info.records ?? 0} registros, ${info.fieldCount ?? 0} campos` +
      (info.objects ? `, ${info.objects} objetos, ${info.eventHandlers} métodos` : '') +
      (info.items ? `, ${info.items.length} elementos del proyecto` : '')
  );
}

writeFileSync(join(outputDir, 'foxpro-inventory.json'), JSON.stringify(analysis, null, 2));
console.log(`\nInventario escrito en ${relative(projectRoot, join(outputDir, 'foxpro-inventory.json'))}`);
