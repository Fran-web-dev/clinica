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
} from 'lucide-react';
import {
  fetchDashboardStats,
  fetchPatients,
  fetchResults,
} from '../../infrastructure/tauri-commands';
import type { DashboardStats, Patient, ExamResult } from '../../shared/types';
import { formatFullAge } from '../../shared/utils/formatters';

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
      {/* Encabezado estilo Google Workspace */}
      <div className="bg-[#f8f9fa] rounded-2xl border border-[#dadce0] px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#e8f0fe] text-[#1a73e8]">
              ClinicaSuite Pro
            </span>
          </div>
          <h1 className="text-xl font-normal text-[#202124]">
            Laboratorio Clínico María Auxiliadora — Salesianos
          </h1>
          <p className="text-xs text-[#5f6368] mt-1">
            3a. Avenida Norte y Pasaje Don Rúa, San Salvador · Regente: Lic. Margarita Lara Posada (Cód. 1173)
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/patients"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1a73e8] text-white font-medium text-xs hover:bg-[#1557b0] transition-colors shadow-2xs"
          >
            <UserPlus size={15} /> Nuevo Paciente
          </Link>
          <Link
            to="/results"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#1a73e8] font-medium text-xs border border-[#dadce0] hover:bg-[#f8faff] transition-colors"
          >
            <Microscope size={15} /> Registrar Resultado
          </Link>
        </div>
      </div>

      {/* Tarjetas de Indicadores Principales estilo Google Cloud */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#dadce0] flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#e8f0fe] text-[#1a73e8] flex items-center justify-center shrink-0">
            <Users size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#5f6368]">Pacientes Registrados</p>
            <p className="text-2xl font-normal text-[#202124] mt-0.5">
              {loading ? '...' : (stats?.totalPatients ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-[#1a73e8] mt-0.5">Expedientes activos en BD</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#dadce0] flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#e6f4ea] text-[#1e8e3e] flex items-center justify-center shrink-0">
            <FlaskConical size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#5f6368]">Exámenes Procesados</p>
            <p className="text-2xl font-normal text-[#202124] mt-0.5">
              {loading ? '...' : (stats?.totalExams ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-[#1e8e3e] mt-0.5">6 áreas clínicas integradas</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#dadce0] flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#f3e8fd] text-[#9334e6] flex items-center justify-center shrink-0">
            <Stethoscope size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#5f6368]">Médicos Remitentes</p>
            <p className="text-2xl font-normal text-[#202124] mt-0.5">
              {loading ? '...' : (stats?.totalDoctors ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-[#9334e6] mt-0.5">Directorio médico activo</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#dadce0] flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#fef7e0] text-[#e37400] flex items-center justify-center shrink-0">
            <ClipboardCheck size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#5f6368]">Órdenes por Validar</p>
            <p className="text-2xl font-normal text-[#202124] mt-0.5">
              {loading ? '...' : (stats?.pendingResults ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-[#b06000] mt-0.5">Control de órdenes médicas</p>
          </div>
        </div>
      </div>

      {/* Desglose por Área de Laboratorio */}
      <div className="bg-white rounded-2xl border border-[#dadce0] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-medium text-[#202124]">Resultados por Área Clínica</h3>
            <p className="text-xs text-[#5f6368]">Distribución de exámenes registrados en la base de datos SQLite</p>
          </div>
          <Link
            to="/reports"
            className="text-xs font-medium text-[#1a73e8] hover:underline inline-flex items-center gap-1"
          >
            <FileBarChart2 size={14} /> Ver e Imprimir Reportes <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Coprología (Heces)', count: counts.heces, badge: 'bg-[#fef7e0] text-[#b06000]' },
            { label: 'Urianálisis (Orina)', count: counts.orina, badge: 'bg-[#fef7e0] text-[#e37400]' },
            { label: 'Hematología', count: counts.hematologia, badge: 'bg-[#fce8e6] text-[#d93025]' },
            { label: 'Química Sanguínea', count: counts.quimica, badge: 'bg-[#e8f0fe] text-[#1a73e8]' },
            { label: 'Bacteriología', count: counts.bacteriologia, badge: 'bg-[#e6f4ea] text-[#1e8e3e]' },
            { label: 'Exámenes Diversos', count: counts.diversos, badge: 'bg-[#f3e8fd] text-[#9334e6]' },
          ].map((item) => (
            <Link
              key={item.label}
              to="/results"
              className="p-4 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] hover:bg-white hover:border-[#1a73e8] transition-all"
            >
              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${item.badge}`}>
                {item.label}
              </span>
              <p className="text-xl font-normal text-[#202124] mt-2">{item.count.toLocaleString()}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Tablas de Últimos Pacientes y Últimos Resultados */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-[#dadce0] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#dadce0] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-[#202124]">Últimos Pacientes Registrados</h3>
              <p className="text-xs text-[#5f6368]">Expedientes más recientes en el padrón clínico</p>
            </div>
            <Link
              to="/patients"
              className="text-xs font-medium text-[#1a73e8] hover:underline inline-flex items-center gap-1"
            >
              Ver todos <ArrowRight size={13} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8f9fa] text-[#5f6368] border-b border-[#dadce0]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Código</th>
                  <th className="py-2.5 px-4 font-medium">Paciente</th>
                  <th className="py-2.5 px-4 font-medium">Sexo</th>
                  <th className="py-2.5 px-4 font-medium">Edad</th>
                  <th className="py-2.5 px-4 font-medium text-right">Expediente</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dadce0]/60">
                {recentPatients.map((p) => (
                  <tr key={p.id ?? p.legacyId} className="hover:bg-[#f8f9fa]">
                    <td className="py-2.5 px-4 font-mono font-medium text-[#1a73e8]">
                      #{p.legacyId ?? p.id}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#202124]">
                      {p.nombres} {p.apellidos}
                    </td>
                    <td className="py-2.5 px-4 text-[#5f6368]">{p.sexo}</td>
                    <td className="py-2.5 px-4 text-[#5f6368]">
                      {formatFullAge(p.edadAnos, p.edadMeses)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Link
                        to={`/patients/${p.id ?? p.legacyId}`}
                        className="text-[#1a73e8] hover:underline font-medium"
                      >
                        Abrir
                      </Link>
                    </td>
                  </tr>
                ))}
                {!loading && recentPatients.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#5f6368]">
                      No hay pacientes registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#dadce0] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#dadce0] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-[#202124]">Últimos Exámenes de Laboratorio</h3>
              <p className="text-xs text-[#5f6368]">Resultados clínicos procesados recientemente</p>
            </div>
            <Link
              to="/results"
              className="text-xs font-medium text-[#1a73e8] hover:underline inline-flex items-center gap-1"
            >
              Ver todos <ArrowRight size={13} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8f9fa] text-[#5f6368] border-b border-[#dadce0]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Área</th>
                  <th className="py-2.5 px-4 font-medium">Paciente</th>
                  <th className="py-2.5 px-4 font-medium">Resumen Clínico</th>
                  <th className="py-2.5 px-4 font-medium">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dadce0]/60">
                {recentResults.map((r) => (
                  <tr key={`${r.tipo}-${r.id}`} className="hover:bg-[#f8f9fa]">
                    <td className="py-2.5 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#e8f0fe] text-[#1a73e8]">
                        {r.tipo}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#202124]">
                      {r.pacienteNombre}
                    </td>
                    <td className="py-2.5 px-4 text-[#5f6368] max-w-xs truncate" title={r.resumen}>
                      {r.resumen}
                    </td>
                    <td className="py-2.5 px-4 text-[#5f6368] whitespace-nowrap font-mono">
                      {r.fechaExamen.slice(0, 10)}
                    </td>
                  </tr>
                ))}
                {!loading && recentResults.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#5f6368]">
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
