import React, { useEffect, useState } from 'react';
import { Printer, FileText, Building2 } from 'lucide-react';
import {
  fetchResults,
  fetchSettings
} from '../../infrastructure/tauri-commands';
import { ExamResult, ClinicSettings } from '../../shared/types';

export const ReportsPage: React.FC = () => {
  const [results, setResults] = useState<ExamResult[]>([]);
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);
  const [settings, setSettings] = useState<ClinicSettings>({
    id: 1,
    nombre: 'LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS',
    direccion: '3a. Avenida Norte y Pasaje Don Rúa, San Salvador',
    codRegente: 1173,
    nombreRegente: 'Lic. Margarita Lara Posada',
    telefono: '2526-9734',
    fax: '',
    rutaLogo: 'C:\\APLIOCON\\IMAGENES\\MARIA09.JPG'
  });

  useEffect(() => {
    const load = async () => {
      const [res, cfg] = await Promise.all([fetchResults('ALL'), fetchSettings()]);
      setResults(res);
      if (res.length > 0) setSelectedResult(res[0]);
      setSettings(cfg);
    };
    load();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-teal-600">
            Emisión de Boletas Oficiales (.frx)
          </span>
          <h1 className="text-2xl font-black text-slate-900">
            Reportes e Impresión de Resultados Clínicos
          </h1>
        </div>
        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700"
        >
          <Printer className="h-4 w-4" /> Imprimir Reporte Oficial
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 print:hidden max-h-[650px] overflow-y-auto">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2">
            Seleccionar Resultado para Impresión ({results.length})
          </h3>
          {results.map((r) => {
            const active =
              selectedResult &&
              selectedResult.id === r.id &&
              selectedResult.tipo === r.tipo;
            return (
              <button
                key={`${r.tipo}-${r.id}`}
                onClick={() => setSelectedResult(r)}
                className={`w-full text-left rounded-xl p-3 border transition ${
                  active
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-slate-100 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-teal-100/80 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                    {r.tipo}
                  </span>
                  <span className="text-[11px] text-slate-400">{r.fechaExamen}</span>
                </div>
                <p className="mt-1.5 text-xs font-bold text-slate-800">{r.pacienteNombre}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 truncate">{r.resumen}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm print:border-none print:shadow-none">
          {selectedResult ? (
            <div className="space-y-6">
              <div className="border-b-2 border-teal-700 pb-5 text-center">
                <div className="inline-flex items-center gap-2 text-teal-700 font-black text-xs uppercase tracking-widest mb-1">
                  <Building2 className="h-4 w-4" /> Obras Sociales Salesianas - Clínica Parroquial
                </div>
                <h2 className="text-xl font-black text-slate-900 uppercase">
                  {settings.nombre}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {settings.direccion} • Teléfono: {settings.telefono}
                </p>
                <p className="text-xs font-bold text-slate-700 mt-0.5">
                  Regente: {settings.nombreRegente} (Cód. JVPLC #{settings.codRegente})
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 rounded-xl bg-slate-50 p-4 border border-slate-200 text-xs">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Paciente
                  </span>
                  <span className="font-bold text-slate-900 text-sm">
                    {selectedResult.pacienteNombre}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Área de Examen
                  </span>
                  <span className="font-bold text-teal-700 text-sm">
                    {selectedResult.tipo}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Fecha de Emisión
                  </span>
                  <span className="font-bold text-slate-800 text-sm">
                    {selectedResult.fechaExamen}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-teal-600" />
                  Determinaciones Analíticas Reportadas
                </h4>
                <table className="w-full text-left border-collapse border border-slate-200 rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
                      <th className="py-2.5 px-4 border-b border-slate-200">Parámetro Clínico</th>
                      <th className="py-2.5 px-4 border-b border-slate-200">Resultado Obtenido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {Object.entries(selectedResult.detalles || {}).map(([k, v]) => (
                      <tr key={k}>
                        <td className="py-2.5 px-4 font-bold uppercase text-xs text-slate-700">
                          {k}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {v !== null && v !== undefined && String(v) !== '' ? String(v) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-14 flex flex-col sm:flex-row items-center justify-between gap-8 text-center">
                <div className="text-xs text-slate-400 text-left">
                  <p>Sistema Clínico ApliOcon</p>
                  <p>Boleta de Resultado #LAB-{selectedResult.legacyId ?? selectedResult.id}</p>
                </div>
                <div className="w-64 border-t border-slate-400 pt-2">
                  <p className="text-xs font-bold text-slate-800">
                    {settings.nombreRegente}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Profesional en Laboratorio Clínico • JVPLC #{settings.codRegente}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-slate-400">
              Seleccione un resultado del panel izquierdo para previsualizar el reporte.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;
