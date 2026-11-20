import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import {
  fetchResults,
  fetchSettings,
  fetchPatients,
} from '../../infrastructure/tauri-commands';
import { ExamResult, ClinicSettings, Patient } from '../../shared/types';
import {
  formatClinicalLabel,
  formatClinicalValue,
  formatDateDDMMYYYY,
  matchesSearchWithCode,
} from '../../shared/utils/formatters';
import { GoogleSearchBar } from '../../shared/components/GoogleSearchBar';

function formatFoxProDateTime(raw: string): string {
  if (!raw) return '';
  const match = raw
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return raw;
  const [, yyyy, mm, dd, hhStr = '08', minStr = '00', secStr = '00'] = match;
  let hh = parseInt(hhStr, 10);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  if (hh === 0) hh = 12;
  else if (hh > 12) hh -= 12;
  const hhFormatted = String(hh).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hhFormatted}:${minStr}:${secStr} ${ampm}`;
}

function getExamTitles(tipo: string): { title: string; codeLabel: string } {
  switch (tipo.toUpperCase()) {
    case 'DIVERSOS':
      return { title: 'Exámen Diversos', codeLabel: 'Código Examen Diversos' };
    case 'HECES':
      return { title: 'Exámen General de Heces', codeLabel: 'Código Exámen de Heces' };
    case 'ORINA':
      return { title: 'Exámen General de Orina', codeLabel: 'Código Exámen de Orina' };
    case 'HEMATOLOGIA':
      return { title: 'Exámen de Hematología', codeLabel: 'Código Examen Hematología' };
    case 'QUIMICA':
      return { title: 'Exámen de Química', codeLabel: 'Código Examen Química' };
    case 'BACTERIOLOGIA':
      return { title: 'Exámen de Bacteriología', codeLabel: 'Código Examen Bacteriología' };
    case 'INMUNOLOGIA':
      return { title: 'Exámen de Inmunología', codeLabel: 'Código Examen Inmunología' };
    default:
      return { title: `Exámen ${tipo}`, codeLabel: `Código Examen ${tipo}` };
  }
}

const PROTOZOA_REPORT_ROWS = [
  {
    label: 'Entamoeba histolytica',
    italic: true,
    qKeys: ['Entamoeba histolytica quistes'],
    aKeys: ['Entamoeba histolytica activos'],
  },
  {
    label: 'Entamoeba coli',
    italic: true,
    qKeys: ['Entamoeba coli quistes'],
    aKeys: ['Entamoeba coli activos'],
  },
  {
    label: 'Giardia lamblia',
    italic: true,
    qKeys: ['Giardia lamblia quistes'],
    aKeys: ['Giardia lamblia activos'],
  },
  {
    label: 'Chilomastix mesnili',
    italic: true,
    qKeys: ['Chilomastix quistes', 'Chilomastix mesnili quistes'],
    aKeys: ['Chilomastix activos', 'Chilomastix mesnili activos'],
  },
  {
    label: 'Endolimax nana',
    italic: true,
    qKeys: ['Endolimax nana quistes'],
    aKeys: ['Endolimax nana activos'],
  },
  {
    label: 'Otros',
    italic: false,
    qKeys: ['Otros quistes'],
    aKeys: ['Otros activos'],
  },
];

const METAZOA_REPORT_ROWS = [
  {
    label: 'Ascaris lumbricoides',
    italic: true,
    hKeys: ['Ascaris huevos', 'Ascaris lumbricoides huevos'],
    lKeys: ['Ascaris larvas', 'Ascaris lumbricoides larvas'],
  },
  {
    label: 'Trichuris trichiura',
    italic: true,
    hKeys: ['Trichuris huevos', 'Trichuris trichiura huevos'],
    lKeys: ['Trichuris larvas', 'Trichuris trichiura larvas'],
  },
  {
    label: 'Uncinaria sp',
    italic: true,
    hKeys: ['Uncinaria huevos'],
    lKeys: ['Uncinaria larvas'],
  },
  {
    label: 'Hymenolepis nana',
    italic: true,
    hKeys: ['Hymenolepis huevos', 'Hymenolepis nana huevos'],
    lKeys: ['Hymenolepis larvas', 'Hymenolepis nana larvas'],
  },
  {
    label: 'Strongyloides stercoralis',
    italic: true,
    hKeys: ['Strongyloides huevos', 'Strongyloides stercoralis huevos'],
    lKeys: ['Strongyloides larvas', 'Strongyloides stercoralis larvas'],
  },
  {
    label: 'Otros',
    italic: false,
    hKeys: ['Otros huevos'],
    lKeys: ['Otras larvas', 'Otros larvas'],
  },
];

function isNegativeOrEmptyFinding(raw: unknown): boolean {
  if (raw === null || raw === undefined) return true;
  const trimmed = String(raw).trim();
  return (
    trimmed.length === 0 ||
    /^-+$/.test(trimmed) ||
    /^no\s+se\s+observan?(\s+par[aá]sitos)?$/i.test(trimmed)
  );
}

function parseStructuredDetailMap(
  mapVal: unknown,
  stringOrObjVal: unknown
): Record<string, string> {
  const out: Record<string, string> = {};
  if (mapVal && typeof mapVal === 'object' && !Array.isArray(mapVal)) {
    for (const [k, v] of Object.entries(mapVal as Record<string, unknown>)) {
      if (v != null && String(v).trim() !== '') {
        out[k] = String(v).trim();
      }
    }
  }
  if (stringOrObjVal && typeof stringOrObjVal === 'object' && !Array.isArray(stringOrObjVal)) {
    for (const [k, v] of Object.entries(stringOrObjVal as Record<string, unknown>)) {
      if (v != null && String(v).trim() !== '' && !(k in out)) {
        out[k] = String(v).trim();
      }
    }
    return out;
  }
  if (Object.keys(out).length === 0 && typeof stringOrObjVal === 'string') {
    const trimmed = stringOrObjVal.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        for (const [k, v] of Object.entries(parsed)) {
          if (v != null && String(v).trim() !== '') {
            out[k] = String(v).trim();
          }
        }
        return out;
      } catch {
        // Ignore invalid JSON
      }
    }
    for (const part of trimmed.split('·')) {
      const idx = part.indexOf(':');
      if (idx > 0) {
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        if (k && v) out[k] = v;
      }
    }
  }
  return out;
}

function lookupClinicalCell(
  map: Record<string, string>,
  keys: string[],
  directFallback?: unknown,
  defaultValue = ''
): string {
  for (const key of keys) {
    const val = map[key];
    if (val && !isNegativeOrEmptyFinding(val)) {
      return val.trim();
    }
  }
  if (!isNegativeOrEmptyFinding(directFallback)) {
    return String(directFallback).trim();
  }
  return defaultValue;
}

function formatOrinaPh(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str) return '';
  const num = Number(str);
  if (Number.isFinite(num)) {
    return num.toFixed(2);
  }
  return str;
}

function parsePatientCodeQuery(raw: string): number | null {
  const match = raw.trim().match(/^(?:cod(?:igo)?\.?\s*#?\s*|#\s*)?(\d+)$/i);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function selectInitialResult(
  list: ExamResult[],
  paramPatientId: string,
  paramResultId: string,
  paramTipo: string
): ExamResult | null {
  if (list.length === 0) return null;
  if (paramResultId) {
    const exact = list.find((r) => {
      const idMatches =
        String(r.id) === paramResultId || String(r.legacyId) === paramResultId;
      const tipoMatches = !paramTipo || r.tipo.toUpperCase() === paramTipo;
      return idMatches && tipoMatches;
    });
    if (exact) return exact;
  }
  if (paramPatientId) {
    const cleanId = paramPatientId.replace(/^#/, '');
    const patientMatch = list.find((r) => String(r.pacienteId) === cleanId);
    return patientMatch ?? list[0];
  }
  return list[0];
}

function mergeUniqueResults(primary: ExamResult[], extra: ExamResult[]): ExamResult[] {
  if (extra.length === 0) return primary;
  const seen = new Set(primary.map((r) => `${r.tipo}-${r.id}`));
  const merged = [...primary];
  for (const item of extra) {
    const key = `${item.tipo}-${item.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

export const ReportsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [results, setResults] = useState<ExamResult[]>([]);
  const [remoteSearchResults, setRemoteSearchResults] = useState<ExamResult[] | null>(null);
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);
  const [patientRecord, setPatientRecord] = useState<Patient | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const recentLoadedRef = useRef(false);
  const [settings, setSettings] = useState<ClinicSettings>({
    id: 1,
    nombre: 'LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS',
    direccion: '3a. Avenida Norte y Pasaje Don Rúa, San Salvador',
    codRegente: 1173,
    nombreRegente: 'Lic. Margarita Lara Posada',
    telefono: '2526-9734',
    fax: '',
    rutaLogo: 'C:\\APLIOCON\\IMAGENES\\MARIA09.JPG',
  });

  const cleanParamPatientId = (searchParams.get('patientId') || '').trim().replace(/^#/, '');
  const paramResultId = (searchParams.get('resultId') || '').trim();
  const paramTipo = (searchParams.get('tipo') || '').trim().toUpperCase();

  useEffect(() => {
    let active = true;
    const numericPatientId = /^\d+$/.test(cleanParamPatientId)
      ? Number(cleanParamPatientId)
      : undefined;

    setLoading(true);
    setRemoteSearchResults(null);
    recentLoadedRef.current = numericPatientId === undefined;
    if (cleanParamPatientId) {
      setSearchTerm(cleanParamPatientId);
    } else {
      setSearchTerm('');
    }

    const load = async () => {
      try {
        const [res, cfg] = await Promise.all([
          fetchResults('ALL', numericPatientId, 100),
          fetchSettings(),
        ]);
        if (!active) return;
        setResults(res);
        setSettings(cfg);
        setSelectedResult(
          selectInitialResult(res, cleanParamPatientId, paramResultId, paramTipo)
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    load();

    return () => {
      active = false;
    };
  }, [cleanParamPatientId, paramResultId, paramTipo]);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    const isScopedToParam =
      Boolean(cleanParamPatientId) && trimmed === cleanParamPatientId;
    if (isScopedToParam) {
      setRemoteSearchResults(null);
      return;
    }

    let active = true;
    if (!trimmed) {
      setRemoteSearchResults(null);
      if (!recentLoadedRef.current) {
        fetchResults('ALL', undefined, 100)
          .then((res) => {
            if (!active) return;
            recentLoadedRef.current = true;
            setResults(res);
          })
          .catch(() => {});
      }
      return () => {
        active = false;
      };
    }

    const timer = window.setTimeout(async () => {
      try {
        const code = parsePatientCodeQuery(trimmed);
        let fetched: ExamResult[] = [];
        if (code != null) {
          fetched = await fetchResults('ALL', code, 100);
        } else if (trimmed.length >= 2) {
          const patients = await fetchPatients(trimmed, 5, 0);
          if (patients.length > 0) {
            const perPatient = await Promise.all(
              patients
                .slice(0, 5)
                .map((p) => fetchResults('ALL', p.id ?? p.legacyId, 30))
            );
            fetched = perPatient.flat();
          }
        }
        if (active) {
          setRemoteSearchResults(fetched);
        }
      } catch {
        if (active) setRemoteSearchResults(null);
      }
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchTerm, cleanParamPatientId]);

  useEffect(() => {
    let active = true;
    if (!selectedResult) {
      setPatientRecord(null);
      return;
    }
    fetchPatients(String(selectedResult.pacienteId), 20, 0)
      .then((list) => {
        if (!active) return;
        const exact =
          list.find(
            (p) =>
              p.id === selectedResult.pacienteId ||
              p.legacyId === selectedResult.pacienteId
          ) || null;
        setPatientRecord(exact);
      })
      .catch(() => {
        if (active) setPatientRecord(null);
      });
    return () => {
      active = false;
    };
  }, [selectedResult]);

  const isScopedToPatientParam =
    Boolean(cleanParamPatientId) && searchTerm.trim() === cleanParamPatientId;

  const localFilteredResults = isScopedToPatientParam
    ? results
    : results.filter(
        (r) =>
          matchesSearchWithCode(searchTerm, r.legacyId ?? r.id, [
            r.pacienteNombre,
            r.pacienteId,
            r.tipo,
            r.resumen,
            r.fechaExamen,
          ]) || matchesSearchWithCode(searchTerm, r.pacienteId, [])
      );

  const filteredResults = isScopedToPatientParam
    ? results
    : mergeUniqueResults(localFilteredResults, remoteSearchResults ?? []);

  const handlePrint = () => {
    if (!selectedResult) return;
    window.print();
  };

  const formattedPatientName = patientRecord
    ? `${patientRecord.nombres.trim()} , ${patientRecord.apellidos.trim()}`
    : selectedResult?.pacienteNombre || '';

  const patientDireccion = patientRecord?.direccion?.trim() || '';
  const patientTelefono = patientRecord?.telefono?.trim() || '';
  const patientSexo =
    patientRecord?.sexo || selectedResult?.pacienteSexo || 'FEMENINO';
  const rawEdadAnos =
    patientRecord?.edadAnos ?? selectedResult?.pacienteEdad ?? null;
  const rawEdadMeses = patientRecord?.edadMeses ?? null;
  const edadAnos = rawEdadAnos != null ? rawEdadAnos : '—';
  const edadMeses =
    rawEdadMeses != null ? rawEdadMeses : rawEdadAnos != null ? 0 : '—';
  const examTitles = getExamTitles(selectedResult?.tipo || 'DIVERSOS');

  const renderExamBody = (result: ExamResult) => {
    const tipo = result.tipo.toUpperCase();
    const d = result.detalles || {};

    if (tipo === 'DIVERSOS' || tipo === 'INMUNOLOGIA') {
      const obsText = [
        d.observaciones,
        d.observacion1,
        d.observacion2,
        d.observacion3,
        d.observacion4,
      ]
        .filter((v) => typeof v === 'string' && v.trim().length > 0)
        .join('\n');

      return (
        <div className="space-y-1.5 text-[12.5px] leading-[1.45] text-black">
          <div className="flex items-baseline">
            <span className="w-36 font-bold shrink-0">Examen Realizado:</span>
            <span className="flex-1 uppercase font-normal">
              {d.examenRealizado || (tipo === 'INMUNOLOGIA' ? 'INMUNOLOGÍA' : '—')}
            </span>
          </div>
          <div className="flex items-baseline">
            <span className="w-36 font-bold shrink-0">Muestra:</span>
            <span className="flex-1 uppercase font-normal">
              {d.muestra || (tipo === 'INMUNOLOGIA' ? 'SANGRE' : '—')}
            </span>
          </div>
          <div className="flex items-start">
            <span className="w-36 font-bold shrink-0">Resultado:</span>
            <div className="flex-1 whitespace-pre-wrap pt-3 font-normal">
              {obsText || '—'}
            </div>
          </div>
        </div>
      );
    }

    if (tipo === 'BACTERIOLOGIA') {
      return (
        <div className="space-y-2 text-[12.5px] leading-[1.45] text-black">
          <div className="flex items-baseline">
            <span className="w-40 font-bold shrink-0">Examen / Cultivo:</span>
            <span className="flex-1 uppercase">{d.tipoCultivo || 'CULTIVO BACTERIOLÓGICO'}</span>
          </div>
          <div className="flex items-baseline">
            <span className="w-40 font-bold shrink-0">Muestra:</span>
            <span className="flex-1 uppercase">{d.muestra || '—'}</span>
          </div>
          <div className="flex items-baseline">
            <span className="w-40 font-bold shrink-0">Bacteria Aislada:</span>
            <span className="flex-1 uppercase">{d.bacteriaAislada || '—'}</span>
          </div>
          <div className="flex items-baseline">
            <span className="w-40 font-bold shrink-0">Recuento de Colonias:</span>
            <span className="flex-1">{d.recuentoColonias || '—'}</span>
          </div>
          <div className="flex items-start pt-2">
            <span className="w-40 font-bold shrink-0">Resultado / Antibiograma:</span>
            <div className="flex-1 whitespace-pre-wrap">{d.observaciones || '—'}</div>
          </div>
        </div>
      );
    }

    if (tipo === 'HECES') {
      const parasitosMap = parseStructuredDetailMap(d.parasitosMap, d.parasitos);
      const hasPositiveParasites =
        PROTOZOA_REPORT_ROWS.some(
          (row) =>
            lookupClinicalCell(parasitosMap, row.qKeys) !== '' ||
            lookupClinicalCell(parasitosMap, row.aKeys) !== ''
        ) ||
        METAZOA_REPORT_ROWS.some(
          (row) =>
            lookupClinicalCell(parasitosMap, row.hKeys) !== '' ||
            lookupClinicalCell(parasitosMap, row.lKeys) !== ''
        );

      const obsValue =
        (typeof d.observaciones === 'string' && d.observaciones.trim()) ||
        (typeof d.parasitos === 'string' &&
        d.parasitos.trim() &&
        !d.parasitos.trim().startsWith('{') &&
        !d.parasitos.includes(':')
          ? d.parasitos.trim()
          : '') ||
        (hasPositiveParasites ? '' : 'NO SE OBSERVAN PARASITOS');

      return (
        <div className="border border-black text-[11px] leading-[1.3] text-black">
          {/* Bloque superior macroscópico / microscópico y restos alimenticios */}
          <div className="grid grid-cols-12 gap-2 px-2 py-1 border-b border-black">
            <div className="col-span-4 space-y-[1px]">
              <div className="flex">
                <span className="w-[82px] shrink-0">Color</span>
                <span className="uppercase">{d.color || ''}</span>
              </div>
              <div className="flex">
                <span className="w-[82px] shrink-0">Consistencia</span>
                <span className="uppercase">{d.consistencia || ''}</span>
              </div>
              <div className="flex">
                <span className="w-[82px] shrink-0">Mucus</span>
                <span className="uppercase">{d.mucus || ''}</span>
              </div>
              <div className="flex">
                <span className="w-[82px] shrink-0">Sangre Oculta</span>
                <span className="uppercase">{d.sangreOculta || ''}</span>
              </div>
            </div>

            <div className="col-span-4 space-y-[1px]">
              <div className="flex items-baseline justify-between">
                <div className="flex min-w-0">
                  <span className="w-[68px] font-bold shrink-0">Leucocitos</span>
                  <span>{d.leucocitos || ''}</span>
                </div>
                <span className="font-bold pl-1 shrink-0">xc</span>
              </div>
              <div className="flex items-baseline justify-between">
                <div className="flex min-w-0">
                  <span className="w-[68px] font-bold shrink-0">Hematies</span>
                  <span>{d.hematies || ''}</span>
                </div>
                <span className="font-bold pl-1 shrink-0">xc</span>
              </div>
              <div className="flex">
                <span className="w-[68px] font-bold shrink-0">Bacterias</span>
                <span className="uppercase">{d.bacterias || ''}</span>
              </div>
              <div className="flex">
                <span className="w-[68px] font-bold shrink-0">Levaduras</span>
                <span className="uppercase">{d.levaduras || ''}</span>
              </div>
            </div>

            <div className="col-span-4 space-y-[1px]">
              <div className="text-center font-bold">Restos Alimenticios</div>
              <div className="flex">
                <span className="w-[88px] font-bold shrink-0">Macroscópicos</span>
                <span className="uppercase">{d.macroscopico || ''}</span>
              </div>
              <div className="flex">
                <span className="w-[88px] font-bold shrink-0">Microscópicos</span>
                <span className="uppercase">{d.microscopico || ''}</span>
              </div>
            </div>
          </div>

          {/* Tabla Protozoarios y Metazoarios con cuadrícula completa */}
          <div className="grid grid-cols-2 border-b border-black">
            <div className="border-r border-black px-1.5 py-1">
              <table className="w-full border-collapse table-fixed">
                <colgroup>
                  <col className="w-[52%]" />
                  <col className="w-[24%]" />
                  <col className="w-[24%]" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="text-[13px] font-bold text-center pb-0.5">Protozoarios</th>
                    <th className="text-[11px] font-normal text-center pb-0.5">Quistes</th>
                    <th className="text-[11px] font-normal text-center pb-0.5">Activos</th>
                  </tr>
                </thead>
                <tbody>
                  {PROTOZOA_REPORT_ROWS.map((row) => (
                    <tr key={row.label}>
                      <td
                        className={`${
                          row.italic ? 'italic ' : ''
                        }pr-1 py-[1px] truncate leading-[1.25]`}
                      >
                        {row.label}
                      </td>
                      <td className="border border-black text-center px-0.5 py-[1px] h-[17px] text-[9.5px] leading-tight uppercase">
                        {lookupClinicalCell(parasitosMap, row.qKeys)}
                      </td>
                      <td className="border border-black text-center px-0.5 py-[1px] h-[17px] text-[9.5px] leading-tight uppercase">
                        {lookupClinicalCell(parasitosMap, row.aKeys)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-1.5 py-1">
              <table className="w-full border-collapse table-fixed">
                <colgroup>
                  <col className="w-[52%]" />
                  <col className="w-[24%]" />
                  <col className="w-[24%]" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="text-[13px] font-bold text-center pb-0.5">Metazoarios</th>
                    <th className="text-[11px] font-normal text-center pb-0.5">Huevos</th>
                    <th className="text-[11px] font-normal text-center pb-0.5">Larvas</th>
                  </tr>
                </thead>
                <tbody>
                  {METAZOA_REPORT_ROWS.map((row) => (
                    <tr key={row.label}>
                      <td
                        className={`${
                          row.italic ? 'italic ' : ''
                        }pr-1 py-[1px] truncate leading-[1.25]`}
                      >
                        {row.label}
                      </td>
                      <td className="border border-black text-center px-0.5 py-[1px] h-[17px] text-[9.5px] leading-tight uppercase">
                        {lookupClinicalCell(parasitosMap, row.hKeys)}
                      </td>
                      <td className="border border-black text-center px-0.5 py-[1px] h-[17px] text-[9.5px] leading-tight uppercase">
                        {lookupClinicalCell(parasitosMap, row.lKeys)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Observacion */}
          <div className="px-2 pb-1.5 pt-0.5">
            <div className="text-[13px] font-bold leading-tight mb-0.5">Observacion</div>
            <div className="border border-black px-1.5 py-1 min-h-[38px] text-[11px] uppercase whitespace-pre-wrap">
              {obsValue}
            </div>
          </div>
        </div>
      );
    }

    if (tipo === 'ORINA') {
      const sedMap = parseStructuredDetailMap(d.sedimentosMap, d.sedimentos);
      const cilindrosVal =
        lookupClinicalCell(sedMap, ['Cilindros', 'cilindros'], d.cilindros) ||
        (typeof d.cilindros === 'string' && d.cilindros.trim()) ||
        'NO SE OBSERVAN';
      const granulososVal = lookupClinicalCell(
        sedMap,
        ['Granulosos', 'granulosos'],
        d.granulosos
      );
      const leucocitariosVal = lookupClinicalCell(
        sedMap,
        ['Leucocitarios', 'leucocitarios'],
        d.leucocitarios
      );
      const hematicosVal = lookupClinicalCell(
        sedMap,
        ['Hemáticos', 'Hematicos', 'hematicos'],
        d.hematicos
      );
      const hialinosVal = lookupClinicalCell(sedMap, ['Hialinos', 'hialinos'], d.hialinos);
      const otrosVal = lookupClinicalCell(
        sedMap,
        ['Otros cilindros', 'Otros', 'otros'],
        d.otros
      );
      const cristalesVal =
        lookupClinicalCell(sedMap, ['Otros elementos', 'Cristales', 'cristales'], d.cristales) ||
        (typeof d.cristales === 'string' && d.cristales.trim()) ||
        'NO SE OBSERVAN';

      const fisicoQuimicoRows: Array<{ label: string; value: string; unit: string; indent?: boolean }> = [
        { label: 'Color', value: String(d.color || ''), unit: '' },
        { label: 'Aspecto', value: String(d.aspecto || ''), unit: '' },
        { label: 'pH', value: formatOrinaPh(d.ph), unit: '', indent: true },
        {
          label: 'Densidad',
          value: d.densidad !== undefined && d.densidad !== null ? String(d.densidad) : '',
          unit: '',
          indent: true,
        },
        { label: 'Nitritos', value: String(d.nitritos || ''), unit: '' },
        { label: 'Glucosa', value: String(d.glucosa || ''), unit: 'mg/dl' },
        { label: 'Proteína', value: String(d.proteina || ''), unit: 'mg/dl' },
        { label: 'P Biliares', value: String(d.pigmentosBiliares || ''), unit: 'mg/dl' },
        { label: 'Cuerpos Cetónicos', value: String(d.cuerposCetonicos || ''), unit: 'mg/dl' },
        { label: 'Urobilinógeno', value: String(d.urobilinogeno || ''), unit: 'mg/dl' },
        { label: 'Sangre Oculta', value: String(d.sangreOculta || ''), unit: '' },
        { label: 'Hemoglobina', value: String(d.hemoglobina || ''), unit: 'Ery/µl' },
        { label: 'Hematíes', value: String(d.hematies || ''), unit: 'xC' },
      ];

      const microscopicoRows: Array<{ label: string; value: string; unit: string }> = [
        { label: 'Cilindros', value: cilindrosVal, unit: 'xC' },
        { label: 'Granulosos', value: granulososVal, unit: 'xC' },
        { label: 'Leucocitarios', value: leucocitariosVal, unit: 'xC' },
        { label: 'Hemáticos', value: hematicosVal, unit: 'xC' },
        { label: 'Hialinos', value: hialinosVal, unit: 'xC' },
        { label: 'Otros', value: otrosVal, unit: 'xC' },
        { label: 'Leucocitos', value: String(d.leucocitos || ''), unit: 'xC' },
        { label: 'Células Epiteliales', value: String(d.celulasEpiteliales || ''), unit: 'xC' },
        { label: 'Cristales', value: cristalesVal, unit: '' },
        { label: 'Bacterias', value: String(d.bacterias || ''), unit: '' },
      ];

      return (
        <div className="border border-black grid grid-cols-2 text-[11px] leading-[1.3] text-black">
          {/* Columna izquierda: Exámen Físico - Químico */}
          <div className="border-r border-black px-2 py-1">
            <div className="text-center font-bold text-[12px] pb-0.5">
              Exámen Físico - Químico
            </div>
            <table className="w-full border-collapse table-fixed">
              <colgroup>
                <col className="w-[38%]" />
                <col className="w-[46%]" />
                <col className="w-[16%]" />
              </colgroup>
              <tbody>
                {fisicoQuimicoRows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-[0.5px] pr-1 align-baseline truncate">{row.label}</td>
                    <td
                      className={`py-[0.5px] pr-1 align-baseline uppercase ${
                        row.indent ? 'pl-3' : ''
                      }`}
                    >
                      {row.value}
                    </td>
                    <td className="py-[0.5px] align-baseline text-left">{row.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Columna derecha: Exámen Microscópico + Observaciones */}
          <div className="px-2 py-1 flex flex-col">
            <div className="text-center font-bold text-[12px] pb-0.5">
              Exámen Microscópico
            </div>
            <table className="w-full border-collapse table-fixed">
              <colgroup>
                <col className="w-[38%]" />
                <col className="w-[49%]" />
                <col className="w-[13%]" />
              </colgroup>
              <tbody>
                {microscopicoRows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-[0.5px] pr-1 align-baseline truncate">{row.label}</td>
                    <td className="py-[0.5px] pr-1 align-baseline uppercase">{row.value}</td>
                    <td className="py-[0.5px] align-baseline text-left">{row.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-1 flex-1 flex flex-col">
              <div className="text-[11px] leading-tight mb-0.5">Observaciones:</div>
              <div className="border border-black px-1.5 py-1 flex-1 min-h-[46px] text-[11px] uppercase whitespace-pre-wrap">
                {d.observaciones || ''}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (tipo === 'HEMATOLOGIA') {
      return (
        <div className="space-y-3 text-[12px] leading-[1.45] text-black">
          <div className="grid grid-cols-2 gap-x-8 gap-y-1">
            <div className="flex"><span className="w-44 font-bold">Glóbulos Rojos:</span><span>{d.globulosRojos ? `${Number(d.globulosRojos).toLocaleString()} x mm³` : '—'}</span></div>
            <div className="flex"><span className="w-44 font-bold">Glóbulos Blancos:</span><span>{d.globulosBlancos ? `${Number(d.globulosBlancos).toLocaleString()} x mm³` : '—'}</span></div>
            <div className="flex"><span className="w-44 font-bold">Hemoglobina:</span><span>{d.hemoglobina ? `${d.hemoglobina} g/dL` : '—'}</span></div>
            <div className="flex"><span className="w-44 font-bold">Neutrófilos en Banda:</span><span>{d.neutrofilosBanda ?? '0'} %</span></div>
            <div className="flex"><span className="w-44 font-bold">Hematócrito:</span><span>{d.hematocrito ? `${d.hematocrito} %` : '—'}</span></div>
            <div className="flex"><span className="w-44 font-bold">Neutrófilos Segmentados:</span><span>{d.neutrofilosSegmentados ?? '—'} %</span></div>
            <div className="flex"><span className="w-44 font-bold">V.C.M.:</span><span>{d.vcm ? `${d.vcm} fL` : '—'}</span></div>
            <div className="flex"><span className="w-44 font-bold">Linfocitos:</span><span>{d.linfocitos ?? '—'} %</span></div>
            <div className="flex"><span className="w-44 font-bold">Hb.C.M. (GBCM):</span><span>{d.gbcm ? `${d.gbcm} pg` : '—'}</span></div>
            <div className="flex"><span className="w-44 font-bold">Eosinófilos:</span><span>{d.eosinofilos ?? '0'} %</span></div>
            <div className="flex"><span className="w-44 font-bold">C.Hb.C.M.:</span><span>{d.chbcm ? `${d.chbcm} g/dL` : '—'}</span></div>
            <div className="flex"><span className="w-44 font-bold">Basófilos:</span><span>{d.basofilos ?? '0'} %</span></div>
            <div className="flex"><span className="w-44 font-bold">Plaquetas:</span><span>{d.plaquetas ? `${Number(d.plaquetas).toLocaleString()} x mm³` : '—'}</span></div>
            <div className="flex"><span className="w-44 font-bold">Monocitos:</span><span>{d.monocitos ?? '0'} %</span></div>
            <div className="flex"><span className="w-44 font-bold">Eritrosedimentación:</span><span>{d.eritrosedimentacion ? `${d.eritrosedimentacion} mm/h` : '—'}</span></div>
          </div>
          {d.observaciones && (
            <div className="pt-3 border-t border-black/30 flex items-start">
              <span className="w-44 font-bold shrink-0">Observaciones:</span>
              <div className="flex-1 whitespace-pre-wrap">{d.observaciones}</div>
            </div>
          )}
        </div>
      );
    }

    if (tipo === 'QUIMICA') {
      const rows: { label: string; value: any; unit: string; ref: string }[] = [
        { label: 'GLUCOSA', value: d.glucosa, unit: 'mg/dl', ref: '70 - 110 mg/dl' },
        { label: 'GLUCOSA POST-PRANDIAL', value: d.glucosaPp, unit: 'mg/dl', ref: 'Hasta 140 mg/dl' },
        { label: 'CREATININA', value: d.creatinina, unit: 'mg/dl', ref: '0.5 - 1.5 mg/dl' },
        { label: 'ÁCIDO ÚRICO', value: d.acidoUrico, unit: 'mg/dl', ref: '2.4 - 7.0 mg/dl' },
        { label: 'NITRÓGENO UREICO (BUN)', value: d.nitrogenoUreico, unit: 'mg/dl', ref: '7.0 - 20.0 mg/dl' },
        { label: 'UREA', value: d.urea, unit: 'mg/dl', ref: '15.0 - 45.0 mg/dl' },
        { label: 'COLESTEROL TOTAL', value: d.colesterol, unit: 'mg/dl', ref: 'Hasta 200 mg/dl' },
        { label: 'TRIGLICÉRIDOS', value: d.trigliceridos, unit: 'mg/dl', ref: 'Hasta 150 mg/dl' },
        { label: 'COLESTEROL HDL', value: d.colesterolHdl, unit: 'mg/dl', ref: '35 - 65 mg/dl' },
        { label: 'COLESTEROL LDL', value: d.colesterolLdl, unit: 'mg/dl', ref: 'Hasta 130 mg/dl' },
        { label: 'TRANSAMINASA G.O.T. (AST)', value: d.got, unit: 'U/L', ref: 'Hasta 40 U/L' },
        { label: 'TRANSAMINASA G.P.T. (ALT)', value: d.gpt, unit: 'U/L', ref: 'Hasta 41 U/L' },
        { label: 'BILIRRUBINA TOTAL', value: d.bilirrubinaTotal, unit: 'mg/dl', ref: 'Hasta 1.1 mg/dl' },
        { label: 'BILIRRUBINA DIRECTA', value: d.bilirrubinaDirecta, unit: 'mg/dl', ref: 'Hasta 0.25 mg/dl' },
        { label: 'BILIRRUBINA INDIRECTA', value: d.bilirrubinaIndirecta, unit: 'mg/dl', ref: 'Hasta 0.85 mg/dl' },
        { label: 'PROTEÍNAS TOTALES', value: d.proteinasTotales, unit: 'g/dl', ref: '6.0 - 8.0 g/dl' },
        { label: 'ALBÚMINA', value: d.albumina, unit: 'g/dl', ref: '3.5 - 5.0 g/dl' },
        { label: 'GLOBULINA', value: d.globulina, unit: 'g/dl', ref: '2.0 - 3.5 g/dl' },
        { label: 'RELACIÓN A/G', value: d.relacionAg, unit: '', ref: '1.2 - 2.2' },
      ].filter((r) => r.value !== null && r.value !== undefined && r.value !== '' && Number(r.value) > 0);

      const hasTolerancia = Boolean(
        d.glucosaAyunas || d.glucosa1h || d.glucosa2h || d.glucosa3h
      );
      const hasCreat24 = Boolean(
        d.creatininaSangre24h ||
          d.creatininaOrina24h ||
          d.volumenOrina24h ||
          d.depuracionCreatinina24h
      );
      const cleanObs =
        typeof d.observaciones === 'string' && !d.observaciones.trim().startsWith('{')
          ? d.observaciones.trim()
          : '';

      return (
        <div className="space-y-4 text-[12px] leading-[1.45] text-black">
          {rows.length > 0 && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-12 font-bold border-b border-black pb-1 mb-2">
                <span className="col-span-5">EXAMEN REALIZADO</span>
                <span className="col-span-3">RESULTADO</span>
                <span className="col-span-4">VALOR NORMAL</span>
              </div>
              {rows.map((r) => (
                <div key={r.label} className="grid grid-cols-12 py-0.5">
                  <span className="col-span-5 font-medium">{r.label}</span>
                  <span className="col-span-3">
                    {r.value} {r.unit}
                  </span>
                  <span className="col-span-4">{r.ref}</span>
                </div>
              ))}
            </div>
          )}

          {hasTolerancia && (
            <div className="space-y-1.5 pt-2 border-t border-black/30">
              <p className="font-bold uppercase">TOLERANCIA A LA GLUCOSA</p>
              <div className="grid grid-cols-12 font-bold border-b border-black pb-1">
                <span className="col-span-4">TIEMPO</span>
                <span className="col-span-3">GLUCOSA</span>
                <span className="col-span-2">ORINA</span>
                <span className="col-span-3">VALOR NORMAL</span>
              </div>
              {[
                { label: 'GLUCOSA EN AYUNAS', g: d.glucosaAyunas, o: d.orinaAyunas, ref: '60 - 110 mg/dl' },
                { label: 'PRIMERA HORA', g: d.glucosa1h, o: d.orina1h, ref: '' },
                { label: 'SEGUNDA HORA', g: d.glucosa2h, o: d.orina2h, ref: '' },
                { label: 'TERCERA HORA', g: d.glucosa3h, o: d.orina3h, ref: '' },
              ]
                .filter((t) => t.g || t.o)
                .map((t) => (
                  <div key={t.label} className="grid grid-cols-12 py-0.5">
                    <span className="col-span-4 font-medium">{t.label}</span>
                    <span className="col-span-3">{t.g ? `${t.g} mg/dl` : '—'}</span>
                    <span className="col-span-2 uppercase">{t.o || 'NORMAL'}</span>
                    <span className="col-span-3">{t.ref}</span>
                  </div>
                ))}
            </div>
          )}

          {hasCreat24 && (
            <div className="space-y-1.5 pt-2 border-t border-black/30">
              <p className="font-bold uppercase">CREATININA EN ORINA DE 24 HORAS</p>
              <div className="grid grid-cols-12 font-bold border-b border-black pb-1">
                <span className="col-span-5">PARÁMETRO</span>
                <span className="col-span-3">RESULTADO</span>
                <span className="col-span-4">VALOR NORMAL</span>
              </div>
              {d.creatininaSangre24h && (
                <div className="grid grid-cols-12 py-0.5">
                  <span className="col-span-5 font-medium">CREATININA EN SANGRE</span>
                  <span className="col-span-3">{d.creatininaSangre24h} mg/dl</span>
                  <span className="col-span-4">0.5 - 1.5 mg/dl</span>
                </div>
              )}
              {d.creatininaOrina24h && (
                <div className="grid grid-cols-12 py-0.5">
                  <span className="col-span-5 font-medium">CREATININA EN ORINA</span>
                  <span className="col-span-3">{d.creatininaOrina24h} mg/dl</span>
                  <span className="col-span-4">—</span>
                </div>
              )}
              {d.volumenOrina24h && (
                <div className="grid grid-cols-12 py-0.5">
                  <span className="col-span-5 font-medium">VOLUMEN EN 24 HORAS</span>
                  <span className="col-span-3">{d.volumenOrina24h} ml</span>
                  <span className="col-span-4">—</span>
                </div>
              )}
              {d.depuracionCreatinina24h && (
                <div className="grid grid-cols-12 py-0.5">
                  <span className="col-span-5 font-medium">DEPURACIÓN DE CREATININA 24H</span>
                  <span className="col-span-3">{d.depuracionCreatinina24h} ml/min</span>
                  <span className="col-span-4">66 - 146 ml/min</span>
                </div>
              )}
            </div>
          )}

          {cleanObs && (
            <div className="pt-2 border-t border-black/30 flex items-start">
              <span className="w-40 font-bold shrink-0">Observaciones:</span>
              <div className="flex-1 whitespace-pre-wrap">{cleanObs}</div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-1.5 text-[12px] text-black">
        {Object.entries(d).map(([k, v]) => {
          const formattedVal = formatClinicalValue(k, v);
          if (!formattedVal) return null;
          return (
            <div key={k} className="flex items-start">
              <span className="w-40 font-bold uppercase shrink-0">
                {formatClinicalLabel(k)}:
              </span>
              <span className="flex-1 whitespace-pre-wrap">{formattedVal}</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5 print-reset">
      {/* Encabezado de pantalla (Oculto al imprimir) */}
      <div className="no-print print:hidden flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-[#1a73e8]">
            Emisión de Boletas Oficiales (.frx)
          </span>
          <h1 className="text-xl font-normal text-[#202124]">
            Reportes e Impresión de Resultados Clínicos
          </h1>
        </div>
        <button
          type="button"
          onClick={handlePrint}
          disabled={!selectedResult || loading}
          className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <Printer className="h-4 w-4" /> Imprimir Reporte Oficial
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 print-reset">
        {/* Panel selector izquierdo de cards (Oculto al imprimir) */}
        <div className="no-print print:hidden rounded-2xl border border-[#dadce0] bg-white p-4 space-y-3 max-h-[700px] flex flex-col">
          <div>
            <h3 className="text-xs font-medium text-[#5f6368] px-1 mb-2">
              Seleccionar Resultado para Impresión ({filteredResults.length})
            </h3>
            <GoogleSearchBar
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Buscar boleta o paciente en tiempo real..."
              storageKey="reports"
              suggestions={filteredResults.slice(0, 25).map((r) => r.pacienteNombre)}
            />
          </div>

          <div className="space-y-2 overflow-y-auto flex-1 pr-1">
            {loading ? (
              <p className="py-8 text-center text-xs text-[#5f6368]">
                Cargando boletas...
              </p>
            ) : filteredResults.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#5f6368]">
                No se encontraron boletas con ese criterio.
              </p>
            ) : (
              filteredResults.map((r) => {
                const active =
                  selectedResult &&
                  selectedResult.id === r.id &&
                  selectedResult.tipo === r.tipo;
                return (
                  <button
                    key={`${r.tipo}-${r.id}`}
                    onClick={() => setSelectedResult(r)}
                    className={`w-full text-left rounded-xl p-3 border transition cursor-pointer ${
                      active
                        ? 'border-[#1a73e8] bg-[#e8f0fe]/60'
                        : 'border-[#dadce0] hover:bg-[#f8f9fa]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#e8f0fe] px-2.5 py-0.5 text-[10px] font-medium text-[#1a73e8]">
                        {r.tipo}
                      </span>
                      <span className="text-[11px] text-[#5f6368] font-mono">
                        {formatDateDDMMYYYY(r.fechaExamen)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-[#202124]">
                      {r.pacienteNombre}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5f6368] truncate">
                      {r.resumen}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Hoja oficial de reporte formato FoxPro (.frx) */}
        <div className="lg:col-span-2 rounded-2xl border border-[#dadce0] bg-white p-6 sm:p-8 print-reset">
          {selectedResult ? (() => {
            const isHalfSlip =
              selectedResult.tipo.toUpperCase() === 'HECES' ||
              selectedResult.tipo.toUpperCase() === 'ORINA';
            return (
            <div
              id="printable-report"
              className="mx-auto max-w-[780px] print:max-w-none print:w-full bg-white text-black font-sans select-text"
            >
              {/* Bloque Superior: Imagen María Auxiliadora a la izquierda + Membrete y Caja de Paciente a la derecha */}
              <div className="flex items-stretch gap-2.5 print-break-inside-avoid">
                {/* Imagen de María Auxiliadora */}
                <div
                  className={`${
                    isHalfSlip
                      ? 'w-[86px] sm:w-[96px]'
                      : 'w-[100px] sm:w-[112px] pt-1'
                  } shrink-0 flex flex-col items-center justify-start`}
                >
                  <img
                    src="/maria09.jpg"
                    alt="María Auxiliadora"
                    className={`w-full ${
                      isHalfSlip ? 'h-[164px]' : 'h-[195px]'
                    } object-contain`}
                  />
                </div>

                {/* Membrete Institucional + Cuadro de Datos del Paciente */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  {/* Membrete */}
                  <div className="pl-0.5">
                    <h2
                      className={`${
                        isHalfSlip
                          ? 'text-[14.5px] sm:text-[15.5px] text-center'
                          : 'text-[14px] sm:text-[15.5px]'
                      } font-bold uppercase tracking-tight text-black leading-snug`}
                    >
                      {settings.nombre ||
                        'LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS'}
                    </h2>

                    <div className="flex items-end justify-between gap-2 mt-0.5">
                      <div
                        className={`${
                          isHalfSlip ? 'text-[10.5px] leading-[1.25]' : 'text-[11.5px] leading-[1.35]'
                        } text-black space-y-[1px]`}
                      >
                        <p>
                          {settings.direccion ||
                            '3a. Avenida Norte y Pasaje Don Rúa, San Salvador'}
                        </p>
                        <p>
                          <span>Teléfono: {settings.telefono || '2526-9734'}</span>
                          <span className="ml-8">TeleFax: {settings.fax || ''}</span>
                        </p>
                        <p>
                          Regente: {settings.nombreRegente || 'Lic. Margarita Lara Posada'}
                        </p>
                        <p>
                          <span>J.V.P.L.C.:</span>
                          <span className="ml-5">{settings.codRegente || 1173}</span>
                        </p>
                      </div>

                      <div className="text-right shrink-0 pb-0.5">
                        <span
                          className={`${
                            isHalfSlip ? 'text-[14px] sm:text-[15px]' : 'text-[15px] sm:text-[16px]'
                          } font-bold text-black`}
                        >
                          {examTitles.title}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Cuadro de Datos del Paciente con borde negro */}
                  <div
                    className={`border border-black ${
                      isHalfSlip
                        ? 'px-2 py-1 mt-1 text-[11px] leading-[1.3]'
                        : 'px-3 py-1.5 mt-1.5 text-[12px] leading-[1.45]'
                    } text-black`}
                  >
                    {/* Fila 1: Paciente | Edad Años */}
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="truncate">
                        <span className="font-bold">Paciente:</span>
                        <span className="ml-3 uppercase">{formattedPatientName}</span>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="font-bold mr-2.5">Edad:</span>
                        <span className="inline-block min-w-[20px] text-right">
                          {edadAnos}
                        </span>
                        <span className="font-bold ml-1.5">Años</span>
                      </div>
                    </div>

                    {/* Fila 2: Dirección | Edad Meses */}
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="truncate">
                        <span className="font-bold">Dirección:</span>
                        <span className="ml-2.5 uppercase">{patientDireccion}</span>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="inline-block min-w-[20px] text-right">
                          {edadMeses}
                        </span>
                        <span className="font-bold ml-1.5">Meses</span>
                      </div>
                    </div>

                    {/* Fila 3: Teléfono | Sexo | Código de Paciente */}
                    <div className="grid grid-cols-12 items-baseline gap-1">
                      <div className="col-span-4 truncate">
                        <span className="font-bold">Teléfono:</span>
                        <span className="ml-2">{patientTelefono}</span>
                      </div>
                      <div className="col-span-4">
                        <span className="font-bold">Sexo:</span>
                        <span className="ml-1.5 uppercase">{patientSexo}</span>
                      </div>
                      <div className="col-span-4 text-right">
                        <span className="font-bold">Código de Paciente:</span>
                        <span className="ml-2">{selectedResult.pacienteId}</span>
                      </div>
                    </div>

                    {/* Fila 4: Fecha de Exámen | Código Examen <Tipo> */}
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span className="font-bold">Fecha de Exámen:</span>
                        <span className="ml-2">
                          {formatFoxProDateTime(selectedResult.fechaExamen)}
                        </span>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="font-bold">{examTitles.codeLabel}:</span>
                        <span className="ml-2">
                          {selectedResult.legacyId ?? selectedResult.id}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cuadro Principal de Resultados con borde negro (Ancho Completo) */}
              {isHalfSlip ? (
                <div className="mt-1 print-break-inside-avoid">
                  {renderExamBody(selectedResult)}
                </div>
              ) : (
                <div className="border border-black mt-1.5 px-4 py-3 min-h-[390px] print:min-h-[320px]">
                  {renderExamBody(selectedResult)}
                </div>
              )}

              {/* Bloque de Firma de la Licenciada Regente (Formato Oficial .frx) */}
              <div
                className={`${
                  isHalfSlip ? 'mt-5 print:mt-4 pr-4' : 'mt-12 print:mt-8 pr-2'
                } flex justify-end text-black print-break-inside-avoid`}
              >
                <div className="w-72">
                  <div className="flex items-end gap-1.5">
                    <span className="text-[12.5px] font-bold leading-none">F.)</span>
                    <div className="flex-1 border-b border-black h-4" />
                  </div>
                  <div className="pl-6 pt-0.5 text-center leading-tight">
                    <p className="text-[12px] font-bold">Responsable</p>
                    {!isHalfSlip && (
                      <>
                        <p className="text-[12px] font-semibold mt-0.5">
                          {settings.nombreRegente || 'Lic. Margarita Lara Posada'}
                        </p>
                        <p className="text-[11px] font-medium">
                          J.V.P.L.C.: {settings.codRegente || 1173}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
            );
          })() : (
            <div className="py-16 text-center text-sm text-[#5f6368]">
              {loading
                ? 'Cargando boleta oficial...'
                : cleanParamPatientId
                  ? `No se encontraron boletas registradas para el paciente #${cleanParamPatientId}.`
                  : 'Seleccione un resultado del panel izquierdo para previsualizar el reporte.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;
