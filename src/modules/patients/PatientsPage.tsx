import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  UserPlus,
  Edit2,
  Trash2,
  Eye,
  X,
  Phone,
  MapPin,
  Calendar
} from 'lucide-react';
import {
  fetchPatients,
  addPatient,
  editPatient,
  removePatient
} from '../../infrastructure/tauri-commands';
import { Patient } from '../../shared/types';

function calculateAgeFromBirthdate(fechaNacimiento: string): { anos: number; meses: number } {
  if (!fechaNacimiento) return { anos: 0, meses: 0 };
  const birth = new Date(fechaNacimiento);
  if (isNaN(birth.getTime())) return { anos: 0, meses: 0 };
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) {
    months--;
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  return { anos: Math.max(0, years), meses: Math.max(0, months) };
}

export const PatientsPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState<Patient>({
    nombres: '',
    apellidos: '',
    sexo: 'MASCULINO',
    fechaNacimiento: '1990-01-01',
    edadAnos: 35,
    edadMeses: 0,
    direccion: '',
    telefono: '',
    observaciones: ''
  });

  const loadPatients = async (term = '') => {
    setLoading(true);
    try {
      const data = await fetchPatients(term);
      setPatients(data);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadPatients(search);
  };

  const openCreateModal = () => {
    setEditingPatient(null);
    setForm({
      nombres: '',
      apellidos: '',
      sexo: 'MASCULINO',
      fechaNacimiento: '1990-01-01',
      edadAnos: 35,
      edadMeses: 0,
      direccion: 'San Salvador',
      telefono: '',
      observaciones: ''
    });
    setModalOpen(true);
  };

  const openEditModal = (patient: Patient) => {
    setEditingPatient(patient);
    setForm({
      id: patient.id,
      legacyId: patient.legacyId,
      nombres: patient.nombres,
      apellidos: patient.apellidos,
      sexo: patient.sexo || 'MASCULINO',
      fechaNacimiento: patient.fechaNacimiento || '1990-01-01',
      edadAnos: patient.edadAnos || 0,
      edadMeses: patient.edadMeses || 0,
      direccion: patient.direccion || '',
      telefono: patient.telefono || '',
      observaciones: patient.observaciones || ''
    });
    setModalOpen(true);
  };

  const handleBirthdateChange = (value: string) => {
    const { anos, meses } = calculateAgeFromBirthdate(value);
    setForm((prev) => ({
      ...prev,
      fechaNacimiento: value,
      edadAnos: anos,
      edadMeses: meses
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombres.trim() || !form.apellidos.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingPatient && editingPatient.id) {
        await editPatient({ ...form, id: editingPatient.id });
      } else {
        await addPatient(form);
      }
      setModalOpen(false);
      await loadPatients(search);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (patient: Patient) => {
    if (!patient.id) return;
    if (!window.confirm(`¿Eliminar expediente del paciente ${patient.nombres} ${patient.apellidos}?`)) {
      return;
    }
    try {
      await removePatient(patient.id);
      await loadPatients(search);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-teal-600">
            Padrón Clínico (paciente.dbf)
          </span>
          <h1 className="text-2xl font-black text-slate-900">Expedientes de Pacientes</h1>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 transition"
        >
          <UserPlus className="h-4 w-4" />
          Nuevo Paciente
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (e.target.value === '') loadPatients('');
            }}
            placeholder="Buscar por código de paciente, nombres, apellidos o teléfono..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-800 shadow-sm focus:border-teal-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition"
        >
          Buscar
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Código</th>
                <th className="py-3.5 px-4">Paciente</th>
                <th className="py-3.5 px-4">Sexo / Edad</th>
                <th className="py-3.5 px-4">Teléfono</th>
                <th className="py-3.5 px-4">Dirección</th>
                <th className="py-3.5 px-4">Inscripción</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Cargando expedientes de pacientes...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No se encontraron pacientes con ese criterio.
                  </td>
                </tr>
              ) : (
                patients.map((p) => {
                  const code = p.legacyId ?? p.id ?? 0;
                  const isFem = p.sexo?.toUpperCase().startsWith('F');
                  return (
                    <tr key={p.id ?? code} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-teal-700">
                        #{code}
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          to={`/patients/${p.id}`}
                          className="font-bold text-slate-800 hover:text-teal-600"
                        >
                          {p.nombres} {p.apellidos}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold mr-1.5 ${
                            isFem
                              ? 'bg-pink-50 text-pink-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {isFem ? 'F' : 'M'}
                        </span>
                        {p.edadAnos ?? 0}a {p.edadMeses ? `${p.edadMeses}m` : ''}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {p.telefono ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {p.telefono}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                        {p.direccion ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                            {p.direccion}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          {p.createdAt ? p.createdAt.slice(0, 10) : '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/patients/${p.id}`}
                            title="Ver Expediente"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-teal-50 hover:text-teal-600"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            onClick={() => openEditModal(p)}
                            title="Editar Paciente"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p)}
                            title="Eliminar Paciente"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50">
              <h3 className="text-base font-bold text-slate-800">
                {editingPatient
                  ? `Editar Paciente #${editingPatient.legacyId ?? editingPatient.id}`
                  : 'Inscribir Nuevo Paciente'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Nombres *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nombres}
                    onChange={(e) => setForm({ ...form, nombres: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Apellidos *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.apellidos}
                    onChange={(e) => setForm({ ...form, apellidos: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Sexo
                  </label>
                  <select
                    value={form.sexo}
                    onChange={(e) => setForm({ ...form, sexo: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  >
                    <option value="MASCULINO">Masculino</option>
                    <option value="FEMENINO">Femenino</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Fecha Nac.
                  </label>
                  <input
                    type="date"
                    value={form.fechaNacimiento || ''}
                    onChange={(e) => handleBirthdateChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Edad (Años)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={form.edadAnos ?? 0}
                    onChange={(e) => setForm({ ...form, edadAnos: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Edad (Meses)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={form.edadMeses ?? 0}
                    onChange={(e) => setForm({ ...form, edadMeses: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={form.telefono || ''}
                    onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                    placeholder="2222-0000 / 7777-0000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Observaciones Clínicas
                  </label>
                  <input
                    type="text"
                    value={form.observaciones || ''}
                    onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
                    placeholder="Diagnóstico o referencia"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Dirección Completa
                </label>
                <input
                  type="text"
                  value={form.direccion || ''}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value.toUpperCase() })}
                  placeholder="Colonia, Calle y Número de Casa"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : editingPatient ? 'Guardar Cambios' : 'Inscribir Paciente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientsPage;
