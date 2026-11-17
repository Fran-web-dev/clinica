import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserPlus,
  Edit2,
  Trash2,
  Eye,
  X,
  Phone,
  MapPin,
  Calendar,
} from 'lucide-react';
import {
  fetchPatients,
  addPatient,
  editPatient,
  removePatient,
} from '../../infrastructure/tauri-commands';
import { Patient } from '../../shared/types';
import {
  calculateAgeFromBirthdate,
  formatDateDDMMYYYY,
  formatFullAge,
} from '../../shared/utils/formatters';
import { useDialog } from '../../app/providers/DialogProvider';
import { AlertBanner } from '../../shared/components/AlertBanner';
import { GoogleSearchBar } from '../../shared/components/GoogleSearchBar';
import { ModalPortal } from '../../shared/components/ModalPortal';

export const PatientsPage: React.FC = () => {
  const { confirm } = useDialog();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [birthInputText, setBirthInputText] = useState('01/01/1990');
  const hiddenDatePickerRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState<Patient>({
    nombres: '',
    apellidos: '',
    sexo: 'MASCULINO',
    fechaNacimiento: '1990-01-01',
    edadAnos: 36,
    edadMeses: 10,
    direccion: '',
    telefono: '',
    observaciones: '',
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

  // Búsqueda en tiempo real conforme escribe el usuario
  useEffect(() => {
    const timer = setTimeout(() => {
      loadPatients(search);
    }, 120);
    return () => clearTimeout(timer);
  }, [search]);

  const openCreateModal = () => {
    setEditingPatient(null);
    const defaultIso = '1990-01-01';
    const { anos, meses } = calculateAgeFromBirthdate(defaultIso);
    setBirthInputText('01/01/1990');
    setForm({
      nombres: '',
      apellidos: '',
      sexo: 'MASCULINO',
      fechaNacimiento: defaultIso,
      edadAnos: anos,
      edadMeses: meses,
      direccion: 'SAN SALVADOR',
      telefono: '',
      observaciones: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (patient: Patient) => {
    setEditingPatient(patient);
    const iso = patient.fechaNacimiento || '1990-01-01';
    const calc = calculateAgeFromBirthdate(iso);
    setBirthInputText(formatDateDDMMYYYY(iso));
    setForm({
      id: patient.id,
      legacyId: patient.legacyId,
      nombres: patient.nombres,
      apellidos: patient.apellidos,
      sexo: patient.sexo || 'MASCULINO',
      fechaNacimiento: iso,
      edadAnos: patient.edadAnos ?? calc.anos,
      edadMeses: patient.edadMeses && patient.edadMeses > 0 ? patient.edadMeses : calc.meses,
      direccion: patient.direccion || '',
      telefono: patient.telefono || '',
      observaciones: patient.observaciones || '',
    });
    setModalOpen(true);
  };

  const handleBirthdateChange = (isoValue: string) => {
    if (!isoValue) return;
    const { anos, meses } = calculateAgeFromBirthdate(isoValue);
    setBirthInputText(formatDateDDMMYYYY(isoValue));
    setForm((prev) => ({
      ...prev,
      fechaNacimiento: isoValue,
      edadAnos: anos,
      edadMeses: meses,
    }));
  };

  const handleBirthInputTextChange = (rawText: string) => {
    // Permitir dígitos y barras '/' y auto-formatear DD/MM/AAAA
    const digitsOnly = rawText.replace(/\D/g, '').slice(0, 8);
    let formatted = rawText;
    if (/^\d+$/.test(rawText.replace(/\//g, ''))) {
      if (digitsOnly.length <= 2) {
        formatted = digitsOnly;
      } else if (digitsOnly.length <= 4) {
        formatted = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}`;
      } else {
        formatted = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}/${digitsOnly.slice(4, 8)}`;
      }
    }
    setBirthInputText(formatted);

    const match = formatted.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (match) {
      const [, dd, mm, yyyy] = match;
      const dayNum = parseInt(dd, 10);
      const monthNum = parseInt(mm, 10);
      const yearNum = parseInt(yyyy, 10);
      if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31 && yearNum >= 1900) {
        const iso = `${yyyy}-${mm}-${dd}`;
        const { anos, meses } = calculateAgeFromBirthdate(iso);
        setForm((prev) => ({
          ...prev,
          fechaNacimiento: iso,
          edadAnos: anos,
          edadMeses: meses,
        }));
      }
    }
  };

  const handleAgeYearsChange = (anosVal: number) => {
    const safeAnos = Math.max(0, Math.min(130, anosVal));
    const now = new Date();
    const currentYear = now.getFullYear();
    const existingMmDd =
      form.fechaNacimiento && /^\d{4}-\d{2}-\d{2}/.test(form.fechaNacimiento)
        ? form.fechaNacimiento.slice(5, 10)
        : now.toISOString().slice(5, 10);
    const bMonth = parseInt(existingMmDd.slice(0, 2), 10) || 1;
    const bDay = parseInt(existingMmDd.slice(3, 5), 10) || 1;
    const curMonth = now.getMonth() + 1;
    const curDay = now.getDate();

    const hasHadBirthdayThisYear =
      curMonth > bMonth || (curMonth === bMonth && curDay >= bDay);
    const birthYear = hasHadBirthdayThisYear
      ? currentYear - safeAnos
      : currentYear - safeAnos - 1;
    const nextIso = `${String(birthYear).padStart(4, '0')}-${existingMmDd}`;
    const { meses } = calculateAgeFromBirthdate(nextIso);

    setBirthInputText(formatDateDDMMYYYY(nextIso));
    setForm((prev) => ({
      ...prev,
      edadAnos: safeAnos,
      edadMeses: meses,
      fechaNacimiento: nextIso,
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
    const ok = await confirm({
      title: 'Eliminar expediente de paciente',
      message: `¿Está seguro de eliminar el expediente del paciente ${patient.nombres} ${patient.apellidos}?`,
      confirmLabel: 'Eliminar expediente',
      variant: 'danger',
    });
    if (!ok) {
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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-[#1a73e8]">
            Padrón Clínico (paciente.dbf)
          </span>
          <h1 className="text-xl font-normal text-[#202124]">Expedientes de Pacientes</h1>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0] transition"
        >
          <UserPlus className="h-4 w-4" />
          Nuevo Paciente
        </button>
      </div>

      {errorMsg && (
        <AlertBanner variant="error" title="Error:" onClose={() => setErrorMsg(null)}>
          {errorMsg}
        </AlertBanner>
      )}

      {/* Barra de búsqueda en tiempo real con historial estilo Google */}
      <GoogleSearchBar
        value={search}
        onChange={setSearch}
        placeholder="Buscar en tiempo real por código, nombres, apellidos, teléfono o dirección..."
        storageKey="patients"
        suggestions={patients.slice(0, 30).map((p) => `${p.nombres} ${p.apellidos}`)}
        className="max-w-2xl"
      />

      <div className="rounded-2xl border border-[#dadce0] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#dadce0] bg-[#f8f9fa] text-xs font-medium text-[#5f6368]">
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Paciente</th>
                <th className="py-3 px-4">Sexo / Edad</th>
                <th className="py-3 px-4">Teléfono</th>
                <th className="py-3 px-4">Dirección</th>
                <th className="py-3 px-4">Inscripción</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dadce0]/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#5f6368]">
                    Cargando expedientes de pacientes...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#5f6368]">
                    No se encontraron pacientes con ese criterio.
                  </td>
                </tr>
              ) : (
                patients.map((p) => {
                  const code = p.legacyId ?? p.id ?? 0;
                  const isFem = p.sexo?.toUpperCase().startsWith('F');
                  return (
                    <tr key={p.id ?? code} className="hover:bg-[#f8f9fa] transition">
                      <td className="py-3 px-4 font-mono font-medium text-[#1a73e8]">
                        #{code}
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          to={`/patients/${p.id}`}
                          className="font-medium text-[#202124] hover:text-[#1a73e8]"
                        >
                          {p.nombres} {p.apellidos}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-[#5f6368]">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium mr-1.5 ${
                            isFem
                              ? 'bg-[#fce8e6] text-[#c5221f]'
                              : 'bg-[#e8f0fe] text-[#1a73e8]'
                          }`}
                        >
                          {isFem ? 'F' : 'M'}
                        </span>
                        {formatFullAge(p.edadAnos, p.edadMeses)}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368]">
                        {p.telefono ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-[#5f6368]" />
                            {p.telefono}
                          </span>
                        ) : (
                          <span className="text-[#dadce0]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368] max-w-xs truncate">
                        {p.direccion ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-[#5f6368] shrink-0" />
                            {p.direccion}
                          </span>
                        ) : (
                          <span className="text-[#dadce0]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-[#5f6368]" />
                          {p.createdAt ? formatDateDDMMYYYY(p.createdAt) : '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/patients/${p.id}`}
                            title="Ver Expediente"
                            className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#e8f0fe] hover:text-[#1a73e8]"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            onClick={() => openEditModal(p)}
                            title="Editar Paciente"
                            className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#e8f0fe] hover:text-[#1a73e8]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p)}
                            title="Eliminar Paciente"
                            className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#d93025]"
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

      {/* Diálogo Material Design 3 */}
      {modalOpen && (
        <ModalPortal>
          <div className="w-full max-w-xl rounded-3xl bg-white shadow-2xl border border-[#dadce0] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-[#dadce0] px-6 py-4 shrink-0">
              <h3 className="text-base font-medium text-[#202124]">
                {editingPatient
                  ? `Editar Paciente #${editingPatient.legacyId ?? editingPatient.id}`
                  : 'Inscribir Nuevo Paciente'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Nombres *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nombres}
                    onChange={(e) => setForm({ ...form, nombres: e.target.value.toUpperCase() })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Apellidos *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.apellidos}
                    onChange={(e) => setForm({ ...form, apellidos: e.target.value.toUpperCase() })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Sexo
                  </label>
                  <select
                    value={form.sexo}
                    onChange={(e) => setForm({ ...form, sexo: e.target.value })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  >
                    <option value="MASCULINO">Masculino</option>
                    <option value="FEMENINO">Femenino</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Fecha Nac. (DD/MM/AAAA)
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={birthInputText}
                      onChange={(e) => handleBirthInputTextChange(e.target.value)}
                      placeholder="DD/MM/AAAA"
                      maxLength={10}
                      className="w-full rounded-lg border border-[#dadce0] pl-3 pr-8 py-2 text-sm font-mono focus:border-[#1a73e8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => hiddenDatePickerRef.current?.showPicker?.()}
                      title="Seleccionar en calendario"
                      className="absolute right-2 text-[#5f6368] hover:text-[#1a73e8] cursor-pointer"
                    >
                      <Calendar className="h-4 w-4" />
                    </button>
                    <input
                      ref={hiddenDatePickerRef}
                      type="date"
                      value={form.fechaNacimiento || ''}
                      onChange={(e) => handleBirthdateChange(e.target.value)}
                      className="sr-only"
                      tabIndex={-1}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Edad (Años)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={form.edadAnos ?? 0}
                    onChange={(e) => handleAgeYearsChange(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Edad (Meses)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={form.edadMeses ?? 0}
                    onChange={(e) => setForm({ ...form, edadMeses: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={form.telefono || ''}
                    onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                    placeholder="2222-0000 / 7777-0000"
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Observaciones Clínicas
                  </label>
                  <input
                    type="text"
                    value={form.observaciones || ''}
                    onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
                    placeholder="Diagnóstico o referencia"
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Dirección Completa
                </label>
                <input
                  type="text"
                  value={form.direccion || ''}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value.toUpperCase() })}
                  placeholder="Colonia, Calle y Número de Casa"
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-[#dadce0]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white hover:bg-[#1557b0] disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : editingPatient ? 'Guardar Cambios' : 'Inscribir Paciente'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default PatientsPage;
