import React, { useEffect, useState } from 'react';
import {
  Stethoscope,
  ClipboardList,
  Plus,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  X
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
  fetchPatients
} from '../../infrastructure/tauri-commands';
import { LabOrder, Doctor, Patient, NewDoctor } from '../../shared/types';

export const LaboratoryPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'orders' | 'doctors'>('orders');
  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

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
    estado: 'A'
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [ord, doc, pat] = await Promise.all([
        fetchOrders(),
        fetchDoctors(),
        fetchPatients()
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

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await addOrder({
      pacienteId: Number(selectedPatientId),
      medicoId: selectedDoctorId ? Number(selectedDoctorId) : undefined,
      observaciones: orderNotes || 'Perfil de laboratorio clínico',
      validada: false
    });
    setOrderModalOpen(false);
    setOrderNotes('');
    await loadData();
  };

  const handleToggleValidate = async (order: LabOrder) => {
    await setOrderValidation(order.id, !order.validada);
    await loadData();
  };

  const handleDeleteOrder = async (id: number) => {
    if (!window.confirm('¿Eliminar esta orden de trabajo?')) return;
    await removeOrder(id);
    await loadData();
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
      estado: 'A'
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
      estado: doc.estado || 'A'
    });
    setDoctorModalOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingDoctor) {
      await editDoctor({
        ...editingDoctor,
        ...doctorForm
      });
    } else {
      await addDoctor(doctorForm);
    }
    setDoctorModalOpen(false);
    await loadData();
  };

  const handleDeleteDoctor = async (doc: Doctor) => {
    if (!window.confirm(`¿Eliminar al médico ${doc.nombres} ${doc.apellidos}?`)) return;
    await removeDoctor(doc.id);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-teal-600">
            Gestión de Laboratorio Clínico
          </span>
          <h1 className="text-2xl font-black text-slate-900">
            Órdenes de Trabajo y Médicos Referentes
          </h1>
        </div>
        <div className="flex gap-2">
          {activeTab === 'orders' ? (
            <button
              onClick={() => setOrderModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> Nueva Orden de Laboratorio
            </button>
          ) : (
            <button
              onClick={openNewDoctor}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> Registrar Médico
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('orders')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition ${
            activeTab === 'orders'
              ? 'border-teal-600 text-teal-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          Órdenes de Laboratorio ({orders.length})
        </button>
        <button
          onClick={() => setActiveTab('doctors')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition ${
            activeTab === 'doctors'
              ? 'border-teal-600 text-teal-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Stethoscope className="h-4 w-4" />
          Médicos Referentes (medico.dbf) ({doctors.length})
        </button>
      </div>

      {activeTab === 'orders' ? (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-4">Orden</th>
                  <th className="py-3.5 px-4">Paciente</th>
                  <th className="py-3.5 px-4">Médico Referente</th>
                  <th className="py-3.5 px-4">Observaciones</th>
                  <th className="py-3.5 px-4">Fecha</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Cargando órdenes...
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-teal-700">
                        #{o.legacyId ?? o.id}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {o.pacienteNombre}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {o.medicoNombre || 'Referencia Directa'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {o.observaciones || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">{o.fechaOrden}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            o.validada
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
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
                          className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-700"
                        >
                          {o.validada ? 'Reabrir' : 'Validar'}
                        </button>
                        <button
                          onClick={() => handleDeleteOrder(o.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-4">Cód. Médico</th>
                  <th className="py-3.5 px-4">Nombre del Médico</th>
                  <th className="py-3.5 px-4">Consultorio / Especialidad</th>
                  <th className="py-3.5 px-4">Teléfono</th>
                  <th className="py-3.5 px-4">Dirección</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {doctors.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-teal-700">
                      #{d.legacyId ?? d.id}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800">
                      {d.nombres} {d.apellidos}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {d.consultorio || 'Medicina General'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {d.telefonoConsultorio || d.telefonoMovil || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{d.direccion || '—'}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => openEditDoctor(d)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteDoctor(d)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {orderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-800">Nueva Orden de Laboratorio</h3>
              <button onClick={() => setOrderModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Paciente
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.legacyId ?? p.id} - {p.nombres} {p.apellidos}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Médico Referente
                </label>
                <select
                  value={selectedDoctorId || ''}
                  onChange={(e) =>
                    setSelectedDoctorId(e.target.value ? Number(e.target.value) : undefined)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Exámenes Solicitados / Observaciones
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Ej. Hemograma completo + Química sanguínea"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setOrderModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white hover:bg-teal-700"
                >
                  Crear Orden
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {doctorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-800">
                {editingDoctor ? 'Editar Médico' : 'Registrar Médico Referente'}
              </h3>
              <button onClick={() => setDoctorModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveDoctor} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Nombres *
                  </label>
                  <input
                    type="text"
                    required
                    value={doctorForm.nombres}
                    onChange={(e) =>
                      setDoctorForm({ ...doctorForm, nombres: e.target.value.toUpperCase() })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Apellidos *
                  </label>
                  <input
                    type="text"
                    required
                    value={doctorForm.apellidos}
                    onChange={(e) =>
                      setDoctorForm({ ...doctorForm, apellidos: e.target.value.toUpperCase() })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Sexo
                  </label>
                  <select
                    value={doctorForm.sexo || 'MASCULINO'}
                    onChange={(e) => setDoctorForm({ ...doctorForm, sexo: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="MASCULINO">MASCULINO</option>
                    <option value="FEMENINO">FEMENINO</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Consultorio / Especialidad
                  </label>
                  <input
                    type="text"
                    value={doctorForm.consultorio || ''}
                    onChange={(e) => setDoctorForm({ ...doctorForm, consultorio: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Teléfono
                </label>
                <input
                  type="text"
                  value={doctorForm.telefonoConsultorio || ''}
                  onChange={(e) =>
                    setDoctorForm({ ...doctorForm, telefonoConsultorio: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={doctorForm.direccion || ''}
                  onChange={(e) => setDoctorForm({ ...doctorForm, direccion: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setDoctorModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white hover:bg-teal-700"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LaboratoryPage;
