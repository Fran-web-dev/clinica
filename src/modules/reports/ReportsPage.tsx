import React, { useEffect, useState } from 'react';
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
      return { title: 'Exámen de Heces', codeLabel: 'Código Examen Heces' };
    case 'ORINA':
      return { title: 'Exámen de Orina', codeLabel: 'Código Examen Orina' };
    case 'HEMATOLOGIA':
      return { title: 'Exámen de Hematología', codeLabel: 'Código Examen Hematología' };
    case 'QUIMICA':
      return { title: 'Exámen de Química', codeLabel: 'Código Examen Química' };
    case 'BACTERIOLOGIA':
      return { title: 'Exámen de Bacteriología', codeLabel: 'Código Examen Bacteriología' };
    default:
      return { title: `Exámen ${tipo}`, codeLabel: `Código Examen ${tipo}` };
  }
}

export const ReportsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [results, setResults] = useState<ExamResult[]>([]);
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);
  const [patientRecord, setPatientRecord] = useState<Patient | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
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

  useEffect(() => {
    const load = async () => {
      const [res, cfg] = await Promise.all([fetchResults('ALL'), fetchSettings()]);
      setResults(res);
      setSettings(cfg);

      const paramPatientId = searchParams.get('patientId');
      if (paramPatientId) {
        setSearchTerm(paramPatientId);
        const match = res.find((r) => String(r.pacienteId) === paramPatientId);
        if (match) {
          setSelectedResult(match);
          return;
        }
      }
      if (res.length > 0) {
        setSelectedResult(res[0]);
      }
    };
    load();
  }, [searchParams]);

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

  const filteredResults = results.filter(
    (r) =>
      matchesSearchWithCode(searchTerm, r.legacyId ?? r.id, [
        r.pacienteNombre,
        r.pacienteId,
        r.tipo,
        r.resumen,
        r.fechaExamen,
      ]) || matchesSearchWithCode(searchTerm, r.pacienteId, [])
  );

  const handlePrint = () => {
    window.print();
  };

  const formattedPatientName = patientRecord
    ? `${patientRecord.nombres.trim()} , ${patientRecord.apellidos.trim()}`
    : selectedResult?.pacienteNombre || '';

  const patientDireccion = patientRecord?.direccion?.trim() || '';
  const patientTelefono = patientRecord?.telefono?.trim() || '';
  const patientSexo =
    patientRecord?.sexo || selectedResult?.pacienteSexo || 'FEMENINO';
  const edadAnos =
    patientRecord?.edadAnos ?? selectedResult?.pacienteEdad ?? 0;
  const edadMeses = patientRecord?.edadMeses ?? 0;
  const examTitles = getExamTitles(selectedResult?.tipo || 'DIVERSOS');

  const renderExamBody = (result: ExamResult) => {
    const tipo = result.tipo.toUpperCase();
    const d = result.detalles || {};

    if (tipo === 'DIVERSOS') {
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
              {d.examenRealizado || '—'}
            </span>
          </div>
          <div className="flex items-baseline">
            <span className="w-36 font-bold shrink-0">Muestra:</span>
            <span className="flex-1 uppercase font-normal">
              {d.muestra || '—'}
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
      const parasitosText = formatClinicalValue('parasitos', d.parasitos);
      return (
        <div className="space-y-3 text-[12px] leading-[1.45] text-black">
          <div className="grid grid-cols-2 gap-x-8 gap-y-1">
            <div className="flex"><span className="w-36 font-bold">Color:</span><span className="uppercase">{d.color || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Leucocitos:</span><span>{d.leucocitos || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Consistencia:</span><span className="uppercase">{d.consistencia || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Hematíes:</span><span>{d.hematies || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Mucus:</span><span className="uppercase">{d.mucus || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Bacterias:</span><span className="uppercase">{d.bacterias || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Sangre Oculta:</span><span className="uppercase">{d.sangreOculta || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Levaduras:</span><span className="uppercase">{d.levaduras || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Restos Macroscópicos:</span><span className="uppercase">{d.macroscopico || '—'}</span></div>
            <div className="flex"><span className="w-36 font-bold">Restos Microscópicos:</span><span className="uppercase">{d.microscopico || '—'}</span></div>
          </div>
          {parasitosText && (
            <div className="pt-2 border-t border-black/30 flex items-start">
              <span className="w-36 font-bold shrink-0">Parásitos:</span>
              <div className="flex-1 whitespace-pre-wrap uppercase">{parasitosText}</div>
            </div>
          )}
          <div className="pt-2 border-t border-black/30 flex items-start">
            <span className="w-36 font-bold shrink-0">Observaciones:</span>
            <div className="flex-1 whitespace-pre-wrap uppercase">{d.observaciones || 'NO SE OBSERVAN PARASITOS'}</div>
          </div>
        </div>
      );
    }

    if (tipo === 'ORINA') {
      return (
        <div className="space-y-3 text-[12px] leading-[1.45] text-black">
          <div className="grid grid-cols-2 gap-x-8 gap-y-1">
            <div className="flex"><span className="w-40 font-bold">Color:</span><span className="uppercase">{d.color || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Hematíes:</span><span>{d.hematies || '—'} x campo</span></div>
            <div className="flex"><span className="w-40 font-bold">Aspecto:</span><span className="uppercase">{d.aspecto || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Leucocitos:</span><span>{d.leucocitos || '—'} x campo</span></div>
            <div className="flex"><span className="w-40 font-bold">Reacción (pH):</span><span>{d.ph ?? '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Células Epiteliales:</span><span className="uppercase">{d.celulasEpiteliales || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Densidad:</span><span>{d.densidad ?? '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Bacterias:</span><span className="uppercase">{d.bacterias || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Nitritos:</span><span className="uppercase">{d.nitritos || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Sangre Oculta:</span><span className="uppercase">{d.sangreOculta || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Glucosa:</span><span className="uppercase">{d.glucosa || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Hemoglobina:</span><span className="uppercase">{d.hemoglobina || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Proteínas:</span><span className="uppercase">{d.proteina || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Cuerpos Cetónicos:</span><span className="uppercase">{d.cuerposCetonicos || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Pigmentos Biliares:</span><span className="uppercase">{d.pigmentosBiliares || '—'}</span></div>
            <div className="flex"><span className="w-40 font-bold">Urobilinógeno:</span><span className="uppercase">{d.urobilinogeno || '—'}</span></div>
          </div>
          {d.observaciones && (
            <div className="pt-3 border-t border-black/30 flex items-start">
              <span className="w-40 font-bold shrink-0">Observaciones:</span>
              <div className="flex-1 whitespace-pre-wrap">{d.observaciones}</div>
            </div>
          )}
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

      return (
        <div className="space-y-1.5 text-[12px] leading-[1.45] text-black">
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
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0] cursor-pointer"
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
              suggestions={results.slice(0, 25).map((r) => r.pacienteNombre)}
            />
          </div>

          <div className="space-y-2 overflow-y-auto flex-1 pr-1">
            {filteredResults.length === 0 ? (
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
          {selectedResult ? (
            <div
              id="printable-report"
              className="mx-auto max-w-[780px] bg-white text-black font-sans select-text"
            >
              {/* Bloque Superior: Imagen María Auxiliadora a la izquierda + Membrete y Caja de Paciente a la derecha */}
              <div className="flex items-stretch gap-3">
                {/* Imagen de María Auxiliadora */}
                <div className="w-[100px] sm:w-[112px] shrink-0 flex flex-col items-center justify-start pt-1">
                  <img
                    src="/maria09.jpg"
                    alt="María Auxiliadora"
                    className="w-full h-[195px] object-contain"
                  />
                </div>

                {/* Membrete Institucional + Cuadro de Datos del Paciente */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  {/* Membrete */}
                  <div className="pl-1">
                    <h2 className="text-[14px] sm:text-[15.5px] font-bold uppercase tracking-tight text-black leading-snug">
                      {settings.nombre ||
                        'LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS'}
                    </h2>

                    <div className="flex items-end justify-between gap-2 mt-0.5">
                      <div className="text-[11.5px] leading-[1.35] text-black space-y-0.5">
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
                        <span className="text-[15px] sm:text-[16px] font-bold text-black">
                          {examTitles.title}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Cuadro de Datos del Paciente con borde negro */}
                  <div className="border border-black px-3 py-1.5 mt-1.5 text-[12px] leading-[1.45] text-black">
                    {/* Fila 1: Paciente | Edad Años */}
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="truncate">
                        <span className="font-bold">Paciente:</span>
                        <span className="ml-4 uppercase">{formattedPatientName}</span>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="font-bold mr-3">Edad:</span>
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
                        <span className="ml-3 uppercase">{patientDireccion}</span>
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

                    {/* Fila 4: Fecha de Examen | Código Examen <Tipo> */}
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span className="font-bold">Fecha de Examen</span>
                        <span className="ml-3">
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
              <div className="border border-black mt-1.5 px-4 py-3 min-h-[390px]">
                {renderExamBody(selectedResult)}
              </div>

              {/* Bloque de Firma de la Licenciada Regente (Formato Oficial .frx) */}
              <div className="mt-12 pr-2 flex justify-end text-black">
                <div className="w-72">
                  <div className="flex items-end gap-1.5">
                    <span className="text-[12.5px] font-bold leading-none">F.)</span>
                    <div className="flex-1 border-b border-black h-4" />
                  </div>
                  <div className="pl-6 pt-1 text-center leading-tight">
                    <p className="text-[12px] font-bold">Responsable</p>
                    <p className="text-[12px] font-semibold mt-0.5">
                      {settings.nombreRegente || 'Lic. Margarita Lara Posada'}
                    </p>
                    <p className="text-[11px] font-medium">
                      J.V.P.L.C.: {settings.codRegente || 1173}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-[#5f6368]">
              Seleccione un resultado del panel izquierdo para previsualizar el reporte.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;
