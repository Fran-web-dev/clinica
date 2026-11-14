import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  Phone,
  MapPin,
  Calendar,
  FileText,
  Printer,
  PlusCircle
} from 'lucide-react';
import { fetchPatients, fetchResults } from '../../infrastructure/tauri-commands';
import { Patient, ExamResult } from '../../shared/types';

export const PatientDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const allPatients = await fetchPatients();
        const found =
          allPatients.find(
            (p) => String(p.id) === String(id) || String(p.legacyId) === String(id)
          ) || null;
        setPatient(found);
        if (found && found.id) {
          const patientResults = await fetchResults('ALL', found.id);
          setResults(patientResults);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-sm text-slate-500">Cargando expediente clínico...</p>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-base font-bold text-slate-800">Paciente no encontrado</p>
        <Link
          to="/patients"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-teal-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Volver al padrón de pacientes
        </Link>
      </div>
    );
  }

  const code = patient.legacyId ?? patient.id ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/patients"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-600"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a Pacientes
        </Link>
        <div className="flex gap-2">
          <Link
            to="/results"
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700"
          >
            <PlusCircle className="h-4 w-4" /> Registrar Resultado
          </Link>
          <Link
            to="/reports"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Imprimir Boleta
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 font-black text-xl">
              <User className="h-7 w-7" />
            </div>
            <div>
              <span className="rounded-md bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-bold text-teal-700">
                EXPEDIENTE #{code}
              </span>
              <h1 className="mt-1 text-2xl font-black text-slate-900">
                {patient.nombres} {patient.apellidos}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-slate-600">
            <div className="rounded-xl bg-slate-50 px-3.5 py-2">
              <span className="block text-[10px] font-bold uppercase text-slate-400">Sexo</span>
              <span className="font-bold text-slate-800">{patient.sexo}</span>
            </div>
            <div className="rounded-xl bg-slate-50 px-3.5 py-2">
              <span className="block text-[10px] font-bold uppercase text-slate-400">Edad</span>
              <span className="font-bold text-slate-800">
                {patient.edadAnos ?? 0} años {patient.edadMeses ? `${patient.edadMeses} meses` : ''}
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 px-3.5 py-2">
              <span className="block text-[10px] font-bold uppercase text-slate-400">
                Fecha Nacimiento
              </span>
              <span className="font-bold text-slate-800">{patient.fechaNacimiento || '—'}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="flex items-center gap-2.5 text-slate-600">
            <Phone className="h-4 w-4 text-slate-400" />
            <span>
              <strong className="text-slate-700">Teléfono:</strong>{' '}
              {patient.telefono || 'No registrado'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span>
              <strong className="text-slate-700">Dirección:</strong>{' '}
              {patient.direccion || 'No registrada'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span>
              <strong className="text-slate-700">Inscripción:</strong>{' '}
              {patient.createdAt || 'Histórico'}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">
              Historial de Exámenes de Laboratorio ({results.length})
            </h2>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
            Este paciente aún no tiene resultados registrados en la muestra actual.
          </div>
        ) : (
          <div className="space-y-4">
            {results.map((r) => (
              <div
                key={`${r.tipo}-${r.id}`}
                className="rounded-xl border border-slate-200 p-4 hover:border-teal-300 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">
                      {r.tipo}
                    </span>
                    <span className="text-sm font-bold text-slate-800">{r.resumen}</span>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    Fecha: {r.fechaExamen}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(r.detalles || {}).map(([k, v]) =>
                    v !== null && v !== undefined && String(v) !== '' ? (
                      <div key={k} className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                        <span className="block text-[10px] font-bold uppercase text-slate-400">
                          {k}
                        </span>
                        <span className="font-semibold text-slate-800">{String(v)}</span>
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PatientDetailPage;
