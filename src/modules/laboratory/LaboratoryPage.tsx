import React, { useEffect, useState } from 'react';
import {
  Stethoscope,
  ClipboardList,
  Plus,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  X,
} from 'lucide-react';
import {
  fetchOrders,
  addOrder,
  setOrderValidation,
  removeOrder,
  fetchDoctors,
  addDoctor,
  editDoctor,
  removeDoctor,
  fetchPatients,
} from '../../infrastructure/tauri-commands';
import { LabOrder, Doctor, Patient, NewDoctor } from '../../shared/types';
import { formatDateDDMMYYYY, matchesSearchWithCode } from '../../shared/utils/formatters';
import { useDialog } from '../../app/providers/DialogProvider';
import { GoogleSearchBar } from '../../shared/components/GoogleSearchBar';
import { ModalPortal } from '../../shared/components/ModalPortal';

export const LaboratoryPage: React.FC = () => {
  const { confirm, showAlert } = useDialog();
  const [activeTab, setActiveTab] = useState<'orders' | 'doctors'>('orders');
  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<number>(1);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | undefined>(undefined);
  const [orderNotes, setOrderNotes] = useState('');

  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [doctorForm, setDoctorForm] = useState<NewDoctor>({
    nombres: '',
    apellidos: '',
    sexo: 'MASCULINO',
    consultorio: 'Medicina General',
    direccion: '',
    telefonoConsultorio: '',
    telefonoMovil: '',
    estado: 'A',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [ord, doc, pat] = await Promise.all([
        fetchOrders(),
        fetchDoctors(),
        fetchPatients(),
      ]);
      setOrders(ord);
      setDoctors(doc);
      setPatients(pat);
      if (pat.length > 0 && pat[0].id) setSelectedPatientId(pat[0].id);
      if (doc.length > 0) setSelectedDoctorId(doc[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredOrders = orders.filter((o) =>
    matchesSearchWithCode(searchTerm, o.legacyId ?? o.id, [
      o.pacienteNombre,
      o.medicoNombre,
      o.observaciones,
      o.fechaOrden,
      o.pacienteId,
    ])
  );

  const filteredDoctors = doctors.filter((d) =>
    matchesSearchWithCode(searchTerm, d.legacyId ?? d.id, [
      `${d.nombres} ${d.apellidos}`,
      d.consultorio,
      d.telefonoConsultorio,
      d.direccion,
    ])
  );

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addOrder({
        pacienteId: Number(selectedPatientId),
        medicoId: selectedDoctorId ? Number(selectedDoctorId) : undefined,
        observaciones: orderNotes || 'Perfil de laboratorio clínico',
        validada: false,
      });
      setOrderModalOpen(false);
      setOrderNotes('');
      await loadData();
    } catch (err) {
      await showAlert({ title: 'Error al crear orden', message: String(err), variant: 'warning' });
    }
  };

  const handleToggleValidate = async (order: LabOrder) => {
    try {
      await setOrderValidation(order.id, !order.validada);
      await loadData();
    } catch (err) {
      await showAlert({ title: 'Acceso restringido', message: String(err), variant: 'warning' });
    }
  };

  const handleDeleteOrder = async (id: number) => {
    const ok = await confirm({
      title: 'Eliminar orden de laboratorio',
      message: `¿Está seguro de que desea eliminar la orden de trabajo #${id}?`,
      confirmLabel: 'Eliminar orden',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await removeOrder(id);
      await loadData();
    } catch (err) {
      await showAlert({ title: 'Acceso restringido', message: String(err), variant: 'warning' });
    }
  };

  const openNewDoctor = () => {
    setEditingDoctor(null);
    setDoctorForm({
      nombres: '',
      apellidos: '',
      sexo: 'MASCULINO',
      consultorio: 'Medicina General',
      direccion: '',
      telefonoConsultorio: '',
      telefonoMovil: '',
      estado: 'A',
    });
    setDoctorModalOpen(true);
  };

  const openEditDoctor = (doc: Doctor) => {
    setEditingDoctor(doc);
    setDoctorForm({
      nombres: doc.nombres,
      apellidos: doc.apellidos,
      sexo: doc.sexo || 'MASCULINO',
      consultorio: doc.consultorio || 'Medicina General',
      direccion: doc.direccion || '',
      telefonoConsultorio: doc.telefonoConsultorio || '',
      telefonoMovil: doc.telefonoMovil || '',
      estado: doc.estado || 'A',
    });
    setDoctorModalOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingDoctor) {
        await editDoctor({
          ...editingDoctor,
          ...doctorForm,
        });
      } else {
        await addDoctor(doctorForm);
      }
      setDoctorModalOpen(false);
      await loadData();
    } catch (err) {
      await showAlert({ title: 'Acceso restringido', message: String(err), variant: 'warning' });
    }
  };

  const handleDeleteDoctor = async (doc: Doctor) => {
    const ok = await confirm({
      title: 'Eliminar médico referente',
      message: `¿Está seguro de eliminar al Dr(a). ${doc.nombres} ${doc.apellidos} del directorio médico?`,
      confirmLabel: 'Eliminar médico',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await removeDoctor(doc.id);
      await loadData();
    } catch (err) {
      await showAlert({ title: 'Acceso restringido', message: String(err), variant: 'warning' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-[#1a73e8]">
            Gestión de Laboratorio Clínico
          </span>
          <h1 className="text-xl font-normal text-[#202124]">
            Órdenes de Trabajo y Médicos Referentes
          </h1>
        </div>
        <div className="flex gap-2">
          {activeTab === 'orders' ? (
            <button
              onClick={() => setOrderModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0]"
            >
              <Plus className="h-4 w-4" /> Nueva Orden de Laboratorio
            </button>
          ) : (
            <button
              onClick={openNewDoctor}
              className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0]"
            >
              <Plus className="h-4 w-4" /> Registrar Médico
            </button>
          )}
        </div>
      </div>

      {/* Pestañas y búsqueda en tiempo real estilo Google */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#dadce0] pb-3">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition ${
              activeTab === 'orders'
                ? 'bg-[#e8f0fe] text-[#1a73e8]'
                : 'text-[#5f6368] hover:bg-[#f1f3f4]'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Órdenes de Laboratorio ({filteredOrders.length})
          </button>
          <button
            onClick={() => setActiveTab('doctors')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition ${
              activeTab === 'doctors'
                ? 'bg-[#e8f0fe] text-[#1a73e8]'
                : 'text-[#5f6368] hover:bg-[#f1f3f4]'
            }`}
          >
            <Stethoscope className="h-4 w-4" />
            Médicos Referentes (medico.dbf) ({filteredDoctors.length})
          </button>
        </div>

        <GoogleSearchBar
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={
            activeTab === 'orders'
              ? 'Buscar orden en tiempo real...'
              : 'Buscar médico en tiempo real...'
          }
          storageKey="laboratory"
          suggestions={
            activeTab === 'orders'
              ? orders.map((o) => o.pacienteNombre)
              : doctors.map((d) => `${d.nombres} ${d.apellidos}`)
          }
          className="w-full md:w-80"
        />
      </div>

      {activeTab === 'orders' ? (
        <div className="rounded-2xl border border-[#dadce0] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#dadce0] bg-[#f8f9fa] text-xs font-medium text-[#5f6368]">
                  <th className="py-3 px-4">Orden</th>
                  <th className="py-3 px-4">Paciente</th>
                  <th className="py-3 px-4">Médico Referente</th>
                  <th className="py-3 px-4">Observaciones</th>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dadce0]/60 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#5f6368]">
                      Cargando órdenes...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#5f6368]">
                      No se encontraron órdenes con ese criterio.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#f8f9fa]">
                      <td className="py-3 px-4 font-mono font-medium text-[#1a73e8]">
                        #{o.legacyId ?? o.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#202124]">
                        {o.pacienteNombre}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368]">
                        {o.medicoNombre || 'Referencia Directa'}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368]">
                        {o.observaciones || '—'}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368] font-mono">
                        {formatDateDDMMYYYY(o.fechaOrden, true)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            o.validada
                              ? 'bg-[#e6f4ea] text-[#1e8e3e]'
                              : 'bg-[#fef7e0] text-[#b06000]'
                          }`}
                        >
                          {o.validada ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                          {o.validada ? 'VALIDADA' : 'PENDIENTE'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => handleToggleValidate(o)}
                          className="rounded-full border border-[#dadce0] bg-white px-3 py-1 text-xs font-medium text-[#1a73e8] hover:bg-[#f8faff]"
                        >
                          {o.validada ? 'Reabrir' : 'Validar'}
                        </button>
                        <button
                          onClick={() => handleDeleteOrder(o.id)}
                          className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#d93025]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#dadce0] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#dadce0] bg-[#f8f9fa] text-xs font-medium text-[#5f6368]">
                  <th className="py-3 px-4">Cód. Médico</th>
                  <th className="py-3 px-4">Nombre del Médico</th>
                  <th className="py-3 px-4">Consultorio / Especialidad</th>
                  <th className="py-3 px-4">Teléfono</th>
                  <th className="py-3 px-4">Dirección</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dadce0]/60 text-xs">
                {filteredDoctors.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#5f6368]">
                      No se encontraron médicos con ese criterio.
                    </td>
                  </tr>
                ) : (
                  filteredDoctors.map((d) => (
                    <tr key={d.id} className="hover:bg-[#f8f9fa]">
                      <td className="py-3 px-4 font-mono font-medium text-[#1a73e8]">
                        #{d.legacyId ?? d.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#202124]">
                        {d.nombres} {d.apellidos}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368]">
                        {d.consultorio || 'Medicina General'}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368]">
                        {d.telefonoConsultorio || d.telefonoMovil || '—'}
                      </td>
                      <td className="py-3 px-4 text-[#5f6368]">{d.direccion || '—'}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => openEditDoctor(d)}
                            className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#e8f0fe] hover:text-[#1a73e8]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteDoctor(d)}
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
      )}

      {orderModalOpen && (
        <ModalPortal>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-[#dadce0]">
            <div className="flex items-center justify-between border-b border-[#dadce0] pb-3 mb-4">
              <h3 className="text-base font-medium text-[#202124]">Nueva Orden de Laboratorio</h3>
              <button
                onClick={() => setOrderModalOpen(false)}
                className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#f1f3f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Paciente
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.legacyId ?? p.id} - {p.nombres} {p.apellidos}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Médico Referente
                </label>
                <select
                  value={selectedDoctorId || ''}
                  onChange={(e) =>
                    setSelectedDoctorId(e.target.value ? Number(e.target.value) : undefined)
                  }
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                >
                  <option value="">-- Referencia Directa --</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      #{d.legacyId ?? d.id} - {d.nombres} {d.apellidos}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Exámenes Solicitados / Observaciones
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Ej. Hemograma completo + Química sanguínea"
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#dadce0]">
                <button
                  type="button"
                  onClick={() => setOrderModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white hover:bg-[#1557b0]"
                >
                  Crear Orden
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}

      {doctorModalOpen && (
        <ModalPortal>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-[#dadce0]">
            <div className="flex items-center justify-between border-b border-[#dadce0] pb-3 mb-4">
              <h3 className="text-base font-medium text-[#202124]">
                {editingDoctor ? 'Editar Médico' : 'Registrar Médico Referente'}
              </h3>
              <button
                onClick={() => setDoctorModalOpen(false)}
                className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#f1f3f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDoctor} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Nombres *
                  </label>
                  <input
                    type="text"
                    required
                    value={doctorForm.nombres}
                    onChange={(e) =>
                      setDoctorForm({ ...doctorForm, nombres: e.target.value.toUpperCase() })
                    }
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
                    value={doctorForm.apellidos}
                    onChange={(e) =>
                      setDoctorForm({ ...doctorForm, apellidos: e.target.value.toUpperCase() })
                    }
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Sexo
                  </label>
                  <select
                    value={doctorForm.sexo || 'MASCULINO'}
                    onChange={(e) => setDoctorForm({ ...doctorForm, sexo: e.target.value })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  >
                    <option value="MASCULINO">MASCULINO</option>
                    <option value="FEMENINO">FEMENINO</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Consultorio / Especialidad
                  </label>
                  <input
                    type="text"
                    value={doctorForm.consultorio || ''}
                    onChange={(e) => setDoctorForm({ ...doctorForm, consultorio: e.target.value })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Teléfono
                </label>
                <input
                  type="text"
                  value={doctorForm.telefonoConsultorio || ''}
                  onChange={(e) =>
                    setDoctorForm({ ...doctorForm, telefonoConsultorio: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={doctorForm.direccion || ''}
                  onChange={(e) => setDoctorForm({ ...doctorForm, direccion: e.target.value })}
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#dadce0]">
                <button
                  type="button"
                  onClick={() => setDoctorModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white hover:bg-[#1557b0]"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default LaboratoryPage;
