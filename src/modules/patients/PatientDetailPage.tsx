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
  PlusCircle,
} from 'lucide-react';
import { fetchPatients, fetchResults } from '../../infrastructure/tauri-commands';
import { Patient, ExamResult } from '../../shared/types';
import {
  formatClinicalLabel,
  formatClinicalValue,
  formatDateDDMMYYYY,
  formatFullAge,
} from '../../shared/utils/formatters';

export const PatientDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const matchingPatients = await fetchPatients(String(id), 50, 0);
        const found =
          matchingPatients.find(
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
        <p className="text-sm text-[#5f6368]">Cargando expediente clínico...</p>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="rounded-2xl border border-[#dadce0] bg-white p-8 text-center">
        <p className="text-base font-medium text-[#202124]">Paciente no encontrado</p>
        <Link
          to="/patients"
          className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#1a73e8] hover:underline"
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
          className="inline-flex items-center gap-2 text-xs font-medium text-[#5f6368] hover:text-[#1a73e8]"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a Pacientes
        </Link>
        <div className="flex gap-2">
          <Link
            to="/results"
            className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1557b0]"
          >
            <PlusCircle className="h-4 w-4" /> Registrar Resultado
          </Link>
          <Link
            to={`/reports?patientId=${code}`}
            className="inline-flex items-center gap-2 rounded-full border border-[#dadce0] bg-white px-4 py-2 text-xs font-medium text-[#1a73e8] hover:bg-[#f8faff]"
          >
            <Printer className="h-4 w-4" /> Imprimir Boleta
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-[#dadce0] bg-white p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#dadce0] pb-5">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e8f0fe] text-[#1a73e8]">
              <User className="h-6 w-6" />
            </div>
            <div>
              <span className="rounded-full bg-[#e8f0fe] px-2.5 py-0.5 font-mono text-xs font-medium text-[#1a73e8]">
                EXPEDIENTE #{code}
              </span>
              <h1 className="mt-1 text-xl font-normal text-[#202124]">
                {patient.nombres} {patient.apellidos}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-[#5f6368]">
            <div className="rounded-xl bg-[#f8f9fa] border border-[#dadce0] px-3.5 py-2">
              <span className="block text-[10px] font-medium text-[#5f6368]">Sexo</span>
              <span className="font-medium text-[#202124]">{patient.sexo}</span>
            </div>
            <div className="rounded-xl bg-[#f8f9fa] border border-[#dadce0] px-3.5 py-2">
              <span className="block text-[10px] font-medium text-[#5f6368]">Edad</span>
              <span className="font-medium text-[#202124]">
                {formatFullAge(patient.edadAnos, patient.edadMeses)}
              </span>
            </div>
            <div className="rounded-xl bg-[#f8f9fa] border border-[#dadce0] px-3.5 py-2">
              <span className="block text-[10px] font-medium text-[#5f6368]">
                Fecha Nacimiento
              </span>
              <span className="font-medium text-[#202124]">
                {patient.fechaNacimiento ? formatDateDDMMYYYY(patient.fechaNacimiento) : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="flex items-center gap-2.5 text-[#5f6368]">
            <Phone className="h-4 w-4 text-[#1a73e8]" />
            <span>
              <strong className="text-[#202124] font-medium">Teléfono:</strong>{' '}
              {patient.telefono || 'No registrado'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-[#5f6368]">
            <MapPin className="h-4 w-4 text-[#1a73e8]" />
            <span>
              <strong className="text-[#202124] font-medium">Dirección:</strong>{' '}
              {patient.direccion || 'No registrada'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-[#5f6368]">
            <Calendar className="h-4 w-4 text-[#1a73e8]" />
            <span>
              <strong className="text-[#202124] font-medium">Inscripción:</strong>{' '}
              {patient.createdAt ? formatDateDDMMYYYY(patient.createdAt, true) : 'Histórico'}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#dadce0] bg-white p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#1a73e8]" />
            <h2 className="text-sm font-medium text-[#202124]">
              Historial de Exámenes de Laboratorio ({results.length})
            </h2>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dadce0] p-8 text-center text-xs text-[#5f6368]">
            Este paciente aún no tiene resultados registrados en la muestra actual.
          </div>
        ) : (
          <div className="space-y-4">
            {results.map((r) => (
              <div
                key={`${r.tipo}-${r.id}`}
                className="rounded-xl border border-[#dadce0] p-4 hover:border-[#1a73e8] transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dadce0] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#e8f0fe] px-2.5 py-0.5 text-xs font-medium text-[#1a73e8]">
                      {r.tipo}
                    </span>
                    <span className="text-xs font-medium text-[#202124]">{r.resumen}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#5f6368]">
                      Fecha: {formatDateDDMMYYYY(r.fechaExamen, true)}
                    </span>
                    <Link
                      to={`/reports?patientId=${code}&resultId=${r.id}&tipo=${encodeURIComponent(r.tipo)}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1a73e8] hover:bg-[#f8faff]"
                      title="Imprimir esta boleta"
                    >
                      <Printer className="h-3.5 w-3.5" /> Imprimir
                    </Link>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(r.detalles || {}).map(([k, v]) => {
                    const formattedVal = formatClinicalValue(k, v);
                    if (!formattedVal) return null;
                    return (
                      <div
                        key={k}
                        className="rounded-lg bg-[#f8f9fa] border border-[#dadce0]/60 px-3 py-1.5 text-xs"
                      >
                        <span className="block text-[10px] font-medium uppercase text-[#5f6368]">
                          {formatClinicalLabel(k)}
                        </span>
                        <span className="font-medium text-[#202124] whitespace-pre-wrap">
                          {formattedVal}
                        </span>
                      </div>
                    );
                  })}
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
