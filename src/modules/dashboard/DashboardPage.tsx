import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FlaskConical,
  Stethoscope,
  ClipboardCheck,
  ArrowRight,
  Microscope,
  FileBarChart2,
  UserPlus,
  Activity,
} from 'lucide-react';
import {
  fetchDashboardStats,
  fetchPatients,
  fetchResults,
} from '../../infrastructure/tauri-commands';
import type { DashboardStats, Patient, ExamResult } from '../../shared/types';

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentPatients, setRecentPatients] = useState<Patient[]>([]);
  const [recentResults, setRecentResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [s, p, r] = await Promise.all([
          fetchDashboardStats(),
          fetchPatients('', 8, 0),
          fetchResults('ALL', undefined, 8),
        ]);
        if (!active) return;
        setStats(s);
        setRecentPatients(p);
        setRecentResults(r);
      } catch (err) {
        console.error('Error cargando dashboard:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const counts = stats?.countsByType ?? {
    heces: 0,
    orina: 0,
    hematologia: 0,
    quimica: 0,
    bacteriologia: 0,
    diversos: 0,
  };

  return (
    <div className="space-y-6">
      {/* Cabecera Institucional */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-700 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/30 text-blue-100 border border-blue-400/30 mb-2">
            <Activity size={13} /> Sistema Clínico SACIPELAC · ApliOcon
          </span>
          <h1 className="text-2xl font-bold tracking-tight">
            Laboratorio Clínico María Auxiliadora — Salesianos
          </h1>
          <p className="text-blue-200 text-sm mt-0.5">
            3a. Avenida Norte y Pasaje Don Rúa, San Salvador · Regente: Lic. Margarita Lara Posada (Cód. 1173)
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/patients"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-blue-900 font-semibold text-sm shadow hover:bg-blue-50 transition-colors"
          >
            <UserPlus size={16} /> Nuevo Paciente
          </Link>
          <Link
            to="/results"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold text-sm border border-blue-400/40 hover:bg-blue-500 transition-colors"
          >
            <Microscope size={16} /> Registrar Resultado
          </Link>
        </div>
      </div>

      {/* Tarjetas de Indicadores Principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <Users size={24} />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase">Pacientes Registrados</p>
            <p className="text-2xl font-bold text-gray-900">
              {loading ? '...' : (stats?.totalPatients ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-blue-600 mt-0.5">Expedientes activos en BD</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <FlaskConical size={24} />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase">Exámenes Procesados</p>
            <p className="text-2xl font-bold text-gray-900">
              {loading ? '...' : (stats?.totalExams ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-emerald-600 mt-0.5">6 áreas clínicas integradas</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
            <Stethoscope size={24} />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase">Médicos Remitentes</p>
            <p className="text-2xl font-bold text-gray-900">
              {loading ? '...' : (stats?.totalDoctors ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-purple-600 mt-0.5">Directorio médico activo</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <ClipboardCheck size={24} />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase">Órdenes por Validar</p>
            <p className="text-2xl font-bold text-gray-900">
              {loading ? '...' : (stats?.pendingResults ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-amber-600 mt-0.5">Control de órdenes médicas</p>
          </div>
        </div>
      </div>

      {/* Desglose por Área de Laboratorio */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-gray-900">Resultados por Área Clínica</h3>
            <p className="text-xs text-gray-500">Distribución de exámenes registrados en la base de datos SQLite</p>
          </div>
          <Link
            to="/reports"
            className="text-xs font-semibold text-blue-700 hover:text-blue-900 inline-flex items-center gap-1"
          >
            <FileBarChart2 size={14} /> Ver e Imprimir Reportes <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Coprología (Heces)', count: counts.heces, color: 'bg-amber-50 border-amber-200 text-amber-900' },
            { label: 'Urianálisis (Orina)', count: counts.orina, color: 'bg-yellow-50 border-yellow-200 text-yellow-900' },
            { label: 'Hematología', count: counts.hematologia, color: 'bg-red-50 border-red-200 text-red-900' },
            { label: 'Química Sanguínea', count: counts.quimica, color: 'bg-blue-50 border-blue-200 text-blue-900' },
            { label: 'Bacteriología', count: counts.bacteriologia, color: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
            { label: 'Exámenes Diversos', count: counts.diversos, color: 'bg-purple-50 border-purple-200 text-purple-900' },
          ].map((item) => (
            <Link
              key={item.label}
              to="/results"
              className={`p-3.5 rounded-xl border ${item.color} hover:shadow-sm transition-shadow`}
            >
              <p className="text-xs font-medium opacity-80">{item.label}</p>
              <p className="text-xl font-bold mt-1">{item.count.toLocaleString()}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Tablas de Últimos Pacientes y Últimos Resultados */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Últimos Pacientes */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Últimos Pacientes Registrados</h3>
              <p className="text-xs text-gray-500">Expedientes más recientes en el padrón clínico</p>
            </div>
            <Link
              to="/patients"
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
            >
              Ver todos <ArrowRight size={13} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-600 uppercase">
                <tr>
                  <th className="py-2.5 px-4">Código</th>
                  <th className="py-2.5 px-4">Paciente</th>
                  <th className="py-2.5 px-4">Sexo</th>
                  <th className="py-2.5 px-4">Edad</th>
                  <th className="py-2.5 px-4 text-right">Expediente</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentPatients.map((p) => (
                  <tr key={p.id ?? p.legacyId} className="hover:bg-blue-50/40">
                    <td className="py-2.5 px-4 font-mono font-semibold text-blue-700">
                      #{p.legacyId ?? p.id}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-gray-900">
                      {p.nombres} {p.apellidos}
                    </td>
                    <td className="py-2.5 px-4 text-gray-600">{p.sexo}</td>
                    <td className="py-2.5 px-4 text-gray-600">
                      {p.edadAnos != null ? `${p.edadAnos} años` : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Link
                        to={`/patients/${p.id ?? p.legacyId}`}
                        className="text-blue-600 hover:underline font-medium"
                      >
                        Abrir
                      </Link>
                    </td>
                  </tr>
                ))}
                {!loading && recentPatients.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-gray-400">
                      No hay pacientes registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Últimos Resultados Clínicos */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Últimos Exámenes de Laboratorio</h3>
              <p className="text-xs text-gray-500">Resultados clínicos procesados recientemente</p>
            </div>
            <Link
              to="/results"
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
            >
              Ver todos <ArrowRight size={13} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-600 uppercase">
                <tr>
                  <th className="py-2.5 px-4">Área</th>
                  <th className="py-2.5 px-4">Paciente</th>
                  <th className="py-2.5 px-4">Resumen Clínico</th>
                  <th className="py-2.5 px-4">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentResults.map((r) => (
                  <tr key={`${r.tipo}-${r.id}`} className="hover:bg-blue-50/40">
                    <td className="py-2.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-800">
                        {r.tipo}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-gray-900">
                      {r.pacienteNombre}
                    </td>
                    <td className="py-2.5 px-4 text-gray-600 max-w-xs truncate" title={r.resumen}>
                      {r.resumen}
                    </td>
                    <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">
                      {r.fechaExamen.slice(0, 10)}
                    </td>
                  </tr>
                ))}
                {!loading && recentResults.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-gray-400">
                      No hay resultados registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
