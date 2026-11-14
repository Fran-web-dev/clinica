import React, { useEffect, useState } from 'react';
import { FlaskConical, Plus, Edit2, Trash2, X, Search } from 'lucide-react';
import {
  fetchExams,
  addExam,
  editExam,
  removeExam
} from '../../infrastructure/tauri-commands';
import { Exam, NewExam } from '../../shared/types';

export const ExaminationsPage: React.FC = () => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [form, setForm] = useState<NewExam>({
    nombre: '',
    categoria: 'Hematología',
    activo: true
  });

  const loadExams = async () => {
    const data = await fetchExams();
    setExams(data);
  };

  useEffect(() => {
    loadExams();
  }, []);

  const categories = [
    'ALL',
    'Coprología',
    'Urianálisis',
    'Hematología',
    'Bioquímica',
    'Microbiología',
    'Coagulación',
    'Especiales'
  ];

  const filteredExams = exams.filter((e) => {
    const matchesCat =
      filterCategory === 'ALL' ||
      (e.categoria || '').toLowerCase() === filterCategory.toLowerCase();
    const matchesSearch =
      !search ||
      e.nombre.toLowerCase().includes(search.toLowerCase()) ||
      String(e.legacyId ?? e.id).includes(search);
    return matchesCat && matchesSearch;
  });

  const openNew = () => {
    setEditingExam(null);
    setForm({
      nombre: '',
      categoria: 'Hematología',
      activo: true
    });
    setModalOpen(true);
  };

  const openEdit = (exam: Exam) => {
    setEditingExam(exam);
    setForm({
      nombre: exam.nombre,
      categoria: exam.categoria || 'General',
      activo: exam.activo
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingExam) {
      await editExam({
        ...editingExam,
        nombre: form.nombre,
        categoria: form.categoria,
        activo: form.activo ?? true
      });
    } else {
      await addExam(form);
    }
    setModalOpen(false);
    await loadExams();
  };

  const handleDelete = async (exam: Exam) => {
    if (!window.confirm(`¿Eliminar el examen "${exam.nombre}" del catálogo?`)) return;
    await removeExam(exam.id);
    await loadExams();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-teal-600">
            Catálogo Oficial (examenes.dbf)
          </span>
          <h1 className="text-2xl font-black text-slate-900">
            Catálogo de Exámenes Clínicos ({exams.length})
          </h1>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" /> Nuevo Examen
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                filterCategory === cat
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat === 'ALL' ? `TODOS (${exams.length})` : cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por código o nombre..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs focus:border-teal-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredExams.map((exam) => (
          <div
            key={exam.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-teal-300 transition flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1 font-mono text-xs font-bold text-teal-700">
                  <FlaskConical className="h-3.5 w-3.5" /> Cód. #{exam.legacyId ?? exam.id}
                </span>
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  {exam.categoria || 'General'}
                </span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">{exam.nombre}</h3>
              <p className="mt-1 text-xs text-slate-500">
                Catálogo oficial de tipos de examen (examenes.dbf)
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <span
                className={`text-xs font-bold ${
                  exam.activo ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                {exam.activo ? '● Activo en Laboratorio' : '○ Inactivo'}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => openEdit(exam)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(exam)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-800">
                {editingExam
                  ? `Editar Examen #${editingExam.legacyId ?? editingExam.id}`
                  : 'Nuevo Examen Clínico'}
              </h3>
              <button onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Nombre del Examen *
                </label>
                <input
                  type="text"
                  required
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Categoría
                  </label>
                  <select
                    value={form.categoria || 'Hematología'}
                    onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="Coprología">Coprología</option>
                    <option value="Urianálisis">Urianálisis</option>
                    <option value="Hematología">Hematología</option>
                    <option value="Bioquímica">Bioquímica</option>
                    <option value="Microbiología">Microbiología</option>
                    <option value="Coagulación">Coagulación</option>
                    <option value="Inmunología">Inmunología</option>
                    <option value="Parasitología">Parasitología</option>
                    <option value="Especiales">Especiales</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Estado
                  </label>
                  <select
                    value={form.activo ? '1' : '0'}
                    onChange={(e) => setForm({ ...form, activo: e.target.value === '1' })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="1">Activo</option>
                    <option value="0">Inactivo</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white hover:bg-teal-700"
                >
                  Guardar Examen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExaminationsPage;
