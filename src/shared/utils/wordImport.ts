import { ExamTypeKey, Patient } from '../types';
import { normalizeSearchText } from './formatters';

export interface WordMappedResult {
  detectedCategory: ExamTypeKey;
  detectedPatientId?: number;
  detectedPatientName?: string;
  mappedDetails: Record<string, string>;
  rawText: string;
  matchedFieldsCount: number;
}

/**
 * Extrae el texto plano de un archivo Word (.docx, .doc, .rtf o .txt).
 * Los archivos .docx son contenedores ZIP con `word/document.xml`.
 */
export async function extractTextFromWordFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Verificar firma ZIP (PK\x03\x04) correspondiente a .docx
  if (
    bytes.length > 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  ) {
    const xmlText = await extractDocxDocumentXml(bytes);
    if (xmlText) {
      return parseWordXmlToText(xmlText);
    }
  }

  // Fallback para .doc binario, .rtf o .txt
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let raw = decoder.decode(bytes);

  // Si es RTF, limpiar comandos básicos RTF
  if (raw.trimStart().startsWith('{\\rtf')) {
    raw = raw
      .replace(/\\par\b/g, '\n')
      .replace(/\\tab\b/g, '\t')
      .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16))
      )
      .replace(/\\[a-zA-Z]+-?\d*\s?/g, '')
      .replace(/[{}]/g, '');
  } else if (file.name.toLowerCase().endsWith('.doc')) {
    // Extraer secuencias legibles de archivos .doc antiguos
    const latin = new TextDecoder('windows-1252').decode(bytes);
    const chunks =
      latin.match(/[\x20-\x7e\xa0-\xff\r\n\t]{4,}/g)?.filter((s) => {
        const t = s.trim();
        return (
          t.length >= 3 &&
          !t.includes('Microsoft') &&
          !t.includes('Word.Document') &&
          !t.includes('Normal.dot')
        );
      }) || [];
    raw = chunks.join('\n');
  }

  return raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

async function extractDocxDocumentXml(bytes: Uint8Array): Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;

  while (offset + 30 <= bytes.length) {
    const signature = view.getUint32(offset, true);
    if (signature !== 0x04034b50) {
      break;
    }

    const generalFlag = view.getUint16(offset + 6, true);
    const compressionMethod = view.getUint16(offset + 8, true);
    let compressedSize = view.getUint32(offset + 18, true);
    const fileNameLength = view.getUint16(offset + 26, true);
    const extraFieldLength = view.getUint16(offset + 28, true);

    const fileNameBytes = bytes.subarray(offset + 30, offset + 30 + fileNameLength);
    const fileName = new TextDecoder('utf-8').decode(fileNameBytes);
    const dataStart = offset + 30 + fileNameLength + extraFieldLength;

    // Si el tamaño comprimido está en el Data Descriptor (bit 3 activo) y es 0 en cabecera,
    // buscar la siguiente firma PK
    if (compressedSize === 0 && (generalFlag & 0x08) !== 0) {
      let nextPk = dataStart;
      while (nextPk + 4 <= bytes.length) {
        if (
          bytes[nextPk] === 0x50 &&
          bytes[nextPk + 1] === 0x4b &&
          (bytes[nextPk + 2] === 0x03 ||
            bytes[nextPk + 2] === 0x01 ||
            bytes[nextPk + 2] === 0x07)
        ) {
          break;
        }
        nextPk++;
      }
      compressedSize = Math.max(0, nextPk - dataStart);
    }

    const compressedData = bytes.subarray(dataStart, dataStart + compressedSize);

    if (fileName === 'word/document.xml') {
      if (compressionMethod === 0) {
        return new TextDecoder('utf-8').decode(compressedData);
      }
      if (compressionMethod === 8 && typeof DecompressionStream !== 'undefined') {
        try {
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          writer.write(new Uint8Array(compressedData));
          writer.close();
          const decompressedBuffer = await new Response(ds.readable).arrayBuffer();
          return new TextDecoder('utf-8').decode(decompressedBuffer);
        } catch {
          return null;
        }
      }
    }

    offset = dataStart + compressedSize;
    if ((generalFlag & 0x08) !== 0 && offset + 16 <= bytes.length) {
      const maybeDescriptor = view.getUint32(offset, true);
      if (maybeDescriptor === 0x08074b50) {
        offset += 16;
      }
    }
  }

  return null;
}

function parseWordXmlToText(xml: string): string {
  const withBreaks = xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<w:cr[^>]*\/>/g, '\n')
    .replace(/<w:tab[^>]*\/>/g, '\t')
    .replace(/<\/w:tc>/g, '\t')
    .replace(/<\/w:tr>/g, '\n');

  const withoutTags = withBreaks.replace(/<[^>]+>/g, '');
  const decoded = withoutTags
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");

  return decoded
    .split('\n')
    .map((line) => line.replace(/\t+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

function extractValueAfterColon(line: string): string {
  const idx = line.indexOf(':');
  if (idx >= 0) {
    return line.slice(idx + 1).trim();
  }
  return '';
}

function extractNumber(text: string): string {
  const clean = text.replace(/,/g, '');
  const m = clean.match(/(\d+(?:\.\d+)?)/);
  return m ? m[1] : '';
}

/**
 * Analiza el texto extraído de Word, detecta automáticamente la categoría clínica
 * (HECES, ORINA, HEMATOLOGIA, QUIMICA, BACTERIOLOGIA o DIVERSOS), el paciente (si figura)
 * y mapea los parámetros al formulario correspondiente.
 */
export function mapWordTextToClinicalResult(
  rawText: string,
  patients: Patient[] = []
): WordMappedResult {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const normFull = normalizeSearchText(rawText);

  // 1. Detectar paciente si aparece en el documento
  let detectedPatientId: number | undefined;
  let detectedPatientName: string | undefined;

  for (const line of lines) {
    const normLine = normalizeSearchText(line);
    const codeMatch = normLine.match(
      /(?:codigo\s*de\s*paciente|cod\.?\s*paciente|expediente)\s*:?\s*#?(\d+)/
    );
    if (codeMatch) {
      const codeNum = parseInt(codeMatch[1], 10);
      const found = patients.find((p) => (p.legacyId ?? p.id) === codeNum || p.id === codeNum);
      if (found && found.id) {
        detectedPatientId = found.id;
        detectedPatientName = `${found.nombres} ${found.apellidos}`;
        break;
      }
    }

    if (normLine.startsWith('paciente:') || normLine.startsWith('nombre:')) {
      const rawName = extractValueAfterColon(line)
        .replace(/\b(?:edad|sexo|codigo|fecha)\b.*$/i, '')
        .replace(/,/g, ' ')
        .trim();
      const normName = normalizeSearchText(rawName);
      if (normName.length >= 3) {
        const found = patients.find((p) => {
          const full1 = normalizeSearchText(`${p.nombres} ${p.apellidos}`);
          const full2 = normalizeSearchText(`${p.apellidos} ${p.nombres}`);
          return (
            full1.includes(normName) ||
            full2.includes(normName) ||
            normName.includes(full1)
          );
        });
        if (found && found.id) {
          detectedPatientId = found.id;
          detectedPatientName = `${found.nombres} ${found.apellidos}`;
        }
      }
    }
  }

  // 2. Puntuar cada categoría según palabras clave clínicas en el documento
  const scores: Record<ExamTypeKey, number> = {
    HECES: 0,
    ORINA: 0,
    HEMATOLOGIA: 0,
    QUIMICA: 0,
    INMUNOLOGIA: 0,
    BACTERIOLOGIA: 0,
    DIVERSOS: 0,
  };

  if (
    normFull.includes('examen de heces') ||
    normFull.includes('general de heces') ||
    normFull.includes('coprologia')
  ) {
    scores.HECES += 6;
  }
  for (const kw of [
    'consistencia',
    'mucus',
    'restos macroscopicos',
    'restos microscopicos',
    'levaduras',
    'protozoos',
    'quistes',
    'no se observan parasitos',
  ]) {
    if (normFull.includes(kw)) scores.HECES += 2;
  }

  if (
    normFull.includes('examen de orina') ||
    normFull.includes('general de orina') ||
    normFull.includes('urianalisis') ||
    normFull.includes('uroanalisis')
  ) {
    scores.ORINA += 6;
  }
  for (const kw of [
    'aspecto',
    'densidad',
    'nitritos',
    'pigmentos biliares',
    'cuerpos cetonicos',
    'urobilinogeno',
    'celulas epiteliales',
  ]) {
    if (normFull.includes(kw)) scores.ORINA += 2;
  }

  if (normFull.includes('hematologia') || normFull.includes('hemograma')) {
    scores.HEMATOLOGIA += 6;
  }
  for (const kw of [
    'globulos rojos',
    'globulos blancos',
    'hematocrito',
    'neutrofilos',
    'linfocitos',
    'eosinofilos',
    'plaquetas',
    'eritrosedimentacion',
    'v.c.m',
    'vcm',
  ]) {
    if (normFull.includes(kw)) scores.HEMATOLOGIA += 2;
  }

  if (normFull.includes('quimica sanguinea') || normFull.includes('examen de quimica')) {
    scores.QUIMICA += 6;
  }
  for (const kw of [
    'colesterol',
    'trigliceridos',
    'acido urico',
    'acidourico',
    'nitrogeno ureico',
    'nitrogenoureico',
    'transaminasa',
    'bilirrubina',
    'albumina',
    'globulina',
    'relacion a/g',
    'relacionag',
  ]) {
    if (normFull.includes(kw)) scores.QUIMICA += 2;
  }

  if (
    normFull.includes('bacteriologia') ||
    normFull.includes('antibiograma') ||
    normFull.includes('urocultivo') ||
    normFull.includes('coprocultivo')
  ) {
    scores.BACTERIOLOGIA += 6;
  }
  for (const kw of [
    'bacteria aislada',
    'microorganismo',
    'recuento de colonias',
    'ufc/ml',
    'sensible',
    'resistente',
    'tipo de cultivo',
  ]) {
    if (normFull.includes(kw)) scores.BACTERIOLOGIA += 2;
  }

  if (
    normFull.includes('inmunologia') ||
    normFull.includes('antigenos febriles') ||
    normFull.includes('proteina c reactiva') ||
    normFull.includes('proteina "c" reactiva') ||
    normFull.includes('latex r.a') ||
    normFull.includes('anti-estreptolisina') ||
    normFull.includes('antiestreptolisina') ||
    normFull.includes('tifico o') ||
    normFull.includes('brucella abortus') ||
    normFull.includes('proteus ox')
  ) {
    scores.INMUNOLOGIA += 7;
  }

  if (
    normFull.includes('examen diversos') ||
    normFull.includes('examenes diversos') ||
    normFull.includes('examen realizado:') ||
    normFull.includes('depuracion de creatinina') ||
    normFull.includes('orina de 24 horas')
  ) {
    scores.DIVERSOS += 7;
  }

  // Elegir la categoría con mayor puntaje (por defecto DIVERSOS si es texto libre)
  let detectedCategory: ExamTypeKey = 'DIVERSOS';
  let maxScore = scores.DIVERSOS;
  for (const cat of Object.keys(scores) as ExamTypeKey[]) {
    if (scores[cat] > maxScore && scores[cat] >= 3) {
      maxScore = scores[cat];
      detectedCategory = cat;
    }
  }

  // 3. Mapear los campos según la categoría detectada
  let mappedDetails: Record<string, string> = {};
  let matchedFieldsCount = 0;

  if (detectedCategory === 'HECES') {
    mappedDetails = {
      color: 'CAFE',
      consistencia: 'PASTOSA',
      mucus: 'NEGATIVO',
      sangreOculta: 'NEGATIVO',
      leucocitos: '0-1',
      hematies: '0-1',
      bacterias: 'ESCASAS',
      levaduras: 'NO SE OBSERVAN',
      macroscopico: 'MODERADOS',
      microscopico: 'MODERADOS',
      observaciones: 'NO SE OBSERVAN PARASITOS',
    };
    const rules: Array<[string, RegExp]> = [
      ['color', /^color\s*:?\s*(.+)$/i],
      ['consistencia', /^consistencia\s*:?\s*(.+)$/i],
      ['mucus', /^moco|^mucus\s*:?\s*(.+)$/i],
      ['sangreOculta', /^sangre\s*oculta\s*:?\s*(.+)$/i],
      ['leucocitos', /^leucocitos\s*:?\s*(.+)$/i],
      ['hematies', /^hemat[ií]es\s*:?\s*(.+)$/i],
      ['bacterias', /^bacterias\s*:?\s*(.+)$/i],
      ['levaduras', /^levaduras\s*:?\s*(.+)$/i],
      ['macroscopico', /^(?:restos\s*)?macrosc[oó]picos?\s*:?\s*(.+)$/i],
      ['microscopico', /^(?:restos\s*)?microsc[oó]picos?\s*:?\s*(.+)$/i],
      ['observaciones', /^(?:observaciones|par[aá]sitos|resultado)\s*:?\s*(.+)$/i],
    ];
    for (const line of lines) {
      for (const [field, regex] of rules) {
        const m = line.match(regex);
        if (m && m[1]) {
          mappedDetails[field] = m[1].trim().toUpperCase();
          matchedFieldsCount++;
        }
      }
    }
  } else if (detectedCategory === 'ORINA') {
    mappedDetails = {
      color: 'AMARILLO',
      aspecto: 'LIMPIO',
      ph: '6.5',
      densidad: '1015',
      nitritos: 'NEGATIVO',
      glucosa: 'NORMAL',
      proteina: 'NEGATIVO',
      pigmentosBiliares: 'NEGATIVO',
      cuerposCetonicos: 'NEGATIVO',
      urobilinogeno: 'NORMAL',
      hemoglobina: 'NEGATIVO',
      sangreOculta: 'NEGATIVO',
      hematies: '0-1',
      leucocitos: '1-2',
      celulasEpiteliales: 'ESCASAS',
      bacterias: 'ESCASAS',
      observaciones: '',
    };
    const rules: Array<[string, RegExp, boolean?]> = [
      ['color', /^color\s*:?\s*(.+)$/i],
      ['aspecto', /^aspecto\s*:?\s*(.+)$/i],
      ['ph', /^(?:reacci[oó]n\s*\(?ph\)?|ph)\s*:?\s*(.+)$/i, true],
      ['densidad', /^densidad\s*:?\s*(.+)$/i, true],
      ['nitritos', /^nitritos\s*:?\s*(.+)$/i],
      ['glucosa', /^glucosa\s*:?\s*(.+)$/i],
      ['proteina', /^prote[ií]nas?\s*:?\s*(.+)$/i],
      ['pigmentosBiliares', /^pigmentos\s*biliares\s*:?\s*(.+)$/i],
      ['cuerposCetonicos', /^cuerpos\s*cet[oó]nicos\s*:?\s*(.+)$/i],
      ['urobilinogeno', /^urobilin[oó]geno\s*:?\s*(.+)$/i],
      ['hemoglobina', /^hemoglobina\s*:?\s*(.+)$/i],
      ['sangreOculta', /^sangre\s*oculta\s*:?\s*(.+)$/i],
      ['hematies', /^hemat[ií]es\s*:?\s*(.+)$/i],
      ['leucocitos', /^leucocitos\s*:?\s*(.+)$/i],
      ['celulasEpiteliales', /^c[eé]lulas\s*epiteliales\s*:?\s*(.+)$/i],
      ['bacterias', /^bacterias\s*:?\s*(.+)$/i],
      ['observaciones', /^observaciones\s*:?\s*(.+)$/i],
    ];
    for (const line of lines) {
      for (const [field, regex, isNum] of rules) {
        const m = line.match(regex);
        if (m && m[1]) {
          const val = isNum ? extractNumber(m[1]) || m[1].trim() : m[1].trim().toUpperCase();
          mappedDetails[field] = val;
          matchedFieldsCount++;
        }
      }
    }
  } else if (detectedCategory === 'HEMATOLOGIA') {
    mappedDetails = {
      globulosRojos: '',
      hemoglobina: '',
      hematocrito: '',
      vcm: '',
      gbcm: '',
      chbcm: '',
      globulosBlancos: '',
      neutrofilosSegmentados: '',
      linfocitos: '',
      monocitos: '',
      eosinofilos: '',
      plaquetas: '',
      observaciones: '',
    };
    const rules: Array<[string, RegExp, boolean?]> = [
      ['globulosRojos', /^gl[oó]bulos\s*rojos\s*:?\s*(.+)$/i, true],
      ['hemoglobina', /^hemoglobina\s*:?\s*(.+)$/i, true],
      ['hematocrito', /^hemat[oó]crito\s*:?\s*(.+)$/i, true],
      ['vcm', /^v\.?\s*c\.?\s*m\.?\s*:?\s*(.+)$/i, true],
      ['gbcm', /^(?:hb\.?\s*c\.?\s*m\.?|gbcm)\s*:?\s*(.+)$/i, true],
      ['chbcm', /^c\.?\s*hb\.?\s*c\.?\s*m\.?\s*:?\s*(.+)$/i, true],
      ['globulosBlancos', /^gl[oó]bulos\s*blancos\s*:?\s*(.+)$/i, true],
      ['neutrofilosSegmentados', /^neutr[oó]filos(?:\s*segmentados)?\s*:?\s*(.+)$/i, true],
      ['linfocitos', /^linfocitos\s*:?\s*(.+)$/i, true],
      ['monocitos', /^monocitos\s*:?\s*(.+)$/i, true],
      ['eosinofilos', /^eosin[oó]filos\s*:?\s*(.+)$/i, true],
      ['plaquetas', /^plaquetas\s*:?\s*(.+)$/i, true],
      ['observaciones', /^observaciones\s*:?\s*(.+)$/i, false],
    ];
    for (const line of lines) {
      for (const [field, regex, isNum] of rules) {
        const m = line.match(regex);
        if (m && m[1]) {
          mappedDetails[field] = isNum ? extractNumber(m[1]) : m[1].trim();
          matchedFieldsCount++;
        }
      }
    }
    const gr = parseFloat(mappedDetails.globulosRojos || '0');
    const hb = parseFloat(mappedDetails.hemoglobina || '0');
    const hto = parseFloat(mappedDetails.hematocrito || '0');
    if (gr > 0 && hto > 0 && !mappedDetails.vcm) {
      mappedDetails.vcm = ((hto * 10000000) / gr).toFixed(1);
    }
    if (gr > 0 && hb > 0 && !mappedDetails.gbcm) {
      mappedDetails.gbcm = ((hb * 10000000) / gr).toFixed(1);
    }
    if (hto > 0 && hb > 0 && !mappedDetails.chbcm) {
      mappedDetails.chbcm = ((hb * 100) / hto).toFixed(1);
    }
  } else if (detectedCategory === 'QUIMICA') {
    mappedDetails = {
      glucosa: '',
      colesterol: '',
      trigliceridos: '',
      nitrogenoUreico: '',
      urea: '',
      creatinina: '',
      acidoUrico: '',
      proteinasTotales: '',
      albumina: '',
      globulina: '',
      relacionAg: '',
      bilirrubinaTotal: '',
      bilirrubinaDirecta: '',
      bilirrubinaIndirecta: '',
      observaciones: '',
    };
    const rules: Array<[string, RegExp, boolean?]> = [
      ['glucosa', /^glucosa(?:\s+en\s+sangre|\s+ayunas|\s+basal)?\s*:?\s*(.+)$/i, true],
      ['colesterol', /^colesterol(?:\s*total)?\s*:?\s*(.+)$/i, true],
      ['trigliceridos', /^triglic[eé]ridos\s*:?\s*(.+)$/i, true],
      ['nitrogenoUreico', /^(?:nitr[oó]geno\s*ureico|bun)(?:\s*\(bun\))?\s*:?\s*(.+)$/i, true],
      ['urea', /^urea\s*:?\s*(.+)$/i, true],
      ['creatinina', /^creatinina(?:\s+en\s+sangre|\s+s[eé]rica)?\s*:?\s*(.+)$/i, true],
      ['acidoUrico', /^[aá]cido\s*[uú]rico\s*:?\s*(.+)$/i, true],
      ['proteinasTotales', /^prote[ií]nas?\s*totales\s*:?\s*(.+)$/i, true],
      ['albumina', /^alb[uú]mina\s*:?\s*(.+)$/i, true],
      ['globulina', /^globulina\s*:?\s*(.+)$/i, true],
      ['relacionAg', /^relaci[oó]n\s*a\s*[\/\-]?\s*g\s*:?\s*(.+)$/i, true],
      ['bilirrubinaTotal', /^bilirrubina\s*total\s*:?\s*(.+)$/i, true],
      ['bilirrubinaDirecta', /^bilirrubina\s*directa\s*:?\s*(.+)$/i, true],
      ['bilirrubinaIndirecta', /^bilirrubina\s*indirecta\s*:?\s*(.+)$/i, true],
      ['observaciones', /^(?:observaciones|nota|resultado)\s*:?\s*(.+)$/i, false],
    ];
    for (const line of lines) {
      for (const [field, regex, isNum] of rules) {
        const m = line.match(regex);
        if (m && m[1]) {
          mappedDetails[field] = isNum ? extractNumber(m[1]) : m[1].trim();
          matchedFieldsCount++;
        }
      }
    }
    const bun = parseFloat(mappedDetails.nitrogenoUreico || '0');
    if (bun > 0 && !mappedDetails.urea) {
      mappedDetails.urea = (bun * 2.14).toFixed(2);
    }
    const pt = parseFloat(mappedDetails.proteinasTotales || '0');
    const alb = parseFloat(mappedDetails.albumina || '0');
    if (pt > 0 && alb > 0 && pt >= alb) {
      const glob = pt - alb;
      if (!mappedDetails.globulina) mappedDetails.globulina = glob.toFixed(2);
      if (glob > 0 && !mappedDetails.relacionAg) {
        mappedDetails.relacionAg = (alb / glob).toFixed(2);
      }
    }
    const bt = parseFloat(mappedDetails.bilirrubinaTotal || '0');
    const bd = parseFloat(mappedDetails.bilirrubinaDirecta || '0');
    if (bt > 0 && bt >= bd && !mappedDetails.bilirrubinaIndirecta) {
      mappedDetails.bilirrubinaIndirecta = (bt - bd).toFixed(2);
    }
  } else if (detectedCategory === 'BACTERIOLOGIA') {
    mappedDetails = {
      muestra: 'ORINA',
      tipoCultivo: 'UROCULTIVO',
      bacteriaAislada: '',
      recuentoColonias: '',
      observaciones: '',
    };
    const obsLines: string[] = [];
    for (const line of lines) {
      const norm = normalizeSearchText(line);
      if (norm.startsWith('muestra:') || norm.startsWith('tipo de muestra:')) {
        mappedDetails.muestra = extractValueAfterColon(line).toUpperCase();
        matchedFieldsCount++;
      } else if (
        norm.startsWith('examen / cultivo:') ||
        norm.startsWith('tipo de cultivo:') ||
        norm.startsWith('tipocultivo') ||
        norm.startsWith('cultivo:')
      ) {
        mappedDetails.tipoCultivo = extractValueAfterColon(line).toUpperCase();
        matchedFieldsCount++;
      } else if (
        norm.startsWith('bacteria aislada:') ||
        norm.startsWith('bacteriaaislada') ||
        norm.startsWith('microorganismo:') ||
        norm.startsWith('aislamiento')
      ) {
        mappedDetails.bacteriaAislada = extractValueAfterColon(line).toUpperCase();
        matchedFieldsCount++;
      } else if (norm.startsWith('recuento')) {
        mappedDetails.recuentoColonias = extractValueAfterColon(line);
        matchedFieldsCount++;
      } else if (
        norm.startsWith('sensible') ||
        norm.startsWith('sensibilidad') ||
        norm.startsWith('resistente') ||
        norm.startsWith('resistencia') ||
        norm.startsWith('observaciones')
      ) {
        obsLines.push(line);
        matchedFieldsCount++;
      }
    }
    if (obsLines.length > 0) {
      mappedDetails.observaciones = obsLines.join('\n');
    }
  } else {
    // DIVERSOS
    let examenRealizado = '';
    let muestra = '';
    const bodyLines: string[] = [];
    let insideResultado = false;

    for (const line of lines) {
      const norm = normalizeSearchText(line);
      // Ignorar líneas de membrete institucional o caja de paciente
      if (
        norm.includes('laboratorio clinico maria auxiliadora') ||
        norm.includes('avenida norte y pasaje don rua') ||
        norm.startsWith('regente:') ||
        norm.startsWith('j.v.p.l.c') ||
        norm.startsWith('paciente:') ||
        norm.startsWith('direccion:') ||
        norm.startsWith('telefono:') ||
        norm.startsWith('fecha de examen') ||
        norm === 'examen diversos' ||
        norm === 'responsable' ||
        norm.startsWith('f.)')
      ) {
        continue;
      }

      if (
        norm.startsWith('examen realizado:') ||
        norm.startsWith('examenrealizado:') ||
        norm.startsWith('examen:')
      ) {
        examenRealizado = extractValueAfterColon(line).toUpperCase();
        matchedFieldsCount++;
        continue;
      }
      if (norm.startsWith('muestra:')) {
        muestra = extractValueAfterColon(line).toUpperCase();
        matchedFieldsCount++;
        continue;
      }
      if (norm.startsWith('resultado:') || norm.startsWith('observaciones:')) {
        insideResultado = true;
        const after = extractValueAfterColon(line);
        if (after) bodyLines.push(after);
        matchedFieldsCount++;
        continue;
      }

      if (insideResultado || (!norm.includes('codigo de paciente') && !norm.includes('codigo examen'))) {
        bodyLines.push(line);
      }
    }

    if (!examenRealizado && bodyLines.length > 0) {
      examenRealizado = bodyLines[0].toUpperCase();
    }

    mappedDetails = {
      examenRealizado:
        examenRealizado || (detectedCategory === 'INMUNOLOGIA' ? 'INMUNOLOGÍA' : 'EXAMEN ESPECIAL'),
      muestra: muestra || (detectedCategory === 'INMUNOLOGIA' ? 'SANGRE' : 'MUESTRA CLINICA'),
      observaciones: bodyLines.join('\n').trim(),
    };
    if (bodyLines.length > 0) matchedFieldsCount++;
  }

  // Si una categoría estructurada (QUIMICA / HEMATOLOGIA / BACTERIOLOGIA) no encontró campos específicos,
  // reasignar a DIVERSOS para conservar todo el contenido del documento Word sin perder valores.
  if (
    (detectedCategory === 'QUIMICA' ||
      detectedCategory === 'HEMATOLOGIA' ||
      detectedCategory === 'BACTERIOLOGIA') &&
    matchedFieldsCount === 0
  ) {
    detectedCategory = 'DIVERSOS';
    let examenRealizado = '';
    let muestra = '';
    const bodyLines: string[] = [];

    for (const line of lines) {
      const norm = normalizeSearchText(line);
      if (
        norm.includes('laboratorio clinico maria auxiliadora') ||
        norm.includes('avenida norte y pasaje don rua') ||
        norm.startsWith('regente:') ||
        norm.startsWith('j.v.p.l.c') ||
        norm.startsWith('paciente:') ||
        norm.startsWith('direccion:') ||
        norm.startsWith('telefono:') ||
        norm.startsWith('fecha de examen') ||
        norm === 'responsable' ||
        norm.startsWith('f.)')
      ) {
        continue;
      }
      if (norm.startsWith('examen realizado:') || norm.startsWith('examen:')) {
        examenRealizado = extractValueAfterColon(line).toUpperCase();
        continue;
      }
      if (norm.startsWith('muestra:')) {
        muestra = extractValueAfterColon(line).toUpperCase();
        continue;
      }
      bodyLines.push(line);
    }

    mappedDetails = {
      examenRealizado: examenRealizado || (bodyLines[0]?.toUpperCase() ?? 'EXAMEN ESPECIAL'),
      muestra: muestra || 'MUESTRA CLINICA',
      observaciones: bodyLines.join('\n').trim(),
    };
    matchedFieldsCount = bodyLines.length > 0 ? 1 : 0;
  }

  return {
    detectedCategory,
    detectedPatientId,
    detectedPatientName,
    mappedDetails,
    rawText,
    matchedFieldsCount,
  };
}
