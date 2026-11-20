const CLINICAL_LABELS: Record<string, string> = {
  color: 'Color',
  consistencia: 'Consistencia',
  mucus: 'Mucus',
  sangreOculta: 'Sangre Oculta',
  leucocitos: 'Leucocitos',
  hematies: 'Hematíes',
  bacterias: 'Bacterias',
  levaduras: 'Levaduras',
  macroscopico: 'Restos Macroscópicos',
  microscopico: 'Restos Microscópicos',
  observaciones: 'Observaciones',
  parasitos: 'Parásitos',
  aspecto: 'Aspecto',
  ph: 'pH',
  densidad: 'Densidad',
  nitritos: 'Nitritos',
  glucosa: 'Glucosa',
  proteina: 'Proteínas',
  pigmentosBiliares: 'Pigmentos Biliares',
  cuerposCetonicos: 'Cuerpos Cetónicos',
  urobilinogeno: 'Urobilinógeno',
  hemoglobina: 'Hemoglobina',
  celulasEpiteliales: 'Células Epiteliales',
  cristales: 'Cristales',
  cilindros: 'Cilindros',
  granulosos: 'Cilindros Granulosos',
  leucocitarios: 'Cilindros Leucocitarios',
  hematicos: 'Cilindros Hemáticos',
  hialinos: 'Cilindros Hialinos',
  otros: 'Otros Cilindros',
  sedimentos: 'Sedimentos / Cilindros',
  globulosRojos: 'Glóbulos Rojos',
  hematocrito: 'Hematócrito',
  vcm: 'V.C.M.',
  gbcm: 'Hb.C.M. (GBCM)',
  chbcm: 'C.Hb.C.M.',
  globulosBlancos: 'Glóbulos Blancos',
  neutrofilosBanda: 'Neutrófilos en Banda',
  neutrofilosSegmentados: 'Neutrófilos Segmentados',
  linfocitos: 'Linfocitos',
  eosinofilos: 'Eosinófilos',
  basofilos: 'Basófilos',
  monocitos: 'Monocitos',
  plaquetas: 'Plaquetas',
  eritrosedimentacion: 'Eritrosedimentación (VSG)',
  creatinina: 'Creatinina',
  acidoUrico: 'Ácido Úrico',
  nitrogenoUreico: 'Nitrógeno Ureico (BUN)',
  urea: 'Urea',
  colesterol: 'Colesterol Total',
  trigliceridos: 'Triglicéridos',
  colesterolHdl: 'Colesterol HDL',
  colesterolLdl: 'Colesterol LDL',
  got: 'Transaminasa GOT (AST)',
  gpt: 'Transaminasa GPT (ALT)',
  bilirrubinaTotal: 'Bilirrubina Total',
  bilirrubinaDirecta: 'Bilirrubina Directa',
  bilirrubinaIndirecta: 'Bilirrubina Indirecta',
  proteinasTotales: 'Proteínas Totales',
  albumina: 'Albúmina',
  globulina: 'Globulina',
  relacionAg: 'Relación A/G',
  glucosaPp: 'Glucosa Post-Prandial',
  glucosaAyunas: 'Glucosa en Ayunas',
  orinaAyunas: 'Orina en Ayunas',
  glucosa1h: 'Glucosa 1ª Hora',
  orina1h: 'Orina 1ª Hora',
  glucosa2h: 'Glucosa 2ª Hora',
  orina2h: 'Orina 2ª Hora',
  glucosa3h: 'Glucosa 3ª Hora',
  orina3h: 'Orina 3ª Hora',
  creatininaSangre24h: 'Creatinina en Sangre',
  creatininaOrina24h: 'Creatinina en Orina',
  volumenOrina24h: 'Volumen Orina 24 Horas',
  depuracionCreatinina24h: 'Depuración Creatinina 24 Horas',
  muestra: 'Muestra',
  tipoCultivo: 'Tipo de Cultivo',
  bacteriaAislada: 'Bacteria Aislada',
  recuentoColonias: 'Recuento de Colonias',
  examenRealizado: 'Examen Realizado',
};

export function calculateAgeFromBirthdate(
  fechaNacimiento?: string | null
): { anos: number; meses: number } {
  if (!fechaNacimiento) return { anos: 0, meses: 0 };
  const trimmed = fechaNacimiento.trim();
  let bYear = NaN;
  let bMonth = NaN;
  let bDay = NaN;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const dmyMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);

  if (isoMatch) {
    bYear = parseInt(isoMatch[1], 10);
    bMonth = parseInt(isoMatch[2], 10);
    bDay = parseInt(isoMatch[3], 10);
  } else if (dmyMatch) {
    bDay = parseInt(dmyMatch[1], 10);
    bMonth = parseInt(dmyMatch[2], 10);
    bYear = parseInt(dmyMatch[3], 10);
  } else {
    return { anos: 0, meses: 0 };
  }

  if (
    isNaN(bYear) ||
    isNaN(bMonth) ||
    isNaN(bDay) ||
    bYear < 1900 ||
    bMonth < 1 ||
    bMonth > 12 ||
    bDay < 1 ||
    bDay > 31
  ) {
    return { anos: 0, meses: 0 };
  }

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  const curDay = now.getDate();

  let years = curYear - bYear;
  let months = curMonth - bMonth;

  if (curDay < bDay) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    anos: Math.max(0, years),
    meses: Math.max(0, months),
  };
}

export function formatDateDDMMYYYY(
  raw: string | undefined | null,
  includeTime = false
): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}:\d{2}(?::\d{2})?))?/
  );
  if (!match) return trimmed;
  const [, yyyy, mm, dd, timePart] = match;
  if (includeTime && timePart) {
    return `${dd}/${mm}/${yyyy} ${timePart}`;
  }
  return `${dd}/${mm}/${yyyy}`;
}

export function formatFullAge(
  anos: number | undefined | null,
  meses?: number | undefined | null
): string {
  if ((anos === null || anos === undefined) && (meses === null || meses === undefined || meses === 0)) {
    return '—';
  }
  const y = anos ?? 0;
  const m = meses ?? 0;
  const yearsLabel = `${y} ${y === 1 ? 'año' : 'años'}`;
  if (m > 0) {
    const monthsLabel = `${m} ${m === 1 ? 'mes' : 'meses'}`;
    return `${yearsLabel} ${monthsLabel}`;
  }
  return yearsLabel;
}

export function normalizeSearchText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Evalúa si una búsqueda coincide por código ("Cod #x", "Cód. #x", "#x", "x")
 * o por cualquiera de los campos de texto (ignorando tildes y mayúsculas).
 */
export function matchesSearchWithCode(
  rawQuery: string,
  code: number | string | undefined | null,
  textFields: unknown[]
): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;

  const codeStr = code !== null && code !== undefined ? String(code).trim() : '';

  // Si el usuario está escribiendo apenas el prefijo "cod", "cod.", "cod #" o "#"
  if (/^(?:cod(?:igo)?\.?\s*#?|#)$/.test(q)) {
    return true;
  }

  // Si el usuario busca explícitamente por formato "Cod #x", "Cód. #x", "Codigo x" o "#x"
  const explicitCodeMatch = q.match(/^(?:cod(?:igo)?\.?\s*#?\s*|#\s*)(\d+)(?:\s*-\s*(.*))?$/);
  if (explicitCodeMatch) {
    const targetCode = explicitCodeMatch[1];
    const restText = explicitCodeMatch[2]?.trim();
    if (restText) {
      return (
        codeStr === targetCode &&
        textFields.some((f) => normalizeSearchText(f).includes(restText))
      );
    }
    return codeStr === targetCode;
  }

  // Búsqueda general por número o texto
  if (codeStr && codeStr.includes(q)) {
    return true;
  }

  const combinedCodeLabels = codeStr
    ? `cod #${codeStr} cod. #${codeStr} codigo ${codeStr} #${codeStr}`
    : '';
  if (combinedCodeLabels && combinedCodeLabels.includes(q)) {
    return true;
  }

  return textFields.some((field) => normalizeSearchText(field).includes(q));
}

export function formatClinicalLabel(key: string): string {
  if (CLINICAL_LABELS[key]) return CLINICAL_LABELS[key];
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .trim();
}

export function formatClinicalValue(key: string, value: unknown): string | null {
  if (value === null || value === undefined) return null;

  const isParasitos = key.toLowerCase().includes('parasito');

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === '{}' || trimmed === '[]' || trimmed === '[object Object]') {
      return isParasitos ? 'NO SE OBSERVAN PARÁSITOS' : null;
    }
    return trimmed;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  if (Array.isArray(value)) {
    const formattedItems = value
      .map((item) => {
        if (item === null || item === undefined) return '';
        if (typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const nombre = obj.nombre || obj.parasito || obj.name || '';
          const detalle = Object.entries(obj)
            .filter(
              ([k, v]) =>
                !['nombre', 'parasito', 'name'].includes(k) &&
                v !== null &&
                v !== undefined &&
                String(v).trim() !== '' &&
                String(v) !== '0'
            )
            .map(([k, v]) => `${formatClinicalLabel(k)}: ${v}`)
            .join(', ');
          if (nombre && detalle) return `${nombre} (${detalle})`;
          if (nombre) return String(nombre);
          return detalle;
        }
        return String(item).trim();
      })
      .filter((s) => s.length > 0 && s !== '[object Object]');

    if (formattedItems.length === 0) {
      return isParasitos ? 'NO SE OBSERVAN PARÁSITOS' : null;
    }
    return formattedItems.join(' · ');
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([, v]) =>
        v !== null &&
        v !== undefined &&
        String(v).trim() !== '' &&
        String(v) !== '0' &&
        String(v) !== 'false' &&
        String(v) !== '{}' &&
        String(v) !== '[]' &&
        String(v) !== '[object Object]'
    );

    if (entries.length === 0) {
      return isParasitos ? 'NO SE OBSERVAN PARÁSITOS' : null;
    }

    return entries
      .map(([k, v]) => {
        const subVal = typeof v === 'object' ? formatClinicalValue(k, v) : String(v).trim();
        return subVal ? `${formatClinicalLabel(k)}: ${subVal}` : '';
      })
      .filter(Boolean)
      .join(' · ');
  }

  return null;
}
