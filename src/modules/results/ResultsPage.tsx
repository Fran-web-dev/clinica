import React, { useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Trash2,
  Eye,
  X,
  Calculator
} from 'lucide-react';
import {
  fetchResults,
  addResult,
  removeResult,
  fetchPatients
} from '../../infrastructure/tauri-commands';
import { ExamResult, Patient } from '../../shared/types';

const EXAM_TABS = [
  { id: 'ALL', label: 'Todos los Resultados' },
  { id: 'HECES', label: 'Heces' },
  { id: 'ORINA', label: 'Orina' },
  { id: 'HEMATOLOGIA', label: 'Hematología' },
  { id: 'QUIMICA', label: 'Química Sanguínea' },
  { id: 'BACTERIOLOGIA', label: 'Bacteriología' },
  { id: 'DIVERSOS', label: 'Exámenes Diversos' }
];

export const ResultsPage: React.FC = () => {
  const [activeType, setActiveType] = useState<string>('ALL');
  const [results, setResults] = useState<ExamResult[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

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
    observaciones: 'VALORES DENTRO DE RANGO NORMAL'
  });

  const loadData = async (typeFilter: string) => {
    setLoading(true);
    try {
      const [res, pat] = await Promise.all([
        fetchResults(typeFilter),
        fetchPatients()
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
        observaciones: 'SIN PARASITOS EN LA MUESTRA EXAMINADA'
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
        observaciones: 'EXAMEN GENERAL DE ORINA NORMAL'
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
        observaciones: 'SERIE ROJA, BLANCA Y PLAQUETARIA NORMAL'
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
        observaciones: 'PERFIL BIOQUIMICO NORMAL'
      });
    } else if (type === 'BACTERIOLOGIA') {
      setDetails({
        muestra: 'ORINA',
        tipoCultivo: 'UROCULTIVO',
        bacteriaAislada: 'NEGATIVO A LAS 48 HORAS DE INCUBACION',
        recuentoColonias: '0 UFC/ml',
        observaciones: 'NO HUBO CRECIMIENTO BACTERIANO'
      });
    } else {
      setDetails({
        examenRealizado: 'PRUEBA RAPIDA DE EMBARAZO (HCG)',
        muestra: 'SUERO SANGUINEO',
        observacion1: 'RESULTADO: NEGATIVO',
        observacion2: '',
        observacion3: '',
        observacion4: ''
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

  const handleCreateResult = async (e: React.FormEvent) => {
    e.preventDefault();
    await addResult({
      tipo: formExamType,
      pacienteId: Number(formPatientId),
      detalles: details
    });
    setCreateOpen(false);
    await loadData(activeType);
  };

  const handleDelete = async (r: ExamResult) => {
    if (!window.confirm(`¿Eliminar resultado #${r.id} de ${r.tipo}?`)) return;
    await removeResult(r.tipo, r.id);
    await loadData(activeType);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-teal-600">
            6 Áreas Clínicas (Heces, Orina, Hematología, Química, Bacteriología, Diversos)
          </span>
          <h1 className="text-2xl font-black text-slate-900">
            Resultados de Exámenes de Laboratorio
          </h1>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" /> Registrar Resultado Clínico
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {EXAM_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveType(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeType === t.id
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Área</th>
                <th className="py-3.5 px-4">Paciente</th>
                <th className="py-3.5 px-4">Resumen de Valores Clínicos</th>
                <th className="py-3.5 px-4">Fecha</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Consultando resultados de laboratorio...
                  </td>
                </tr>
              ) : results.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No hay resultados registrados en esta categoría.
                  </td>
                </tr>
              ) : (
                results.map((r) => (
                  <tr key={`${r.tipo}-${r.id}`} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        {r.tipo}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800">{r.pacienteNombre}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{r.resumen}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{r.fechaExamen}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => setSelectedResult(r)}
                          title="Ver Detalle Completo"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-teal-50 hover:text-teal-700"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(r)}
                          title="Eliminar Resultado"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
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

      {selectedResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700">
                  {selectedResult.tipo}
                </span>
                <h3 className="mt-1 text-base font-bold text-slate-900">
                  {selectedResult.pacienteNombre}
                </h3>
              </div>
              <button onClick={() => setSelectedResult(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto">
              {Object.entries(selectedResult.detalles || {}).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-3">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    {k}
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {v !== null && v !== undefined && String(v) !== '' ? String(v) : '—'}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setSelectedResult(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-teal-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Registrar Nuevo Resultado Clínico
                </h3>
              </div>
              <button onClick={() => setCreateOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleCreateResult} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Área de Laboratorio
                  </label>
                  <select
                    value={formExamType}
                    onChange={(e) => handleExamTypeTemplateChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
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
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Paciente
                  </label>
                  <select
                    value={formPatientId}
                    onChange={(e) => setFormPatientId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        #{p.legacyId ?? p.id} - {p.nombres} {p.apellidos}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-teal-50/60 border border-teal-100 px-3.5 py-2 text-xs text-teal-800">
                <strong>Fórmulas Clínicas Automáticas Activas:</strong> En Química Sanguínea se
                calculan automáticamente Urea (BUN × 2.14), Globulina, Relación A/G y Bilirrubina
                Indirecta. En Hematología se calculan VCM, GBCM y CHBCM.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {Object.entries(details).map(([k, v]) => (
                  <div
                    key={k}
                    className={k === 'observaciones' ? 'sm:col-span-3' : ''}
                  >
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      {k}
                    </label>
                    <input
                      type="text"
                      value={v}
                      onChange={(e) => handleDetailChange(k, e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700"
                >
                  Guardar Resultado
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResultsPage;
