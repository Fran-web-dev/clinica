import React, { useEffect, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Trash2,
  Eye,
  X,
  Calculator,
  FileUp,
} from 'lucide-react';
import {
  fetchResults,
  addResult,
  removeResult,
  fetchPatients,
} from '../../infrastructure/tauri-commands';
import { ExamResult, Patient } from '../../shared/types';
import {
  formatClinicalLabel,
  formatClinicalValue,
  formatDateDDMMYYYY,
  matchesSearchWithCode,
} from '../../shared/utils/formatters';
import {
  extractTextFromWordFile,
  mapWordTextToClinicalResult,
} from '../../shared/utils/wordImport';
import { useDialog } from '../../app/providers/DialogProvider';
import { AlertBanner } from '../../shared/components/AlertBanner';
import { GoogleSearchBar } from '../../shared/components/GoogleSearchBar';
import { ModalPortal } from '../../shared/components/ModalPortal';

const EXAM_TABS = [
  { id: 'ALL', label: 'Todos los Resultados' },
  { id: 'HECES', label: 'Heces' },
  { id: 'ORINA', label: 'Orina' },
  { id: 'HEMATOLOGIA', label: 'Hematología' },
  { id: 'QUIMICA', label: 'Química Sanguínea' },
  { id: 'BACTERIOLOGIA', label: 'Bacteriología' },
  { id: 'DIVERSOS', label: 'Exámenes Diversos' },
];

export const ResultsPage: React.FC = () => {
  const { confirm, showAlert } = useDialog();
  const [activeType, setActiveType] = useState<string>('ALL');
  const [results, setResults] = useState<ExamResult[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [wordStatusMsg, setWordStatusMsg] = useState<string | null>(null);
  const wordInputRef = useRef<HTMLInputElement | null>(null);

  const [formExamType, setFormExamType] = useState<string>('QUIMICA');
  const [formPatientId, setFormPatientId] = useState<number>(1);
  const [details, setDetails] = useState<Record<string, string>>({
    glucosa: '92',
    colesterol: '185',
    trigliceridos: '140',
    nitrogenoUreico: '14.0',
    urea: '30.0',
    creatinina: '0.9',
    acidoUrico: '4.8',
    proteinasTotales: '7.2',
    albumina: '4.4',
    globulina: '2.8',
    relacionAg: '1.57',
    bilirrubinaTotal: '0.8',
    bilirrubinaDirecta: '0.2',
    bilirrubinaIndirecta: '0.6',
    observaciones: 'VALORES DENTRO DE RANGO NORMAL',
  });

  const loadData = async (typeFilter: string) => {
    setLoading(true);
    try {
      const [res, pat] = await Promise.all([
        fetchResults(typeFilter),
        fetchPatients(),
      ]);
      setResults(res);
      setPatients(pat);
      if (pat.length > 0 && pat[0].id) setFormPatientId(pat[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(activeType);
  }, [activeType]);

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

  const handleExamTypeTemplateChange = (type: string) => {
    setFormExamType(type);
    if (type === 'HECES') {
      setDetails({
        color: 'CAFE',
        consistencia: 'PASTOSA',
        mucus: 'NEGATIVO',
        sangreOculta: 'NEGATIVO',
        leucocitos: 'NO SE OBSERVAN',
        hematies: 'NO SE OBSERVAN',
        macroscopico: 'MODERADOS',
        microscopico: 'NO SE OBSERVAN PARASITOS',
        observaciones: 'SIN PARASITOS EN LA MUESTRA EXAMINADA',
      });
    } else if (type === 'ORINA') {
      setDetails({
        color: 'AMARILLO',
        aspecto: 'LIMPIO',
        densidad: '1020',
        ph: '6.0',
        proteina: 'NEGATIVO',
        glucosa: 'NEGATIVO',
        sangreOculta: 'NEGATIVO',
        leucocitos: '1 - 3 X CAMPO',
        hematies: '0 - 1 X CAMPO',
        celulasEpiteliales: 'ESCASAS',
        bacterias: 'ESCASAS',
        observaciones: 'EXAMEN GENERAL DE ORINA NORMAL',
      });
    } else if (type === 'HEMATOLOGIA') {
      setDetails({
        globulosRojos: '4650000',
        hemoglobina: '14.2',
        hematocrito: '43',
        vcm: '92.5',
        gbcm: '30.5',
        chbcm: '33.0',
        globulosBlancos: '7100',
        neutrofilosSegmentados: '60',
        linfocitos: '32',
        monocitos: '5',
        eosinofilos: '3',
        plaquetas: '265000',
        observaciones: 'SERIE ROJA, BLANCA Y PLAQUETARIA NORMAL',
      });
    } else if (type === 'QUIMICA') {
      setDetails({
        glucosa: '92',
        colesterol: '185',
        trigliceridos: '140',
        nitrogenoUreico: '14.0',
        urea: '30.0',
        creatinina: '0.9',
        acidoUrico: '4.8',
        proteinasTotales: '7.2',
        albumina: '4.4',
        globulina: '2.8',
        relacionAg: '1.57',
        bilirrubinaTotal: '0.8',
        bilirrubinaDirecta: '0.2',
        bilirrubinaIndirecta: '0.6',
        observaciones: 'PERFIL BIOQUIMICO NORMAL',
      });
    } else if (type === 'BACTERIOLOGIA') {
      setDetails({
        muestra: 'ORINA',
        tipoCultivo: 'UROCULTIVO',
        bacteriaAislada: 'NEGATIVO A LAS 48 HORAS DE INCUBACION',
        recuentoColonias: '0 UFC/ml',
        observaciones: 'NO HUBO CRECIMIENTO BACTERIANO',
      });
    } else {
      setDetails({
        examenRealizado: 'PRUEBA RAPIDA DE EMBARAZO (HCG)',
        muestra: 'SUERO SANGUINEO',
        observaciones: '',
      });
    }
  };

  const handleDetailChange = (key: string, val: string) => {
    const next = { ...details, [key]: val };

    if (formExamType === 'QUIMICA') {
      if (key === 'nitrogenoUreico') {
        const bun = parseFloat(val);
        if (!isNaN(bun)) next.urea = (bun * 2.14).toFixed(2);
      } else if (key === 'urea') {
        const urea = parseFloat(val);
        if (!isNaN(urea) && urea > 0) next.nitrogenoUreico = (urea / 2.14).toFixed(2);
      }

      if (key === 'proteinasTotales' || key === 'albumina') {
        const pt = parseFloat(next.proteinasTotales || '0');
        const alb = parseFloat(next.albumina || '0');
        if (!isNaN(pt) && !isNaN(alb) && pt >= alb) {
          const glob = pt - alb;
          next.globulina = glob.toFixed(2);
          if (glob > 0) next.relacionAg = (alb / glob).toFixed(2);
        }
      }

      if (key === 'bilirrubinaTotal' || key === 'bilirrubinaDirecta') {
        const bt = parseFloat(next.bilirrubinaTotal || '0');
        const bd = parseFloat(next.bilirrubinaDirecta || '0');
        if (!isNaN(bt) && !isNaN(bd) && bt >= bd) {
          next.bilirrubinaIndirecta = (bt - bd).toFixed(2);
        }
      }
    } else if (formExamType === 'HEMATOLOGIA') {
      if (key === 'globulosRojos' || key === 'hemoglobina' || key === 'hematocrito') {
        const gr = parseFloat(next.globulosRojos || '0');
        const hb = parseFloat(next.hemoglobina || '0');
        const hto = parseFloat(next.hematocrito || '0');
        if (gr > 0 && hto > 0) {
          next.vcm = ((hto * 10000000) / gr).toFixed(1);
        }
        if (gr > 0 && hb > 0) {
          next.gbcm = ((hb * 10000000) / gr).toFixed(1);
        }
        if (hto > 0 && hb > 0) {
          next.chbcm = ((hb * 100) / hto).toFixed(1);
        }
      }
    }

    setDetails(next);
  };

  const handleWordFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await extractTextFromWordFile(file);
      if (!text.trim()) {
        await showAlert({
          title: 'Documento vacío',
          message: 'No se encontró texto legible dentro del archivo seleccionado.',
          variant: 'warning',
        });
        return;
      }
      const mapped = mapWordTextToClinicalResult(text, patients);
      setFormExamType(mapped.detectedCategory);
      setDetails(mapped.mappedDetails);
      if (mapped.detectedPatientId) {
        setFormPatientId(mapped.detectedPatientId);
      }
      setWordStatusMsg(
        `Documento "${file.name}" mapeado correctamente → Categoría asignada: ${mapped.detectedCategory}${
          mapped.detectedPatientName ? ` · Paciente: ${mapped.detectedPatientName}` : ''
        }`
      );
    } catch (err) {
      await showAlert({
        title: 'Error al leer archivo Word',
        message: err instanceof Error ? err.message : 'No se pudo procesar el documento Word.',
        variant: 'warning',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateResult = async (e: React.FormEvent) => {
    e.preventDefault();
    await addResult({
      tipo: formExamType,
      pacienteId: Number(formPatientId),
      detalles: details,
    });
    setCreateOpen(false);
    setWordStatusMsg(null);
    await loadData(activeType);
  };

  const handleDelete = async (r: ExamResult) => {
    const ok = await confirm({
      title: 'Eliminar resultado clínico',
      message: `¿Está seguro de eliminar el resultado #${r.legacyId ?? r.id} de ${r.tipo} (${r.pacienteNombre})?`,
      confirmLabel: 'Eliminar resultado',
      variant: 'danger',
    });
    if (!ok) return;
    await removeResult(r.tipo, r.id);
    await loadData(activeType);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-[#1a73e8]">
            6 Áreas Clínicas (Heces, Orina, Hematología, Química, Bacteriología, Diversos)
          </span>
          <h1 className="text-xl font-normal text-[#202124]">
            Resultados de Exámenes de Laboratorio ({filteredResults.length})
          </h1>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0]"
        >
          <Plus className="h-4 w-4" /> Registrar Resultado Clínico
        </button>
      </div>

      {/* Pestañas estilo chips de Google y búsqueda en tiempo real */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {EXAM_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveType(t.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                activeType === t.id
                  ? 'bg-[#e8f0fe] text-[#1a73e8] border border-[#d2e3fc]'
                  : 'bg-white border border-[#dadce0] text-[#5f6368] hover:bg-[#f8f9fa]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <GoogleSearchBar
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Buscar por paciente, área o valor..."
          storageKey="results"
          suggestions={results.slice(0, 25).map((r) => r.pacienteNombre)}
          className="w-full md:w-80"
        />
      </div>

      <div className="rounded-2xl border border-[#dadce0] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#dadce0] bg-[#f8f9fa] text-xs font-medium text-[#5f6368]">
                <th className="py-3 px-4">Área</th>
                <th className="py-3 px-4">Paciente</th>
                <th className="py-3 px-4">Resumen de Valores Clínicos</th>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dadce0]/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#5f6368]">
                    Consultando resultados de laboratorio...
                  </td>
                </tr>
              ) : filteredResults.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#5f6368]">
                    No se encontraron resultados con ese criterio.
                  </td>
                </tr>
              ) : (
                filteredResults.map((r) => (
                  <tr key={`${r.tipo}-${r.id}`} className="hover:bg-[#f8f9fa]">
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f0fe] px-2.5 py-0.5 text-[11px] font-medium text-[#1a73e8]">
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        {r.tipo}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#202124]">{r.pacienteNombre}</td>
                    <td className="py-3 px-4 text-[#5f6368]">{r.resumen}</td>
                    <td className="py-3 px-4 text-[#5f6368] font-mono">
                      {formatDateDDMMYYYY(r.fechaExamen, true)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => setSelectedResult(r)}
                          title="Ver Detalle Completo"
                          className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#e8f0fe] hover:text-[#1a73e8]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(r)}
                          title="Eliminar Resultado"
                          className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#d93025]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Ver Detalle */}
      {selectedResult && (
        <ModalPortal onClose={() => setSelectedResult(null)}>
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-[#dadce0] overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between border-b border-[#dadce0] px-6 py-4 shrink-0">
              <div>
                <span className="rounded-full bg-[#e8f0fe] px-2.5 py-0.5 text-xs font-medium text-[#1a73e8]">
                  {selectedResult.tipo}
                </span>
                <h3 className="mt-1 text-base font-medium text-[#202124]">
                  {selectedResult.pacienteNombre}
                </h3>
              </div>
              <button
                onClick={() => setSelectedResult(null)}
                className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#f1f3f4] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <div className="grid grid-cols-2 gap-3">
                {(() => {
                  const validEntries = Object.entries(selectedResult.detalles || {})
                    .map(([k, v]) => ({ key: k, val: formatClinicalValue(k, v) }))
                    .filter((item): item is { key: string; val: string } => Boolean(item.val));

                  if (validEntries.length === 0) {
                    return (
                      <div className="col-span-2 rounded-xl bg-[#f8f9fa] border border-[#dadce0] p-4">
                        <span className="block text-[10px] font-medium uppercase text-[#5f6368]">
                          Resumen Registrado
                        </span>
                        <span className="mt-1 block text-xs font-medium text-[#202124] whitespace-pre-wrap">
                          {selectedResult.resumen || 'Resultado clínico registrado'}
                        </span>
                      </div>
                    );
                  }

                  return validEntries.map(({ key: k, val: formattedVal }) => (
                    <div
                      key={k}
                      className={`rounded-xl bg-[#f8f9fa] border border-[#dadce0] p-3 ${
                        k === 'observaciones' || k === 'parasitos'
                          ? 'col-span-2 whitespace-pre-wrap'
                          : ''
                      }`}
                    >
                      <span className="block text-[10px] font-medium uppercase text-[#5f6368]">
                        {formatClinicalLabel(k)}
                      </span>
                      <span className="text-xs font-medium text-[#202124]">
                        {formattedVal}
                      </span>
                    </div>
                  ));
                })()}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#dadce0] bg-white shrink-0 flex justify-end">
              <button
                onClick={() => setSelectedResult(null)}
                className="rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white hover:bg-[#1557b0] cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal Registrar Resultado */}
      {createOpen && (
        <ModalPortal>
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-[#dadce0] overflow-hidden flex flex-col max-h-[88vh]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dadce0] px-6 py-4 shrink-0">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-[#1a73e8]" />
                <h3 className="text-base font-medium text-[#202124]">
                  Registrar Nuevo Resultado Clínico
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => wordInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-[#f8faff] hover:bg-[#e8f0fe] px-4 py-1.5 text-xs font-medium text-[#1a73e8] transition-colors cursor-pointer"
                >
                  <FileUp className="h-4 w-4" />
                  Importar desde Word
                </button>
                <input
                  ref={wordInputRef}
                  type="file"
                  accept=".docx,.doc,.rtf,.txt"
                  onChange={handleWordFileImport}
                  className="hidden"
                />
                <button
                  onClick={() => {
                    setCreateOpen(false);
                    setWordStatusMsg(null);
                  }}
                  className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#f1f3f4] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateResult} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                {wordStatusMsg && (
                  <AlertBanner
                    variant="success"
                    title="Importación desde Word:"
                    onClose={() => setWordStatusMsg(null)}
                  >
                    {wordStatusMsg}
                  </AlertBanner>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#444746] mb-1">
                      Área de Laboratorio
                    </label>
                    <select
                      value={formExamType}
                      onChange={(e) => handleExamTypeTemplateChange(e.target.value)}
                      className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm font-medium focus:border-[#1a73e8] focus:outline-none"
                    >
                      <option value="QUIMICA">QUÍMICA SANGUÍNEA (Auto-fórmulas BUN/Urea/A-G)</option>
                      <option value="HEMATOLOGIA">HEMATOLOGÍA (Auto-fórmulas VCM/GBCM/CHBCM)</option>
                      <option value="HECES">COPROLOGÍA (HECES)</option>
                      <option value="ORINA">UROANÁLISIS (ORINA)</option>
                      <option value="BACTERIOLOGIA">BACTERIOLOGÍA</option>
                      <option value="DIVERSOS">EXÁMENES DIVERSOS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#444746] mb-1">
                      Paciente
                    </label>
                    <select
                      value={formPatientId}
                      onChange={(e) => setFormPatientId(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                    >
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          #{p.legacyId ?? p.id} - {p.nombres} {p.apellidos}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <AlertBanner variant="info" title="Fórmulas Clínicas Automáticas Activas:">
                  En Química Sanguínea se calculan automáticamente Urea (BUN × 2.14), Globulina,
                  Relación A/G y Bilirrubina Indirecta. En Hematología se calculan VCM, GBCM y CHBCM.
                </AlertBanner>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {Object.entries(details).map(([k, v]) => (
                    <div
                      key={k}
                      className={k === 'observaciones' ? 'sm:col-span-3' : ''}
                    >
                      <label className="block text-[11px] font-medium uppercase text-[#5f6368] mb-1">
                        {k === 'observaciones' ? 'Observaciones' : formatClinicalLabel(k)}
                      </label>
                      {k === 'observaciones' && formExamType === 'DIVERSOS' ? (
                        <textarea
                          rows={5}
                          value={v}
                          onChange={(e) => handleDetailChange(k, e.target.value)}
                          className="w-full rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm focus:border-[#1a73e8] focus:ring-2 focus:ring-[#1a73e8]/20 focus:outline-none resize-y"
                        />
                      ) : (
                        <input
                          type="text"
                          value={v}
                          onChange={(e) => handleDetailChange(k, e.target.value)}
                          className="w-full rounded-lg border border-[#dadce0] px-3 py-1.5 text-sm focus:border-[#1a73e8] focus:outline-none"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 px-6 py-4 border-t border-[#dadce0] bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen(false);
                    setWordStatusMsg(null);
                  }}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white hover:bg-[#1557b0] cursor-pointer"
                >
                  Guardar Resultado
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default ResultsPage;
